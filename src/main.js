import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './styles.css'
import { icon } from './icons.js'
import { createScene } from './scene.js'
import { initialProject, makeCharacter, themes, outfits, skinTones, hairColors, hairStyles } from './settings.js'
import { readStudio, saveStudio } from './storage.js'

const app = document.querySelector('#app')
const $ = selector => document.querySelector(selector)
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char])
const clamp = (value, min, max) => Math.max(min, Math.min(value, max))
const initial = initialProject()
let project = initial
let selectedId = initial.characters[0].id
let scene
let stageState = 'idle'
let uploadId
let pendingPhoto
let pendingImage
let photoTools
let modalType
let actionId
let saving
let storageAvailable = true
let toastTimer

const logo = `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M12 14v-4h4v4m4 0v-4h4v4M9 14h18v12H9z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 19v2m8-2v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`

app.innerHTML = `
<header class="site-header">
  <div class="header-inner">
    <a href="./" class="brand" aria-label="Ur Character Studio home">
      <span class="brand-mark">${logo}</span>
      <span>ur character<span class="brand-period">.</span></span>
    </a>
    <button class="button button-primary export-button" id="export" disabled>${icon('download')} Export wallpaper</button>
  </div>
</header>
<main class="shell">
  <div class="page-heading">
    <div>
      <h1>Wallpaper Studio</h1>
      <p>Build your cast of brick characters and bring your desktop to life.</p>
    </div>
    <span class="save-indicator" id="save-indicator" role="status" hidden></span>
  </div>
  <div class="workspace">
    <aside class="sidebar" aria-label="Character library and customization">
      <section class="panel character-panel" aria-labelledby="chars-heading">
        <div class="panel-heading">
          <div class="heading-icon">${icon('users')}<h2 id="chars-heading">Characters</h2></div>
          <button class="button button-small" id="add-character">${icon('plus')} Add</button>
        </div>
        <div class="character-list" id="character-list"></div>
        <div class="library-count" id="library-count"></div>
      </section>
      <section class="panel appearance-panel" aria-labelledby="appearance-heading">
        <div class="panel-heading">
          <div class="heading-icon">${icon('palette')}<h2 id="appearance-heading">Appearance</h2></div>
          <div class="edit-actions" id="edit-actions"></div>
        </div>
        <div id="character-editor"></div>
      </section>
    </aside>
    <div class="stage-column">
      <section class="panel preview-panel" id="preview-panel" aria-labelledby="preview-heading">
        <div class="panel-heading preview-heading">
          <div class="heading-icon">${icon('monitor')}<h2 id="preview-heading">Live preview</h2><span class="live-badge"><i></i> Live</span></div>
          <div class="preview-actions">
            <button class="icon-button" id="reset-view" aria-label="Reset positions" title="Reset positions">${icon('reset')}</button>
            <button class="icon-button" id="expand-preview" aria-label="Enter full screen" title="Enter full screen">${icon('expand')}</button>
          </div>
        </div>
        <div class="stage" id="stage" aria-label="Interactive 3D wallpaper preview">
          <div class="stage-glow"></div>
          <div class="stage-corner stage-corner-top"></div><div class="stage-corner stage-corner-bottom"></div>
          <div class="stage-empty" id="stage-empty" hidden>${icon('users')}<strong>Add characters to the wallpaper</strong><span>Use the eye icon in your library to show a character.</span></div>
        </div>
        <div class="preview-footer">
          <p>${icon('cursor')} <span id="preview-instruction">Move your cursor near a character to make it run.</span></p>
          <span class="activity" id="activity"><i></i><span>Standing by</span></span>
        </div>
      </section>
      <div class="stage-settings">
        <section class="panel scene-panel" aria-labelledby="scene-heading">
          <div class="panel-heading"><div class="heading-icon"><h2 id="scene-heading">Scene</h2></div></div>
          <div class="theme-list" id="themes" aria-label="Wallpaper scene"></div>
        </section>
        <section class="panel motion-panel" aria-labelledby="motion-heading">
          <div class="panel-heading">
            <div class="heading-icon"><h2 id="motion-heading">Cursor dodge</h2></div>
            <button class="switch" id="dodge" role="switch" aria-checked="true" aria-label="Cursor dodge"><span></span></button>
          </div>
          <div class="motion-sliders">
            <label for="range">Distance <output for="range" id="range-value"></output>
              <input id="range" type="range" min="0" max="100" aria-label="Dodge distance" />
            </label>
            <label for="speed">Speed <output for="speed" id="speed-value"></output>
              <input id="speed" type="range" min="0" max="100" aria-label="Dodge speed" />
            </label>
          </div>
        </section>
      </div>
    </div>
  </div>
</main>
<input id="photo-input" type="file" accept="image/*" hidden />
<dialog class="dialog" id="dialog" aria-labelledby="dialog-title"><div id="dialog-body"></div></dialog>
<div class="toast" id="toast" role="status" hidden></div>
`

const dialog = $('#dialog')
const input = $('#photo-input')
const editor = $('#character-editor')
const stage = $('#stage')
const selectedCharacter = () => project.characters.find(character => character.id === selectedId)
const visibleCharacters = () => project.characters.filter(character => character.visible)
const attrs = (label, extra = '') => `aria-label="${escape(label)}" title="${escape(label)}" ${extra}`

function toast(message) {
  const target = $('#toast')
  target.textContent = message
  target.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { target.hidden = true }, 4200)
}

function markStorage(saved) {
  const label = $('#save-indicator')
  label.innerHTML = saved ? `${icon('check')} Saved on this device` : 'Local saving is unavailable'
  label.hidden = false
}

function persist() {
  if (!storageAvailable) return
  clearTimeout(saving)
  saving = setTimeout(async () => {
    try {
      await saveStudio({ project, selectedId })
      markStorage(true)
    } catch {
      markStorage(false)
    }
  }, 160)
}

function characterAvatar(character) {
  return character.photo
    ? `<span class="avatar avatar-photo"><img alt="" src="${escape(character.photo.source)}" /></span>`
    : `<span class="avatar" style="--avatar-outfit:${character.outfit};--avatar-skin:${character.skin};--avatar-hair:${character.hair}" aria-hidden="true"><i class="avatar-body"></i><i class="avatar-head${character.hairstyle === 'none' ? ' bald' : ''}"></i></span>`
}

function renderLibrary() {
  const count = visibleCharacters().length
  $('#character-list').innerHTML = project.characters.length ? project.characters.map(character => `
    <div class="character-row${character.id === selectedId ? ' selected' : ''}">
      <button class="character-select" type="button" data-select="${character.id}" aria-pressed="${character.id === selectedId}">
        ${characterAvatar(character)}
        <span><strong>${escape(character.name)}</strong><small>${character.photo ? 'Photo character' : 'Brick character'}</small></span>
      </button>
      <button class="icon-button visibility-button" data-visibility="${character.id}" ${attrs(`Show ${character.name} on wallpaper`)} aria-pressed="${character.visible}">${icon(character.visible ? 'eye' : 'eyeOff')}</button>
    </div>
  `).join('') : '<p class="empty-library">Add a character to get started.</p>'
  $('#library-count').innerHTML = `<i class="${count ? 'active' : ''}"></i> ${count} on wallpaper`
}

function swatches(options, key, current) {
  return `<div class="swatches">${options.map(([color, label]) => `
    <button class="swatch" style="--swatch:${color}" data-attribute="${key}" data-value="${color}" aria-pressed="${current === color}" ${attrs(label)}>
      ${current === color ? icon('check') : ''}
    </button>`).join('')}</div>`
}

function renderEditor() {
  const character = selectedCharacter()
  $('#edit-actions').innerHTML = character ? `
    <button class="icon-button" id="rename-character" ${attrs('Rename character')}>${icon('pencil')}</button>
    <button class="icon-button danger" id="delete-character" ${attrs('Delete character')}>${icon('trash')}</button>
  ` : ''
  if (!character) {
    editor.innerHTML = '<p class="empty-editor">Select a character to customize it.</p>'
    return
  }
  const photo = character.photo
  editor.innerHTML = `
    <div class="field photo-field">
      <h3>Face photo</h3>
      ${photo ? `
        <div class="photo-attached">
          <img src="${escape(photo.source)}" alt="" />
          <div><strong>Photo applied</strong><button class="text-button" id="adjust-photo">Adjust crop</button></div>
          <button class="icon-button" id="replace-photo" ${attrs('Replace photo')}>${icon('upload')}</button>
          <button class="icon-button" id="remove-photo" ${attrs('Remove photo')}>${icon('close')}</button>
        </div>` : `
        <button class="photo-upload" id="upload-photo">
          <span class="upload-icon">${icon('imagePlus')}</span>
          <strong>Upload a portrait</strong><small>JPG, PNG, or WebP</small>
        </button>`}
      <p class="field-note">${photo ? 'Your photo stays on this device.' : 'Use a clear, front-facing photo for the best fit.'}</p>
    </div>
    <div class="field"><h3>Outfit color</h3>${swatches(outfits, 'outfit', character.outfit)}</div>
    <div class="field"><h3>Skin tone</h3>${swatches(skinTones.map((color, index) => [color, `Skin tone ${index + 1}`]), 'skin', character.skin)}</div>
    <div class="field hair-field">
      <label for="hair-style">Hair style</label>
      <select id="hair-style">${hairStyles.map(([value, name]) => `<option value="${value}" ${character.hairstyle === value ? 'selected' : ''}>${name}</option>`).join('')}</select>
      ${character.hairstyle !== 'none' ? `<h3 class="hair-color-label">Hair color</h3>${swatches(hairColors.map((color, index) => [color, `Hair color ${index + 1}`]), 'hair', character.hair)}` : ''}
    </div>
  `
}

function updateActivity() {
  const active = visibleCharacters().length > 0
  const activity = $('#activity')
  activity.hidden = !active
  activity.classList.toggle('running', stageState === 'dodging' && project.dodge)
  activity.querySelector('span').textContent = !project.dodge ? 'Dodge off' : stageState === 'dodging' ? 'Dodging' : 'Standing by'
  $('#preview-instruction').textContent = !active
    ? 'Choose characters from your library to see them here.'
    : project.dodge ? 'Move your cursor near a character to make it run.' : 'Turn on cursor dodge to try the interaction.'
}

function renderSettings() {
  $('#themes').innerHTML = Object.entries(themes).map(([key, theme]) => `
    <button class="theme-button" style="--theme-base:${theme.base};--theme-glow:${theme.glow};--theme-accent:${theme.accent}" data-theme="${key}" aria-pressed="${project.theme === key}">
      <span class="theme-art" aria-hidden="true"><i></i>${icon('check')}</span><span>${theme.name}</span>
    </button>
  `).join('')
  $('#dodge').setAttribute('aria-checked', project.dodge)
  for (const key of ['range', 'speed']) {
    const slider = $('#' + key)
    slider.value = project[key]
    slider.style.setProperty('--position', project[key] + '%')
    slider.disabled = !project.dodge
    $('#' + key + '-value').textContent = project[key] + '%'
  }
}

function renderPreview() {
  scene?.update(project)
  $('#stage-empty').hidden = visibleCharacters().length > 0 || !scene
  $('#export').disabled = visibleCharacters().length === 0
  updateActivity()
}

function refresh() {
  renderLibrary()
  renderEditor()
  renderSettings()
  renderPreview()
}

function updateCharacter(id, patch) {
  const character = project.characters.find(item => item.id === id)
  if (!character) return
  Object.assign(character, patch)
  renderLibrary()
  renderEditor()
  renderPreview()
  persist()
}

function openDialog(title, content) {
  $('#dialog-body').innerHTML = `
    <div class="dialog-heading"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-close ${attrs('Close dialog')}>${icon('close')}</button></div>
    ${content}`
  if (!dialog.open) dialog.showModal()
}

function nameDialog(type) {
  modalType = type
  const adding = type === 'add'
  const character = selectedCharacter()
  actionId = character?.id
  openDialog(adding ? 'Add a character' : 'Rename character', `
    <form id="name-form">
      <label class="form-label" for="character-name">Character name</label>
      <input class="text-input" id="character-name" name="name" value="${adding ? '' : escape(character.name)}" placeholder="e.g. Desktop me" maxlength="42" autocomplete="off" required autofocus />
      <div class="dialog-actions"><button type="button" class="button button-secondary" data-close>Cancel</button><button class="button button-primary" type="submit">${adding ? 'Create character' : 'Save name'}</button></div>
    </form>
  `)
  $('#character-name').focus()
  if (!adding) $('#character-name').select()
}

async function showPhotoEditor(photo, message) {
  const editorTools = await (photoTools ??= import('./photo.js'))
  const image = await editorTools.loadImage(photo.source)
  if (!project.characters.some(character => character.id === uploadId)) return
  modalType = 'photo'
  pendingPhoto = photo
  pendingImage = image
  openDialog('Frame the face', `
    <p class="dialog-description">${message}</p>
    <div class="crop-editor">
      <canvas id="crop-preview" width="240" height="240" aria-label="Portrait crop preview"></canvas>
      <div class="crop-controls">
        <label>Horizontal position <input id="crop-x" type="range" min="0" max="100" step="0.1" value="${photo.framing.x}" /></label>
        <label>Vertical position <input id="crop-y" type="range" min="0" max="100" step="0.1" value="${photo.framing.y}" /></label>
        <label>Zoom <input id="crop-zoom" type="range" min="1" max="12" step="0.01" value="${Math.max(1, photo.framing.zoom)}" /></label>
      </div>
    </div>
    <div class="dialog-actions"><button class="button button-secondary" data-close>Cancel</button><button class="button button-primary" id="apply-photo">${icon('check')} Apply photo</button></div>
  `)
  renderCrop()
}

function renderCrop() {
  for (const key of ['x', 'y', 'zoom']) {
    const slider = $('#crop-' + key)
    pendingPhoto.framing[key] = Number(slider.value)
    const percent = (slider.value - slider.min) / (slider.max - slider.min) * 100
    slider.style.setProperty('--position', percent + '%')
  }
  photoTools.then(tools => {
    const canvas = $('#crop-preview')
    if (canvas && pendingImage) tools.drawCrop(canvas, pendingImage, pendingPhoto.framing)
  })
}

function showExport() {
  const count = visibleCharacters().length
  if (!count) return
  modalType = 'export'
  openDialog('Export wallpaper', `
    <p class="dialog-description">Download a self-contained HTML wallpaper with ${count} ${count === 1 ? 'character' : 'characters'}, your scene, and cursor settings.</p>
    <div class="export-guide">
      ${icon('monitor')}
      <div><strong>Set it as your desktop wallpaper</strong><p>On Windows, add the downloaded HTML file in Lively Wallpaper and enable mouse input. You can also open it in a browser to try it.</p><a href="https://www.rocksdanister.com/lively/" target="_blank" rel="noopener noreferrer">Get Lively Wallpaper ${icon('arrow')}</a></div>
    </div>
    <div class="dialog-actions"><button class="button button-secondary" data-close>Close</button><button id="download-wallpaper" class="button button-primary">${icon('download')} Download HTML</button></div>
  `)
}

app.addEventListener('click', async event => {
  const button = event.target.closest('button')
  if (!button) return
  const { select, visibility, attribute, value, theme, close } = button.dataset
  if (close !== undefined) { dialog.close(); return }
  if (select) {
    selectedId = select
    renderLibrary()
    renderEditor()
    document.querySelector(`[data-select="${select}"]`)?.focus()
    persist()
    return
  }
  if (visibility) {
    const character = project.characters.find(item => item.id === visibility)
    character.visible = !character.visible
    renderLibrary()
    renderPreview()
    document.querySelector(`[data-visibility="${visibility}"]`)?.focus()
    persist()
    return
  }
  if (attribute) {
    updateCharacter(selectedId, { [attribute]: value })
    document.querySelector(`[data-attribute="${attribute}"][data-value="${value}"]`)?.focus()
    return
  }
  if (theme) {
    project.theme = theme
    renderSettings()
    renderPreview()
    document.querySelector(`[data-theme="${theme}"]`)?.focus()
    persist()
    return
  }

  const character = selectedCharacter()
  switch (button.id) {
    case 'add-character':
      nameDialog('add')
      break
    case 'rename-character':
      nameDialog('rename')
      break
    case 'delete-character':
      modalType = 'delete'
      actionId = character.id
      openDialog('Delete character?', `<p class="dialog-description"><strong>${escape(character.name)}</strong> will be removed from your library and wallpaper.</p>
        <div class="dialog-actions"><button class="button button-secondary" data-close autofocus>Cancel</button><button class="button button-danger" id="confirm-delete">Delete character</button></div>`)
      break
    case 'confirm-delete':
      project.characters = project.characters.filter(item => item.id !== actionId)
      selectedId = project.characters[0]?.id ?? null
      dialog.close()
      refresh()
      persist()
      break
    case 'upload-photo':
    case 'replace-photo':
      uploadId = selectedId
      input.click()
      break
    case 'adjust-photo':
      uploadId = selectedId
      await showPhotoEditor({ ...character.photo, framing: { ...character.photo.framing } }, 'Position the eyes and mouth inside the center of the frame.')
      break
    case 'remove-photo':
      updateCharacter(selectedId, { photo: null })
      break
    case 'apply-photo': {
      const tools = await photoTools
      const { source, framing, suggestedSkin } = pendingPhoto
      const photo = { source, framing, texture: tools.faceTexture(pendingImage, framing) }
      updateCharacter(uploadId, suggestedSkin ? { photo, skin: suggestedSkin } : { photo })
      dialog.close()
      break
    }
    case 'dodge':
      project.dodge = !project.dodge
      renderSettings()
      renderPreview()
      persist()
      break
    case 'reset-view':
      scene?.reset()
      break
    case 'expand-preview':
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await $('#preview-panel').requestFullscreen()
      } catch {
        toast('Full screen is unavailable in this browser.')
      }
      break
    case 'export':
      showExport()
      break
    case 'download-wallpaper': {
      const { downloadWallpaper } = await import('./export.js')
      downloadWallpaper(project)
      toast('Wallpaper downloaded.')
      break
    }
  }
})

app.addEventListener('submit', event => {
  if (event.target.id !== 'name-form') return
  event.preventDefault()
  const field = $('#character-name')
  const name = field.value.trim()
  if (!name) {
    field.setCustomValidity('Enter a character name.')
    field.reportValidity()
    return
  }
  if (modalType === 'add') {
    const character = makeCharacter(name, project.characters.length)
    project.characters.push(character)
    selectedId = character.id
    dialog.close()
    refresh()
    persist()
  } else if (modalType === 'rename') {
    dialog.close()
    updateCharacter(actionId, { name })
  }
})

app.addEventListener('input', event => {
  const control = event.target
  if (control.id === 'character-name') control.setCustomValidity('')
  if (control.id.startsWith('crop-')) renderCrop()
  if (control.id !== 'range' && control.id !== 'speed') return
  project[control.id] = clamp(Number(control.value), 0, 100)
  control.style.setProperty('--position', control.value + '%')
  $('#' + control.id + '-value').textContent = control.value + '%'
  scene?.update(project)
  persist()
})

app.addEventListener('change', event => {
  if (event.target.id === 'hair-style') {
    updateCharacter(selectedId, { hairstyle: event.target.value })
    $('#hair-style')?.focus()
  }
})

input.addEventListener('change', async () => {
  const file = input.files[0]
  input.value = ''
  if (!file) return
  const characterId = uploadId
  modalType = 'loading'
  openDialog('Reading your photo', '<p class="dialog-description"><span class="spinner"></span> Finding the face on this device…</p>')
  try {
    const tools = await (photoTools ??= import('./photo.js'))
    const photo = await tools.loadPhoto(file)
    if (!dialog.open || modalType !== 'loading' || characterId !== uploadId) return
    const message = photo.found ? 'Face found. Fine-tune the crop before applying it.' : 'Center the face in the frame before applying it.'
    await showPhotoEditor(photo, message)
  } catch {
    if (modalType === 'loading') dialog.close()
    toast('Could not read that image. Try a JPG, PNG, or WebP.')
  }
})

dialog.addEventListener('close', () => {
  if (dialog.open) return
  modalType = null
  pendingImage = null
  pendingPhoto = null
})

document.addEventListener('fullscreenchange', () => {
  const full = Boolean(document.fullscreenElement)
  const button = $('#expand-preview')
  button.innerHTML = icon(full ? 'minimize' : 'expand')
  button.title = full ? 'Exit full screen' : 'Enter full screen'
  button.setAttribute('aria-label', button.title)
})

try {
  const saved = await readStudio()
  if (saved?.project?.characters) {
    project = saved.project
    selectedId = saved.selectedId
  }
  markStorage(true)
} catch {
  storageAvailable = false
  markStorage(false)
}

try {
  scene = createScene(stage, project, status => {
    stageState = status
    updateActivity()
  })
} catch (error) {
  const empty = $('#stage-empty')
  empty.innerHTML = `${icon('monitor')}<strong>3D preview unavailable</strong><span>Open the studio in a browser with WebGL 2 and hardware acceleration.</span>`
  empty.hidden = false
  console.error(error)
}
refresh()
persist()

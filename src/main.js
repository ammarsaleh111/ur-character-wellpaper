import { skills } from './skills.js'
import { importBackground } from './background.js'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './styles.css'
import { icon } from './icons.js'
import { baseLook, illustrate } from './figure.js'
import { createScene } from './scene.js'
import { initialProject, makeCharacter, projectThemes, visibleImage } from './settings.js'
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
let uploadTarget = null
let artistAvailable = false
let uploadMode = 'local'
let artNotes = ''
let closeups = {}
let generationController
fetch('./api/buddy').then(response => response.json()).then(data => { artistAvailable = data.enabled === true }).catch(() => {})
let uploadSequence = 0
let modalType
let actionId
let saving
let storageAvailable = true
let toastTimer

const logo = icon('monitor')

app.innerHTML = `
<header class="site-header">
  <div class="header-inner">
    <a href="./" class="brand" aria-label="Ur Character Studio home">
      <span class="brand-mark">${logo}</span>
      <span>ur character<span class="brand-period">.</span></span>
    </a>
    <button class="button button-primary export-button" id="export" disabled>${icon('monitor')} Set wallpaper</button>
  </div>
</header>
<main class="shell">
  <div class="page-heading">
    <div>
      <h1>Brick Studio</h1>
      <p>Create a brick buddy from your photo. Give it a personality and a world to call home.</p>
    </div>
    <span class="save-indicator" id="save-indicator" role="status" hidden></span>
  </div>
  <div class="workspace">
    <aside class="sidebar" aria-label="Character library and customization">
      <section class="panel character-panel" aria-labelledby="chars-heading">
        <div class="panel-heading">
          <div class="heading-icon">${icon('users')}<h2 id="chars-heading">Characters</h2></div>

        </div>
        <div class="character-list" id="character-list"></div>
        <div class="library-count" id="library-count"></div>
        <button class="create-figure button" id="add-character">${icon('imagePlus')} Create from a photo</button>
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
        <div class="stage" id="stage" aria-label="Interactive 2D wallpaper preview">
          <span class="scene-caption" id="scene-caption"></span>
        </div>
        <div class="preview-footer">
          <p>${icon('cursor')} <span id="preview-instruction">Click a buddy to choose a trick. Buddies can climb icons and collect stars.</span></p>
          <span class="activity" id="activity"><i></i><span>Standing by</span></span>
        </div>
      </section>
      <div class="stage-settings">
        <section class="panel scene-panel" aria-labelledby="scene-heading">
          <div class="panel-heading"><div class="heading-icon"><h2 id="scene-heading">Wallpaper worlds</h2></div><button class="button button-small" id="add-background">${icon('upload')} Upload background</button></div>
          <div class="theme-list" id="themes" aria-label="Wallpaper scene"></div>
        </section>
        <section class="panel motion-panel" aria-labelledby="motion-heading">
          <div class="panel-heading">
            <div class="heading-icon"><h2 id="motion-heading">Cursor dodge</h2></div>
            <button class="switch" id="dodge" role="switch" aria-checked="true" aria-label="Cursor dodge"><span></span></button>
          </div>
          <label class="check-control"><input id="playground" type="checkbox" /> Show climbable sample icons</label>
          <label class="check-control"><input id="desktop-icons" type="checkbox" /> Use my desktop icon positions when available</label>
          <label class="check-control"><input id="practice" type="checkbox" /> Practice skills automatically</label>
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
<input id="background-input" type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden />
<input id="photo-input" type="file" accept="image/*" hidden />
<dialog class="dialog" id="dialog" aria-labelledby="dialog-title"><div id="dialog-body"></div></dialog>
<div class="toast" id="toast" role="status" hidden></div>
`

$('.sidebar').append($('.motion-panel'))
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
  return `<span class="avatar avatar-photo"><img alt="" src="${visibleImage(character)}" /></span>`
}

function renderLibrary() {
  const count = visibleCharacters().length
  $('#character-list').innerHTML = project.characters.length ? project.characters.map(character => `
    <div class="character-row${character.id === selectedId ? ' selected' : ''}">
      <button class="character-select" type="button" data-select="${character.id}" aria-pressed="${character.id === selectedId}">
        ${characterAvatar(character)}
        <span><strong>${escape(character.name)}</strong><small>${character.sample ? 'Sample brick figure' : character.generated ? 'AI-drawn buddy' : 'Personal brick figure'}</small></span>
      </button>
      <button class="icon-button visibility-button" data-visibility="${character.id}" ${attrs(`Show ${character.name} on wallpaper`)} aria-pressed="${character.visible}">${icon(character.visible ? 'eye' : 'eyeOff')}</button>
    </div>
  `).join('') : ''
  $('#library-count').innerHTML = `<i class="${count ? 'active' : ''}"></i> ${count} on wallpaper`
}

function lookSelect(key, label, options, look) {
  return `<label>${label}<select id="look-${key}" data-look="${key}">${Object.entries(options).map(([value,name]) =>
    `<option value="${value}" ${look[key] === value ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`
}

function renderEditor() {
  const character = selectedCharacter()
  $('.appearance-panel').hidden = !character
  $('#edit-actions').innerHTML = character ? `
    <button class="icon-button" id="rename-character" ${attrs('Rename character')}>${icon('pencil')}</button>
    <button class="icon-button danger" id="delete-character" ${attrs('Delete character')}>${icon('trash')}</button>
  ` : ''
  if (!character) {
    editor.innerHTML = '<p class="empty-editor">Select a character to customize it.</p>'
    return
  }
  editor.innerHTML = `

    <div class="figure-detail"><img alt="Enlarged view of ${escape(character.name)}" src="${visibleImage(character)}" /></div>
    <button class="button button-small replace-image" id="replace-photo">${icon('upload')} Change reference photo</button>
    ${character.generated ? '' : `    <div class="look-controls">
      ${lookSelect('hairstyle', 'Hair', {wave:'Side sweep', crop:'Short crop', curls:'Curls', long:'Long waves', bun:'High bun', locs:'Locs', bald:'Bare stud'}, character.look)}
      ${lookSelect('outfit', 'Outfit', {jacket:'Jacket', tee:'Pocket tee', hoodie:'Hoodie', stripes:'Striped top', collar:'Button-down'}, character.look)}
      ${lookSelect('sleeves','Sleeves',{long:'Long',short:'Short'},character.look)}
      ${lookSelect('pattern','Fabric print',{...(character.look.printMap?{reference:'From photo'}:{}),plain:'Solid',check:'Check',block:'Color block'},character.look)}
      ${lookSelect('skinDetail','Skin detail',{smooth:'Smooth',freckles:'Freckles'},character.look)}
      ${lookSelect('build', 'Build', {slim:'Slim', classic:'Classic', broad:'Broad'}, character.look)}
      ${lookSelect('facialHair', 'Facial hair', {none:'Clean shaven', moustache:'Moustache', beard:'Short beard'}, character.look)}
      ${lookSelect('eyewear', 'Eyewear', {none:'None', glasses:'Glasses'}, character.look)}
    </div>
    <div class="palette-controls">${Object.entries({skin:'Skin',hair:'Hair',hairLight:'Hair sheen',shirt:'Top',trousers:'Legs',accent:'Trim'}).map(([key,name]) =>
      `<label>${name}<input aria-label="${name} color" type="color" id="color-${key}" data-look="${key}" value="${character.look[key] || character.look.hair}" /></label>`).join('')}</div>
`}
    <div class="field"><label for="personality">Buddy personality</label>
      <select id="personality">${Object.entries({playful:'Playful',calm:'Calm',bold:'Bold',quiet:'Quiet'}).map(([key,value]) =>
       `<option value="${key}" ${(character.personality || 'playful') === key ? 'selected' : ''}>${value}</option>`).join('')}</select></div>
    <div class="field"><label for="sprite-size">Size <output id="size-value">${character.size}%</output></label>
      <input type="range" id="sprite-size" min="40" max="145" value="${character.size}" /></div>
    <div class="field"><h3>Try a skill</h3><div class="skill-buttons">${Object.entries(skills).map(([key,skill])=>`<button class="button button-small" data-skill="${key}" ${character.visible?'':'disabled'}>${skill.name}</button>`).join('')}</div></div>
    <label class="check-control"><input type="checkbox" id="flip" ${character.flip ? 'checked' : ''}/> Mirror character</label>
  `
}

function updateActivity() {
  const active = visibleCharacters().length > 0
  const activity = $('#activity')
  activity.hidden = !active
  activity.classList.toggle('running', stageState === 'dodging' && project.dodge)
  activity.querySelector('span').textContent = skills[stageState]?.name || (stageState === 'falling' ? 'Landing' : null) || (!project.dodge ? 'Dodge off' : stageState === 'dodging' ? 'Dodging' : 'Standing by')
  $('#preview-instruction').textContent = !active
    ? 'Add a photo or show a character from your library.'
    : project.dodge ? 'Click a buddy to choose a trick. Buddies can climb icons and collect stars.' : 'Turn on cursor dodge to try the interaction.'
}

function renderSettings() {
  $('#themes').innerHTML = Object.entries(projectThemes(project)).map(([key, theme]) => `
    <button class="theme-button"  data-theme="${key}" aria-pressed="${project.theme === key}">
      <span class="theme-art" style="background-image:url('${theme.image}')" aria-hidden="true">${icon('check')}</span><span>${escape(theme.name)}</span>
    </button>
  `).join('')
  $('#playground').checked = project.playground !== false
  $('#desktop-icons').checked = project.desktopIcons !== false
  $('#practice').checked = project.practice !== false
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
  $('#scene-caption').textContent = projectThemes(project)[project.theme].name
  $('#export').disabled = false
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

function chooseArtist() {
  openDialog('Create your buddy', `
    <p class="dialog-description">Choose a clear photo of one person. A full-body shot gives the artist their outfit and shoes as well as their face.</p>
    <details class="reference-details"><summary>Optional detail photos</summary>
      <label>Face and hair close-up<input type="file" id="face-detail" accept="image/*" /></label>
      <label>Clothing close-up<input type="file" id="fabric-detail" accept="image/*" /></label>
      <p class="field-note">Fill the clothing frame with the fabric, print, or layering you want to keep.</p></details>
    <div class="artist-choice"><strong>On-device illustrator</strong><p>Local vision models read your features and outfit to draw a customizable brick figure.</p>
    <button class="button button-secondary" id="choose-local">${icon('imagePlus')} Choose photo</button></div>
    <div class="artist-choice"><strong>Generative pixel artist</strong><p>Send your chosen photo and any detail photos to OpenAI to draw a unique buddy and two matching running poses. Uses your API account’s image-generation billing.</p>
    ${artistAvailable ? '<label class="form-label" for="ai-notes">Details to keep</label><input id="ai-notes" class="text-input" maxlength="220" placeholder="e.g. copper curls, olive skin, plaid overshirt" /><button class="button button-primary" id="choose-ai">Choose photo for AI artist</button>' : '<p class="field-note">To enable the artist locally, set <code>OPENAI_API_KEY</code> in <code>.env.local</code>, then restart the studio.</p>'}</div>`)
}

function nameDialog() {
  actionId = selectedId
  openDialog('Rename character', `<form id="name-form"><label class="form-label" for="character-name">Character name</label>
    <input class="text-input" id="character-name" value="${escape(selectedCharacter().name)}" maxlength="42" required autofocus/>
    <div class="dialog-actions"><button type="button" class="button button-secondary" data-close>Cancel</button><button class="button button-primary">Save name</button></div></form>`)
  $('#character-name').select()
}

function desktopOptions(reason) {
  openDialog('Set wallpaper', `<p class="dialog-description">${escape(reason)}</p>
    <p class="field-note">Windows uses Lively Wallpaper. macOS uses the studio’s native wallpaper host. Run the studio on the computer whose desktop you want to change.</p>
    <div class="dialog-actions"><button class="button button-secondary" data-close>Close</button><button class="button button-primary" id="download-package">${icon('download')} Save Lively package</button></div>`)
}

async function applyDesktop(button) {
  button.disabled=true
  try {
    const status=await fetch('./api/desktop')
    const info=await status.json().catch(()=>({}))
    if (!info.ready) {
      desktopOptions(info.error || 'Open the studio on localhost on your Mac or Windows PC to set the live wallpaper directly.')
      return
    }
    button.textContent='Setting wallpaper…'
    const {prepareWallpaper}=await import('./export.js')
    const payload=await prepareWallpaper(project)
    const result=await fetch('./api/desktop',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
    const answer=await result.json()
    if (!result.ok) throw new Error(answer.error || 'Could not set the wallpaper.')
    toast(answer.platform==='darwin' ? 'Wallpaper sent to the macOS desktop host.' : 'Wallpaper sent to Lively on your primary display.')
  } catch (error) { desktopOptions(error.message || 'Could not contact the desktop host.') }
  finally { button.disabled=false;button.innerHTML=icon('monitor')+' Set wallpaper' }
}

app.addEventListener('click', async event => {
  const button = event.target.closest('button')
  if (!button) return
  const { select, visibility, theme, close } = button.dataset
  if (button.dataset.skill) { scene?.perform(selectedId,button.dataset.skill); return }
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
    renderEditor()
    renderPreview()
    document.querySelector(`[data-visibility="${visibility}"]`)?.focus()
    persist()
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
      uploadTarget = null
      chooseArtist()
      break
    case 'rename-character':
      nameDialog()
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
    case 'replace-photo':
      uploadTarget = selectedId
      chooseArtist()
      break
    case 'choose-ai':
    case 'choose-local':
      uploadMode = button.id === 'choose-ai' ? 'ai' : 'local'
      closeups={face:$('#face-detail')?.files[0],fabric:$('#fabric-detail')?.files[0]}
      artNotes = $('#ai-notes')?.value.trim() || ''
      dialog.close()
      input.click()
      break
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
    case 'add-background':
      $('#background-input').click()
      break
    case 'export':
      await applyDesktop(button)
      break
    case 'download-package':
      button.disabled=true
      try {
        const {prepareWallpaper,downloadPackage}=await import('./export.js')
        downloadPackage(await prepareWallpaper(project))
        dialog.close()
        toast('Lively wallpaper package downloaded.')
      } catch { toast('Could not package this wallpaper. Try again.') }
      finally { button.disabled=false }
      break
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
  dialog.close()
  updateCharacter(actionId, { name })
})

app.addEventListener('input', event => {
  const control = event.target
  if (control.id === 'character-name') control.setCustomValidity('')
  if (control.id === 'sprite-size') {
    selectedCharacter().size = Number(control.value)
    $('#size-value').textContent = control.value + '%'
    scene.update(project)
    persist()
    return
  }
  if (control.id !== 'range' && control.id !== 'speed') return
  project[control.id] = clamp(Number(control.value), 0, 100)
  control.style.setProperty('--position', control.value + '%')
  $('#' + control.id + '-value').textContent = control.value + '%'
  scene?.update(project)
  persist()
})

app.addEventListener('change', event => {
  const control = event.target
  const worldSetting = { practice:'practice', playground:'playground', 'desktop-icons':'desktopIcons' }[control.id]
  if (worldSetting) {
    project[worldSetting] = control.checked
    scene.update(project)
    persist()
    return
  }
  if (control.dataset.look) {
    const look = { ...selectedCharacter().look, [control.dataset.look]: control.value }
    updateCharacter(selectedId, illustrate(look))
  } else if (control.id === 'personality') {
    updateCharacter(selectedId, {personality:control.value})
  } else if (control.id === 'flip') {
    updateCharacter(selectedId, { flip: control.checked })
  } else return
  $('#' + control.id)?.focus()

})

$('#background-input').addEventListener('change',async event=>{
  const file=event.target.files[0]
  event.target.value=''
  if (!file) return
  try {
    const theme=await importBackground(file)
    const key='custom-'+(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2))
    project.customThemes={...project.customThemes,[key]:theme}
    project.theme=key
    renderSettings()
    renderPreview()
    persist()
  } catch { toast('Could not read the background. Try a JPG, PNG, or WebP image.') }
})

input.addEventListener('change', async () => {
  const file = input.files[0]
  input.value = ''
  if (!file) return
  const target = uploadTarget
  const sequence = ++uploadSequence
  modalType = 'loading'
  generationController = new AbortController()
  openDialog('Creating your character', uploadMode === 'ai' ? '<p class="dialog-description"><span class="spinner"></span> The AI artist is drawing your buddy and its run cycle. This can take a few minutes.</p>' : '<p class="dialog-description"><span class="spinner"></span> Reading hair, face proportions and clothing colors, then drawing the figure…</p>')
  try {
    const image = uploadMode === 'ai'
      ? await (await import('./ai-buddy.js')).generateBuddy(file, generationController.signal, artNotes, closeups)
      : { ...(await (await import('./photo.js')).loadBody(file,closeups)), generated:false }
    if (sequence !== uploadSequence || !dialog.open || modalType !== 'loading') return
    if (target) updateCharacter(target, { ...image, sample: false })
    else {
      const character = makeCharacter(file.name.replace(/\.[^.]+$/, '').slice(0, 42) || 'My character', image)
      if (project.characters.every(item => item.sample)) project.characters.forEach(item => { item.visible = false })
      project.characters.push(character)
      selectedId = character.id
      refresh()
      persist()
    }
    dialog.close()
  } catch (error) {
    if (sequence === uploadSequence && modalType === 'loading') {
      dialog.close()
      toast(uploadMode === 'ai' ? (error.message || 'Could not generate the buddy.') : error.message === 'No person found' ? 'Try a clear photo of one person, with their face and outfit visible.' : 'Could not draw this photo. Try again with a JPG, PNG, or WebP.')
    }
  }
})
dialog.addEventListener('close', () => {
  if (!dialog.open) { generationController?.abort(); modalType = null; uploadSequence++ }
})

document.addEventListener('fullscreenchange', () => {
  const full = Boolean(document.fullscreenElement)
  const button = $('#expand-preview')
  button.innerHTML = icon(full ? 'minimize' : 'expand')
  button.title = full ? 'Exit full screen' : 'Enter full screen'
  button.setAttribute('aria-label', button.title)
})

try {
  const saved = await readStudio('brick-project') ?? await readStudio('space-project')
  if (saved?.project?.characters) {
    project = saved.project
    selectedId = saved.selectedId ?? project.characters[0]?.id
    for (const character of project.characters) {
      if (character.sample && character.generated) {
        const sample=initial.characters[0]
        Object.assign(character,{sprite:sample.sprite,strides:sample.strides})
      } else if (character.look && character.figureVersion!==2) {
        Object.assign(character,illustrate({...baseLook,...character.look}))
      }
    }
    const legacy = project.characters.filter(character => !character.look && !character.generated)
    if (legacy.length) {
      openDialog('Updating your figures', '<p class="dialog-description">Drawing brick figures from the photos in your library…</p>')
      const { illustratePhoto } = await import('./photo.js')
      for (const character of legacy) {
        try {
          Object.assign(character, await illustratePhoto(character.original || character.sprite))
        } catch {
          Object.assign(character, illustrate(baseLook))
          toast('A saved photo could not be read. Use Change reference photo to personalize its figure.')
        }
      }
      dialog.close()
    }
  }
  markStorage(true)
} catch {
  storageAvailable = false
  markStorage(false)
}

scene = createScene(stage, project, status => {
  stageState = status
  updateActivity()
})
refresh()
persist()

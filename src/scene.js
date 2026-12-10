import { themes, visibleImage } from './settings.js'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

function loadSprite(src) {
  const image = new Image()
  const sprite = { image, pixel: null }
  image.onload = () => {
    const small = document.createElement('canvas')
    const scale = Math.min(1, 80 / Math.max(image.width, image.height))
    small.width = Math.max(1, Math.round(image.width * scale))
    small.height = Math.max(1, Math.round(image.height * scale))
    const ctx = small.getContext('2d')
    ctx.drawImage(image, 0, 0, small.width, small.height)
    const pixels = ctx.getImageData(0, 0, small.width, small.height)
    for (let i = 0; i < pixels.data.length; i += 4) {
      for (let channel = 0; channel < 3; channel++) {
        pixels.data[i + channel] = Math.round(pixels.data[i + channel] / 32) * 32
      }
    }
    ctx.putImageData(pixels, 0, 0)
    sprite.pixel = small
  }
  image.src = src
  return sprite
}

export function createScene(container, initial, report = () => {}) {
  const canvas = document.createElement('canvas')
  container.prepend(canvas)
  const ctx = canvas.getContext('2d')
  let config
  let actors = []
  let pointer = null
  let width, height, ratio
  let previousTime = 0
  let lastState
  const sparks = Array.from({ length: 44 }, (_, i) => ({
    x: ((i * 173 + 39) % 443) / 443,
    y: ((i * 97 + 11) % 359) / 359,
    phase: i * 2.4,
  }))

  function resize() {
    width = Math.max(1, container.clientWidth)
    height = Math.max(1, container.clientHeight)
    ratio = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    reset()
  }
  function reset() {
    pointer = null
    for (const actor of actors) {
      actor.x = null
      actor.target = null
    }
  }
  function update(project) {
    config = project
    const backdrop = project.background || themes[project.theme].image
    container.style.background = 'center / cover no-repeat url(' + JSON.stringify(backdrop) + ')'
    const existing = new Map(actors.map(a => [a.character.id, a]))
    const visible = project.characters.filter(c => c.visible)
    const changed = visible.length !== actors.length
    actors = visible.map(character => {
      const src = visibleImage(character)
      const old = existing.get(character.id)
      const actor = old?.src === src ? old : { src, ...loadSprite(src), x: null, target: null }
      actor.character = character
      return actor
    })
    if (changed) reset()
  }

  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - previousTime) / 1000)
    previousTime = now
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    for (const star of sparks) {
      ctx.fillStyle = 'rgba(255,245,255,' + (0.32 + 0.27 * Math.sin(now / 1500 + star.phase)) + ')'
      ctx.beginPath()
      ctx.arc(star.x * width, ((star.y + now * 0.000003) % 1) * height, 1 + star.x, 0, 2 * Math.PI)
      ctx.fill()
    }
    const cols = Math.min(actors.length, Math.ceil(Math.sqrt(actors.length * width / height)))
    const rows = Math.ceil(actors.length / cols)
    let dodging = false
    actors.forEach((actor, index) => {
      if (!actor.image.naturalWidth) return
      const character = actor.character
      const aspect = actor.image.naturalWidth / actor.image.naturalHeight
      const h = Math.min(height * 0.43 / rows, width * 0.68 / cols / aspect) * character.size / 100
      const w = h * aspect
      const row = Math.floor(index / cols)
      const rowCount = Math.min(cols, actors.length - row * cols)
      const homeX = width * ((index % cols) + 0.5) / rowCount
      const homeY = height * (0.26 + (row + 0.62) * 0.68 / rows)
      const boundX = x => clamp(x, w / 2 + 3, width - w / 2 - 3)
      const boundY = y => clamp(y, h / 2 + 3, height - h / 2 - 3)
      if (actor.x === null) { actor.x = homeX; actor.y = boundY(homeY) }
      const gapX = Math.max(0, Math.abs((pointer?.x ?? 0) - actor.x) - w / 2)
      const gapY = Math.max(0, Math.abs((pointer?.y ?? 0) - actor.y) - h / 2)
      const close = pointer && config.dodge && Math.hypot(gapX, gapY) < Math.min(width, height) * (0.035 + config.range / 900)
      if (close && (!actor.target || now - actor.target.time > 360)) {
        let bestScore = -Infinity
        for (let angle = 0; angle < 8; angle++) {
          const distance = 0.37 * Math.min(width, height)
          const x = boundX(actor.x + Math.cos(angle * Math.PI / 4) * distance)
          const y = boundY(actor.y + Math.sin(angle * Math.PI / 4) * distance)
          const score = Math.hypot(x - pointer.x, y - pointer.y)
          if (score > bestScore) { bestScore = score; actor.target = { x, y, time: now } }
        }
      }
      if (actor.target && (!config.dodge || now - actor.target.time > 1300)) actor.target = null
      const dx = (actor.target?.x ?? homeX) - actor.x
      const dy = (actor.target?.y ?? boundY(homeY)) - actor.y
      const distance = Math.hypot(dx, dy)
      const speed = (actor.target ? 0.28 + config.speed / 100 : 0.32) * Math.min(width, height)
      const step = Math.min(1, dt * speed / Math.max(0.01, distance))
      actor.x += dx * step
      actor.y += dy * step
      const moving = distance > 2
      dodging ||= Boolean(actor.target && moving)
      ctx.save()
      ctx.translate(actor.x, actor.y - (moving ? 4 * Math.abs(Math.sin(now / 72)) : 0))
      ctx.rotate(moving ? Math.sign(dx) * 0.065 : 0)
      ctx.scale(character.flip ? -1 : 1, 1)
      ctx.imageSmoothingEnabled = character.style !== 'pixel'
      if (character.style === 'sticker') {
        ctx.filter = 'drop-shadow(1px 0 0 white) drop-shadow(-1px 0 0 white) drop-shadow(0 1px 0 white) drop-shadow(0 -1px 0 white) drop-shadow(0 3px 3px #17112480)'
      }
      ctx.drawImage(character.style === 'pixel' && actor.pixel ? actor.pixel : actor.image, -w / 2, -h / 2, w, h)
      ctx.restore()
    })
    const state = dodging ? 'dodging' : 'idle'
    if (state !== lastState) { lastState = state; report(state) }
  }

  function move(event) {
    const rect = container.getBoundingClientRect()
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  container.addEventListener('pointermove', move)
  container.addEventListener('pointerdown', move)
  container.addEventListener('pointerleave', () => { pointer = null })
  container.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') pointer = null })
  update(initial)
  resize()
  new ResizeObserver(resize).observe(container)
  requestAnimationFrame(frame)
  return { update, reset }
}

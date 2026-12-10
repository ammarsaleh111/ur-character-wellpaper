import { speak, drawSpeech } from './companion.js'
import { themes, visibleImage } from './settings.js'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

function loadImage(src) {
  const image = new Image()
  image.src = src
  return image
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
      const actor = old?.src === src ? old : { src, image: loadImage(src), strides: (character.strides || []).map(loadImage), x: null, target: null }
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
      actor.h = h
      actor.w = w
      const row = Math.floor(index / cols)
      const rowCount = Math.min(cols, actors.length - row * cols)
      const homeX = width * ((index % cols) + 0.5) / rowCount
      const homeY = height * (0.26 + (row + 0.62) * 0.68 / rows)
      const boundX = x => clamp(x, w / 2 + 3, width - w / 2 - 3)
      const boundY = y => clamp(y, h / 2 + 3, height - h / 2 - 3)
      if (actor.x === null) { actor.x = homeX; actor.y = boundY(homeY) }
      const gapX = Math.max(0, Math.abs((pointer?.x ?? 0) - actor.x) - w / 2)
      const gapY = Math.max(0, Math.abs((pointer?.y ?? 0) - actor.y) - h / 2)
      const close = pointer && !(actor.greetUntil > now) && config.dodge && Math.hypot(gapX, gapY) < Math.min(width, height) * (0.035 + config.range / 900)
      if (close && (!actor.target || now - actor.target.time > 360)) {
        if (!actor.target && now > (actor.nextRemark || 0)) {
          speak(actor, 'chase', now)
          actor.nextRemark = now + 5800
        }
        let bestScore = -Infinity
        for (let angle = 0; angle < 8; angle++) {
          const distance = 0.37 * Math.min(width, height)
          const x = boundX(actor.x + Math.cos(angle * Math.PI / 4) * distance)
          const y = boundY(actor.y + Math.sin(angle * Math.PI / 4) * distance)
          const score = Math.hypot(x - pointer.x, y - pointer.y)
          if (score > bestScore) { bestScore = score; actor.target = { x, y, time: now } }
        }
      }
      if (actor.target && (!config.dodge || now - actor.target.time > 1400)) {
        actor.target = null
        if (actor.visits?.chase && now > (actor.lastRest || 0) + 9000) {
          speak(actor, 'rest', now)
          actor.lastRest = now
        }
      }
      const dx = (actor.target?.x ?? homeX) - actor.x
      const dy = (actor.target?.y ?? boundY(homeY)) - actor.y
      const distance = Math.hypot(dx, dy)
      const pace = character.personality === 'calm' ? 0.76 : character.personality === 'bold' ? 1.16 : 1
      const speed = pace * (actor.target ? 0.28 + config.speed / 100 : 0.32) * Math.min(width, height)
      const step = Math.min(1, dt * speed / Math.max(0.01, distance))
      actor.x += dx * step
      actor.y += dy * step
      const moving = distance > 2
      dodging ||= Boolean(actor.target && moving)
      ctx.save()
      ctx.fillStyle = 'rgba(29,22,48,0.20)'
      ctx.beginPath()
      ctx.ellipse(actor.x, actor.y + h * 0.423, w * 0.23, Math.max(1.5, h * 0.018), 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.translate(actor.x, actor.y - (moving ? 4 * Math.abs(Math.sin(now / 72)) : 0))
      ctx.rotate(moving ? Math.sign(dx) * 0.065 : 0)
      ctx.scale(character.flip ? -1 : 1, 1)
      const stride = moving && actor.strides[Math.floor(now / 115) % 2]
      ctx.drawImage(stride?.naturalWidth ? stride : actor.image, -w / 2, -h / 2, w, h)
      ctx.restore()
    })
    for (const actor of actors) drawSpeech(ctx, actor, now, width, height)
    const state = dodging ? 'dodging' : 'idle'
    if (state !== lastState) { lastState = state; report(state) }
  }

  function move(event) {
    const rect = container.getBoundingClientRect()
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  container.addEventListener('pointermove', move)
  container.addEventListener('pointerdown', event => {
    move(event)
    const actor = actors.slice().reverse().find(a => a.w && Math.abs(pointer.x-a.x) <= a.w/2 && Math.abs(pointer.y-a.y) <= a.h/2)
    if (!actor) return
    const now = performance.now()
    actor.target = null
    actor.greetUntil = now + 1600
    speak(actor, 'greet', now)
  })
  container.addEventListener('pointerleave', () => { pointer = null })
  container.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') pointer = null })
  update(initial)
  resize()
  new ResizeObserver(resize).observe(container)
  requestAnimationFrame(frame)
  return { update, reset }
}

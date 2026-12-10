import { skills, beginSkill, skillMotion, drawEffects } from './skills.js'
import { speak, drawSpeech } from './companion.js'
import { projectThemes, visibleImage } from './settings.js'
import { clamp, terrain, drawTerrain, drawStar } from './terrain.js'
import { nearestIcon, stepBody } from './physics.js'

const FRAME_MS = 1000 / 30

function loadImage(src) {
  const image = new Image()
  image.src = src
  return image
}

export function createScene(container, initial, report = () => {}) {
  const canvas = document.createElement('canvas')
  const scenery = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  container.prepend(canvas)
  const ctx = canvas.getContext('2d')
  let config, world, layout, width, height, ratio, background
  let actors = [], pointer = null, stars = [], dust = []
  let lastFrame = 0, lastPaint = 0, lastState
  let menuActor = null, menuUntil = 0, inView = true
  let layoutSignature = '', showPlayground

  const menu = document.createElement('div')
  menu.setAttribute('aria-label', 'Buddy skills')
  menu.style.cssText = 'position:absolute;z-index:4;display:none;flex-wrap:wrap;gap:4px;max-width:95%;padding:5px;background:#241c32ef;border:1px solid #80718c;border-radius:9px'
  container.append(menu)
  const buttons = {}
  function closeMenu() { menu.style.display = 'none'; menuActor = null }
  for (const [key, skill] of Object.entries(skills)) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = skill.name
    button.style.cssText = 'background:#40364e;border:0;border-radius:5px;color:white;padding:6px 8px;font:12px system-ui;cursor:pointer'
    button.onclick = () => { perform(menuActor?.character.id, key); closeMenu() }
    menu.append(button)
    buttons[key] = button
  }
  for (const name of ['pointerdown', 'pointermove']) menu.addEventListener(name, event => event.stopPropagation())

  function measure(actor, index) {
    if (!actor.image.naturalWidth) return
    const aspect = actor.image.naturalWidth / actor.image.naturalHeight
    const scale = clamp(Number(actor.character.size) || 100, 30, 160) / 100
    actor.h = Math.max(15, Math.min(height * 0.12, width * 0.61 / Math.max(1, actors.length) / aspect) * scale)
    actor.w = actor.h * aspect
    const floor = world.surfaces[0]
    actor.home = floor.left + (floor.right - floor.left) * (index + 1) / (actors.length + 1)
    if (actor.x == null) {
      actor.x = actor.home
      actor.foot = Math.max(actor.h + 4, floor.top - height * 0.21)
      actor.vx = actor.vy = 0
      actor.ground = null
      actor.action = null
    }
  }

  function rebuildTerrain() {
    if (!width || !config) return
    world = { width, height, surfaces: terrain(width, height, layout, config.playground !== false) }
    const staticCtx = scenery.getContext('2d')
    staticCtx.setTransform(ratio, 0, 0, ratio, 0, 0)
    staticCtx.clearRect(0, 0, width, height)
    drawTerrain(staticCtx, world.surfaces, width, height, Boolean(layout))
    const old = new Map(stars.map(star => [star.id, star]))
    stars = world.surfaces.slice(1, 13).map(surface => ({
      id: surface.id, x: (surface.left + surface.right) / 2, y: Math.max(10, surface.top - 10),
      taken: old.get(surface.id)?.taken || 0,
    }))
    for (const actor of actors) {
      const oldTop = actor.ground?.top
      actor.ground = world.surfaces.find(surface => surface.id === actor.ground?.id && Math.abs(surface.top - oldTop) < 2 && actor.x >= surface.left && actor.x <= surface.right)
      actor.action = null
    }
    actors.forEach(measure)
  }

  function resize() {
    const nextWidth = Math.max(1, container.clientWidth), nextHeight = Math.max(1, container.clientHeight)
    const nextRatio = Math.min(devicePixelRatio || 1, 1.5)
    if (nextWidth === width && nextHeight === height && nextRatio === ratio) return
    width = nextWidth
    height = nextHeight
    ratio = nextRatio
    for (const layer of [canvas, scenery]) {
      layer.width = Math.round(width * ratio)
      layer.height = Math.round(height * ratio)
    }
    rebuildTerrain()
    reset()
  }

  function reset() {
    pointer = null
    closeMenu()
    dust = []
    for (const [index, actor] of actors.entries()) {
      actor.x = null
      actor.target = null
      actor.route = null
      actor.action = null
      actor.bubble = null
      actor.nextPractice = performance.now() + 1700 + index * 420
    }
    if (world) actors.forEach(measure)
  }

  function update(project) {
    const changed = showPlayground !== (project.playground !== false)
    showPlayground = project.playground !== false
    config = project
    const backdrop = project.background || projectThemes(project)[project.theme].image
    if (backdrop !== background) {
      background = backdrop
      container.style.background = 'center / cover no-repeat url(' + JSON.stringify(background) + ')'
    }
    const existing = new Map(actors.map(actor => [actor.character.id, actor]))
    actors = project.characters.filter(character => character.visible).map(character => {
      const src = visibleImage(character)
      const old = existing.get(character.id)
      if (old?.src === src) {
        old.character = character
        return old
      }
      const image = loadImage(src)
      const actor = { src, image, character, strides: (character.strides || []).map(loadImage), x: null, nextPractice: performance.now() + 1700 }
      image.onload = () => {
        const index = actors.indexOf(actor)
        if (index >= 0 && world) measure(actor, index)
      }
      return actor
    })
    if (changed) rebuildTerrain()
    else if (world) actors.forEach(measure)
    if (menuActor && !actors.includes(menuActor)) closeMenu()
  }

  function setDesktopLayout(value) {
    const signature = JSON.stringify(value || null)
    if (signature === layoutSignature) return
    layoutSignature = signature
    layout = value
    rebuildTerrain()
    return Boolean(value?.icons?.length)
  }

  function perform(id, key) {
    const actor = actors.find(item => item.character.id === id)
    if (beginSkill(actor, key, performance.now(), world)) return true
    if (actor && key === 'climb') {
      actor.bubble = { words: 'No ledge in reach.', until: performance.now() + 1800 }
    }
    return false
  }

  function burst(x, y, now, color, amount) {
    if (dust.length > 65) dust.splice(0, amount)
    for (let i = 0; i < amount; i++) {
      dust.push({ x, y, dx: (Math.random() - 0.5) * 57, dy: -12 - Math.random() * 40, start: now, color })
    }
  }

  function steer(actor, now) {
    const unit = Math.min(width, height)
    const close = pointer && config.dodge && now >= (actor.greetUntil || 0) &&
      Math.hypot(Math.max(0, Math.abs(pointer.x - actor.x) - actor.w * 0.36),
        Math.max(0, Math.abs(pointer.y - (actor.foot - actor.h / 2)) - actor.h * 0.47)) < unit * (0.025 + config.range / 1250)
    if (!close) actor.approachAt = null
    else {
      actor.approachAt ??= now
      if (now - actor.approachAt > 155 && now >= (actor.nextDodge || 0)) {
        const floor = world.surfaces[0]
        const direction = pointer.x > actor.x ? -1 : 1
        const away = actor.x + direction * width * 0.22
        const edge = away < floor.left + actor.w || away > floor.right - actor.w
        actor.facing = edge ? -direction : direction
        actor.target = { x: clamp(edge ? actor.x - direction * width * 0.24 : away, floor.left + actor.w, floor.right - actor.w), until: now + 1400 }
        actor.route = null
        actor.nextDodge = now + 1300
        if (now > (actor.nextRemark || 0)) {
          speak(actor, 'chase', now)
          actor.nextRemark = now + 6000
        }
        if (edge && beginSkill(actor, 'jump', now, world)) return 0
      }
    }
    if (actor.target && (!config.dodge || actor.target.until < now || Math.abs(actor.target.x - actor.x) < 4)) {
      actor.target = null
      actor.nextPractice = now + 3000
    }

    if (config.practice !== false && !actor.target && actor.ground && now > actor.nextPractice && now > (actor.greetUntil || 0)) {
      const available = nearestIcon(actor, world)
      actor.turn ??= 0
      const cycle = available ? ['walk', 'climb', 'jump', 'flight', 'toss', 'nap'] : ['walk', 'jump', 'dash', 'flight', 'toss', 'nap']
      const next = cycle[actor.turn++ % cycle.length]
      if (next === 'walk') {
        const floor = world.surfaces[0]
        actor.route = clamp(actor.x + (actor.x < width / 2 ? 1 : -1) * width * 0.17, floor.left + actor.w, floor.right - actor.w)
        actor.nextPractice = now + 2400
      } else if (beginSkill(actor, next, now, world)) {
        actor.route = null
        return 0
      } else actor.nextPractice = now + 1800
    }
    const goal = actor.target?.x ?? actor.route
    if (goal == null) return 0
    if (Math.abs(actor.x - goal) < 4) actor.route = null
    const mood = actor.character.personality === 'calm' ? 0.78 : actor.character.personality === 'bold' ? 1.17 : 1
    const speed = unit * mood * (actor.target ? 0.38 + config.speed / 125 : 0.27)
    return clamp((goal - actor.x) * 4.7, -speed, speed)
  }

  function simulate(now, dt) {
    let state = 'idle'
    for (const actor of actors) {
      if (actor.x == null || !actor.h) continue
      const pose = skillMotion(actor, now, world, dt)
      const vx = pose ? pose.vx : menuActor === actor ? 0 : steer(actor, now)
      if (!pose?.climbing) {
        const landing = stepBody(actor, world, dt, { vx, lift: pose?.lift })
        if (landing && landing.impact > 40) {
          actor.landed = now
          burst(actor.x, actor.foot, now, '#eed9ae', 6)
        }
      }
      if (pose?.finished) {
        actor.action = null
        actor.nextPractice = now + 2900 + Math.random() * 2700
        actor.greetUntil = now + 520
      }
      actor.pose = pose
      if (Math.abs(actor.vx) > 6) actor.facing = Math.sign(actor.vx)
      if (pose) state = pose.key
      else if (actor.target && state === 'idle') state = 'dodging'
      else if (!actor.ground && state === 'idle') state = 'falling'
      for (const star of stars) {
        if (star.taken > now || Math.abs(star.x - actor.x) > actor.w * 0.53 || Math.abs(star.y - actor.foot + actor.h * 0.44) > actor.h * 0.61) continue
        star.taken = now + 10500
        burst(star.x, star.y, now, '#ffdb83', 10)
        actor.stars = (actor.stars || 0) + 1
        actor.bubble = { words: actor.stars === 1 ? 'Found a star!' : 'Stars found: ' + actor.stars, until: now + 1800 }
      }
    }
    if (state !== lastState) {
      lastState = state
      report(state)
    }
  }

  function drawBuddy(actor, now) {
    if (actor.x == null || !actor.h || !actor.image.naturalWidth) return
    const { w, h, x, foot, pose } = actor
    const floor = world.surfaces[0]
    ctx.fillStyle = 'rgba(25,19,39,' + Math.max(0, 0.25 - (floor.top - foot) / height) + ')'
    ctx.beginPath()
    ctx.ellipse(x, actor.ground?.top ?? floor.top, w * 0.27, Math.max(1, h * 0.038), 0, 0, Math.PI * 2)
    ctx.fill()
    drawEffects(ctx, actor, pose, now)
    const walk = Math.abs(actor.vx) > 7
    const stride = (walk || pose?.climbing || pose?.thrust) && actor.strides[Math.floor(now / (pose?.climbing ? 91 : 115)) % 2]
    const landing = Math.max(0, 1 - (now - (actor.landed ?? -1000)) / 180) * 0.17
    const squash = pose?.squash || landing
    const angle = pose?.tilt || (walk ? 0.075 * (actor.facing || 1) : 0)
    const bob = walk && actor.ground ? Math.abs(Math.sin(now / 74)) * h * 0.043 : 0
    const breath = actor.ground && !pose && !walk ? Math.sin(now / 380 + x) * 0.015 : 0
    const lying = pose?.key === 'nap' ? Math.sin(angle) : 0
    actor.y = foot - h * 0.5 + (h - w) * 0.45 * lying - bob
    ctx.save()
    ctx.translate(x, actor.y + h * squash * 0.5)
    ctx.rotate(angle)
    ctx.scale((actor.character.flip ? -1 : 1) * (actor.facing || 1) * (1 + squash * 0.51), 1 - squash + breath)
    ctx.drawImage(stride?.naturalWidth ? stride : actor.image, -w / 2, -h / 2, w, h)
    ctx.restore()
  }

  function frame(now) {
    requestAnimationFrame(frame)
    if (document.hidden || !inView || !world) {
      lastFrame = now
      return
    }
    if (!lastPaint) lastPaint = now - FRAME_MS
    if (now - lastPaint < FRAME_MS) return
    lastPaint = now - ((now - lastPaint) % FRAME_MS)
    const delta = Math.min(0.05, Math.max(0, (now - (lastFrame || now)) / 1000))
    lastFrame = now
    const steps = Math.max(1, Math.ceil(delta / (1 / 100)))
    if (menuActor && now > menuUntil && !menu.contains(document.activeElement)) closeMenu()
    for (let i = 0; i < steps; i++) simulate(now - (steps - i - 1) * delta * 1000 / steps, delta / steps)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(scenery, 0, 0, width, height)
    for (const star of stars) if (star.taken <= now) {
      drawStar(ctx, star.x, star.y + Math.sin(now / 360 + star.x) * 2.5, clamp(height * 0.012, 4, 9))
    }
    for (const actor of actors) drawBuddy(actor, now)
    dust = dust.filter(particle => now - particle.start < 470)
    for (const particle of dust) {
      const t = (now - particle.start) / 1000
      ctx.globalAlpha = Math.max(0, 1 - t / 0.47)
      ctx.fillStyle = particle.color
      ctx.fillRect(particle.x + particle.dx * t, particle.y + particle.dy * t + 105 * t * t, 2.6, 2.6)
    }
    ctx.globalAlpha = 1
    for (const actor of actors) if (actor.x != null) drawSpeech(ctx, actor, now, width, height)
  }

  function move(event) {
    const rect = container.getBoundingClientRect()
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  container.addEventListener('pointermove', move)
  container.addEventListener('pointerdown', event => {
    move(event)
    const hit = actors.slice().reverse().find(actor => Number.isFinite(actor.y) &&
      Math.abs(pointer.x - actor.x) <= actor.w / 2 + 7 && Math.abs(pointer.y - actor.y) <= actor.h / 2 + 6)
    if (!hit) { closeMenu(); return }
    const now = performance.now()
    hit.target = null
    hit.route = null
    if (hit.action?.key === 'nap') hit.action = null
    hit.greetUntil = now + 1700
    speak(hit, 'greet', now)
    menuActor = hit
    menuUntil = now + 6800
    buttons.climb.disabled = !nearestIcon(hit, world)
    menu.style.display = 'flex'
    menu.style.left = clamp(hit.x - menu.offsetWidth / 2, 2, Math.max(2, width - menu.offsetWidth - 2)) + 'px'
    menu.style.top = clamp(hit.y - hit.h / 2 - menu.offsetHeight - 9, 3, Math.max(3, height - menu.offsetHeight - 3)) + 'px'
  })
  window.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu() })
  container.addEventListener('pointerleave', () => { pointer = null })
  container.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') pointer = null })
  layout = initial.desktopLayout || null
  update(initial)
  resize()
  new ResizeObserver(resize).observe(container)
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting }).observe(container)
  }
  requestAnimationFrame(frame)
  return { update, reset, perform, setDesktopLayout }
}

import * as THREE from 'three'
import { box, createCharacter, disposeGroup, plastic } from './character.js'
import { themes } from './settings.js'

const VIEW_HEIGHT = 5.65
const CAMERA_HEIGHT = 6.7
const CAMERA_DISTANCE = 13.5
const LOOK_HEIGHT = 1.57
const CAMERA_ANGLE = Math.atan2(CAMERA_HEIGHT - LOOK_HEIGHT, CAMERA_DISTANCE)
const FLOOR_HEIGHT = -0.29
const damp = THREE.MathUtils.damp
const clamp = THREE.MathUtils.clamp

function ring(radius, width, color, opacity) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius - width, radius, 96),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

function brick(group, width, length, color) {
  const result = new THREE.Group()
  const material = plastic(color)
  box(result, [width, 0.31, length], [0, 0, 0], material, 0.075)
  const cols = width > 0.7 ? 2 : 1
  const rows = length > 0.7 ? 2 : 1
  for (let x = 0; x < cols; x++) {
    for (let z = 0; z < rows; z++) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.116, 0.09, 20), material)
      stud.position.set((x - (cols - 1) / 2) * 0.36, 0.19, (z - (rows - 1) / 2) * 0.35)
      stud.castShadow = true
      result.add(stud)
    }
  }
  group.add(result)
  return result
}

function createWorld(scene, theme) {
  const group = new THREE.Group()
  scene.add(group)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 75), new THREE.ShadowMaterial({ opacity: 0.36 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, -0.305, -12)
  floor.receiveShadow = true
  group.add(floor)

  const grid = new THREE.GridHelper(54, 74, theme.grid, theme.grid)
  grid.position.set(0, -0.3, -9)
  grid.material.opacity = 0.23
  grid.material.transparent = true
  group.add(grid)

  const platform = new THREE.Group()
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 1.24, 0.285, 72),
    plastic(theme.platform, { roughness: 0.43 }),
  )
  base.position.y = -0.152
  base.receiveShadow = true
  base.castShadow = true
  platform.add(base)
  const edge = ring(1.168, 0.025, theme.accent, 0.94)
  edge.position.y = -0.008
  platform.add(edge)
  const outer = ring(1.47, 0.014, theme.accent, 0.4)
  outer.position.y = -0.298
  platform.add(outer)
  group.add(platform)

  const props = [
    brick(group, 1.0, 0.8, theme.prop),
    brick(group, 0.55, 0.56, theme.accent),
    brick(group, 0.72, 0.48, theme.prop),
    brick(group, 0.83, 0.48, theme.prop),
  ]

  const coordinates = []
  const color = new THREE.Color(theme.star)
  const colors = []
  let seed = 23
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 160; i++) {
    coordinates.push((random() - 0.5) * 41, random() * 14 + 0.34, -random() * 16 - 1)
    const intensity = 0.14 + random() * 0.68
    colors.push(color.r * intensity, color.g * intensity, color.b * intensity)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 1.8, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0.68,
  }))
  group.add(stars)
  return { group, platform, props }
}

function formation(count, halfWidth, halfHeight) {
  const width = halfWidth * 2
  const columns = Math.min(count, Math.max(1, Math.ceil(Math.sqrt(count * width / 5))))
  const rows = Math.max(1, Math.ceil(count / columns))
  const scale = Math.min(1, width * 0.83 / (columns * 2.35), (2 * halfHeight - 0.65) / (rows * 3.92))
  const rowSpacing = scale * 4.02 / Math.sin(CAMERA_ANGLE)
  const middleHeight = FLOOR_HEIGHT + 1.91 * scale
  const centerZ = (middleHeight - LOOK_HEIGHT) / Math.tan(CAMERA_ANGLE)
  const homes = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns)
    const rowSize = Math.min(columns, count - row * columns)
    return {
      x: ((index % columns) - (rowSize - 1) / 2) * scale * 2.48,
      z: count === 1 ? 0 : centerZ + (row - (rows - 1) / 2) * rowSpacing,
    }
  })
  const zTravel = Math.max(0.7, (halfHeight - 1.9 * scale - 0.28) / Math.sin(CAMERA_ANGLE))
  return { scale, homes, minZ: centerZ - zTravel, maxZ: centerZ + zTravel }
}

function angleDamp(current, target, rate, dt) {
  const change = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + damp(0, change, rate, dt)
}

export function createScene(container, project, report = () => {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.33
  renderer.domElement.setAttribute('aria-hidden', 'true')
  container.prepend(renderer.domElement)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera()
  camera.position.set(0, CAMERA_HEIGHT, CAMERA_DISTANCE)
  camera.lookAt(0, LOOK_HEIGHT, 0)

  const ambient = new THREE.HemisphereLight('#dcd6ff', '#6c518e', 1.85)
  const key = new THREE.DirectionalLight('#fff1dc', 3.15)
  key.position.set(-4.5, 8, 5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 10, bottom: -9, far: 32 })
  key.shadow.normalBias = 0.025
  const rim = new THREE.DirectionalLight('#b286ff', 3.1)
  rim.position.set(4, 3.3, -4.5)
  const fill = new THREE.DirectionalLight('#abb8f6', 0.66)
  fill.position.set(4, 2, 5)
  scene.add(ambient, key, rim, fill)

  const pointer = new THREE.Vector2()
  let pointerInside = false
  let width = 1
  let height = 1
  let halfWidth = 4
  let halfHeight = VIEW_HEIGHT / 2
  let world
  let activeTheme
  let actors = []
  let layout
  let config
  let frame
  let lastTime = 0
  let reported = ''
  const head = new THREE.Vector3()
  const feet = new THREE.Vector3()
  const direction = new THREE.Vector2()

  function arrange(resetPositions) {
    layout = formation(actors.length, halfWidth, halfHeight)
    actors.forEach((actor, index) => {
      actor.home = layout.homes[index]
      actor.root.scale.setScalar(layout.scale)
      if (resetPositions || !actor.placed) {
        actor.root.position.set(actor.home.x, actors.length === 1 ? 0 : FLOOR_HEIGHT, actor.home.z)
        actor.root.rotation.y = -0.23
        actor.target = null
        actor.lastThreat = -Infinity
        actor.vx = 0
        actor.vz = 0
        actor.placed = true
      }
    })
    if (!world) return
    world.platform.visible = actors.length === 1
    const propPositions = [
      [-0.74, 0.02, -0.95, 0.24],
      [-0.59, 2.66, -1.4, -0.46],
      [0.69, 2.43, -1.5, 0.62],
      [0.77, -0.095, 0.24, -0.28],
    ]
    world.props.forEach((prop, index) => {
      const [x, y, z, rotation] = propPositions[index]
      prop.position.set(halfWidth * x, y, z)
      prop.rotation.set(index === 1 ? 0.37 : -0.16, rotation, index === 2 ? 0.27 : -0.14)
      prop.scale.setScalar(Math.min(1, halfWidth / 3.5))
      prop.visible = actors.length < 4
    })
  }

  function resize() {
    width = Math.max(1, container.clientWidth)
    height = Math.max(1, container.clientHeight)
    const aspect = width / height
    halfHeight = VIEW_HEIGHT / 2
    halfWidth = Math.max(1.76, aspect * halfHeight)
    halfHeight = halfWidth / aspect
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight, near: 0.1, far: 100 })
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    arrange(true)
  }

  function update(next) {
    config = next
    const theme = themes[next.theme] ?? themes.midnight
    if (activeTheme !== theme) {
      if (world) {
        scene.remove(world.group)
        disposeGroup(world.group)
      }
      activeTheme = theme
      scene.fog = new THREE.FogExp2(theme.base, 0.043)
      world = createWorld(scene, theme)
      rim.color.set(theme.light)
      container.style.setProperty('--scene-base', theme.base)
      container.style.setProperty('--scene-glow', theme.glow)
      container.style.setProperty('--scene-horizon', theme.horizon)
      container.style.setProperty('--scene-accent', theme.accent)
    }

    const original = new Map(actors.map(actor => [actor.id, actor]))
    const priorIds = actors.map(actor => actor.id).join()
    actors = next.characters.filter(character => character.visible).map(character => {
      const signature = [character.outfit, character.skin, character.hair, character.hairstyle, character.photo?.texture].join()
      const previous = original.get(character.id)
      if (previous?.signature === signature) {
        original.delete(character.id)
        return previous
      }
      const actor = createCharacter(character)
      actor.id = character.id
      actor.signature = signature
      scene.add(actor.root)
      return actor
    })
    for (const actor of original.values()) {
      scene.remove(actor.root)
      actor.dispose()
    }
    arrange(priorIds !== actors.map(actor => actor.id).join())
  }

  function point(x, y, z, target) {
    target.set(x, y, z).project(camera)
    target.set((target.x + 1) * width * 0.5, (1 - target.y) * height * 0.5, 0)
  }

  function near(actor, radius) {
    if (!pointerInside || !config.dodge) return false
    const { position, scale } = actor.root
    point(position.x, position.y + 3.36 * scale.y, position.z, head)
    point(position.x, position.y + 0.38 * scale.y, position.z, feet)
    const slice = clamp((pointer.y - head.y) / (feet.y - head.y), 0, 1)
    return Math.hypot(pointer.x - THREE.MathUtils.lerp(head.x, feet.x, slice),
      pointer.y - THREE.MathUtils.lerp(head.y, feet.y, slice)) <= radius
  }

  function chooseTarget(actor, time) {
    const xLimit = Math.max(0.5, halfWidth - actor.root.scale.x * 1.22)
    const at = actor.root.position
    const step = Math.min(xLimit * 1.2, 1.48 + config.speed / 56)
    let best
    let bestScore = -Infinity
    for (const dx of [-step, step, -step * 0.42, step * 0.42]) {
      for (const dz of [-0.88, 0.74, 0]) {
        const x = clamp(at.x + dx, -xLimit, xLimit)
        const z = clamp(at.z + dz, layout.minZ, layout.maxZ)
        point(x, at.y + actor.root.scale.y * 1.93, z, head)
        const travel = Math.hypot(x - at.x, z - at.z)
        let separation = 0
        for (const other of actors) {
          if (actor !== other) {
            const gap = Math.hypot(x - other.root.position.x, z - other.root.position.z)
            separation += Math.max(0, actor.root.scale.x * 1.45 - gap)
          }
        }
        const score = pointer.distanceTo(head) + travel * 8 - separation * 85 - Math.abs(z - actor.home.z) * 9
        if (travel > 0.21 && score > bestScore) {
          bestScore = score
          best = { x, z }
        }
      }
    }
    actor.target = best ?? null
    actor.lastChoice = time
  }

  function animate(timeMs) {
    frame = requestAnimationFrame(animate)
    const dt = Math.min(0.04, (timeMs - (lastTime || timeMs)) / 1000)
    const time = timeMs / 1000
    lastTime = timeMs
    const radius = Math.min(width, height) * (0.065 + config.range * 0.0016)
    let dodging = false

    actors.forEach((actor, index) => {
      const at = actor.root.position
      const threatened = near(actor, radius * (0.68 + actor.root.scale.x * 0.32))
      const remaining = actor.target && Math.hypot(actor.target.x - at.x, actor.target.z - at.z)
      if (!config.dodge) actor.target = null
      if (threatened) {
        actor.lastThreat = time
        if (!remaining || remaining < 0.19 || time - actor.lastChoice > 0.62) chooseTarget(actor, time)
      }
      if (remaining && remaining < 0.12 && !threatened) actor.target = null
      const returning = !config.dodge || time - actor.lastThreat > 1.25
      const goal = actor.target ?? (returning ? actor.home : at)
      direction.set(goal.x - at.x, goal.z - at.z)
      const distance = direction.length()
      const speed = actor.target ? 1.65 + config.speed * 0.072 : 1.9
      const velocity = Math.min(speed, distance * (actor.target ? 5 : 3))
      direction.normalize().multiplyScalar(velocity)
      actor.vx = damp(actor.vx, direction.x, 13, dt)
      actor.vz = damp(actor.vz, direction.y, 13, dt)
      at.x += actor.vx * dt
      at.z += actor.vz * dt

      const running = Math.min(1, Math.hypot(actor.vx, actor.vz) / 1.65)
      const rhythm = time * (10.4 + config.speed * 0.064) + index
      const bob = Math.sin(time * 2.15 + index) * 0.017
      const homeDistance = Math.hypot(at.x - actor.home.x, at.z - actor.home.z)
      const floor = actors.length > 1 ? FLOOR_HEIGHT : -0.28 * THREE.MathUtils.smoothstep(homeDistance, 0.57, 1.22)
      at.y = damp(at.y, floor, 18, dt)
      actor.body.position.y = bob + running * (0.02 + Math.abs(Math.sin(rhythm)) * 0.11)
      actor.body.rotation.x = damp(actor.body.rotation.x, running * 0.14, 9, dt)
      actor.root.rotation.y = angleDamp(actor.root.rotation.y,
        running > 0.12 ? Math.atan2(actor.vx, actor.vz + 0.56) : -0.23, 8, dt)
      for (const limb of [0, 1]) {
        const swing = Math.sin(rhythm + limb * Math.PI) * running
        actor.arms[limb].rotation.x = swing * 0.74 + bob
        actor.legs[limb].rotation.x = -swing * 0.68
      }
      actor.head.rotation.z = Math.sin(time * 1.4 + index) * 0.027 * (1 - running)
      dodging ||= Boolean(actor.target)
    })

    const status = dodging ? 'dodging' : 'idle'
    if (reported !== status) {
      reported = status
      report(status)
    }
    if (world) {
      world.props[1].position.y = 2.66 + Math.sin(time * 1.1) * 0.11
      world.props[2].position.y = 2.43 + Math.sin(time * 1.04 + 1.8) * 0.13
    }
    renderer.render(scene, camera)
  }

  function move(event) {
    const bounds = container.getBoundingClientRect()
    pointer.set(event.clientX - bounds.left, event.clientY - bounds.top)
    pointerInside = true
  }

  function leave() { pointerInside = false }

  container.addEventListener('pointermove', move)
  container.addEventListener('pointerdown', move)
  container.addEventListener('pointerleave', leave)
  container.addEventListener('pointercancel', leave)
  container.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') leave()
  })
  window.addEventListener('blur', leave)

  const observer = new ResizeObserver(resize)
  observer.observe(container)
  update(project)
  resize()
  frame = requestAnimationFrame(animate)

  return {
    update,
    reset() {
      leave()
      arrange(true)
    },
  }
}

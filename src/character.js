import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function plastic(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.32, ...extra })
}

export function box(parent, size, position, material, radius = 0.05) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, radius), material)
  mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function cylinder(parent, radius, height, position, material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 24), material)
  mesh.position.set(...position)
  mesh.castShadow = true
  parent.add(mesh)
  return mesh
}

function defaultFace() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#392326'
  ctx.strokeStyle = '#392326'
  ctx.lineWidth = 8
  ctx.lineCap = 'round'
  for (const [x, angle] of [[78, -0.18], [178, 0.18]]) {
    ctx.save()
    ctx.translate(x, 80)
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.moveTo(-14, 0)
    ctx.lineTo(11, 0)
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.ellipse(x, 109, 10, 14, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff3dd'
    ctx.beginPath()
    ctx.arc(x - 3, 104, 3.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#392326'
  }
  ctx.beginPath()
  ctx.moveTo(101, 153)
  ctx.quadraticCurveTo(128, 181, 155, 153)
  ctx.stroke()
  ctx.fillStyle = '#ae592b38'
  for (const x of [54, 202]) {
    ctx.beginPath()
    ctx.ellipse(x, 139, 15, 7, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  return canvas
}

function makeHair(head, style, hair) {
  if (style === 'none') {
    cylinder(head, 0.24, 0.1, [0, 0.67, 0], hair)
    return
  }
  box(head, [1.17, 0.24, 1.02], [0, 0.53, -0.016], hair, 0.115)
  box(head, [1.12, 0.53, 0.22], [0, 0.27, -0.45], hair, 0.095)
  for (const side of [-1, 1]) {
    box(head, [0.16, 0.37, 0.81], [side * 0.54, 0.35, 0.006], hair, 0.07)
  }
  if (style === 'curls') {
    for (let i = 0; i < 9; i++) {
      const x = (i % 5 - 2) * 0.215
      const z = i < 5 ? 0.38 : -0.03
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8), hair)
      curl.position.set(x, 0.53 + (i % 3) * 0.04, z)
      curl.scale.set(1, 1, 1.1)
      curl.castShadow = true
      head.add(curl)
    }
  }
  if (style === 'sweep') {
    for (let i = 0; i < 5; i++) {
      const strand = box(head, [0.27, 0.2, 0.93], [-0.43 + i * 0.21, 0.56 + i * 0.022, 0.095], hair, 0.085)
      strand.rotation.z = 0.23
      strand.rotation.y = -0.11
    }
    const fringe = box(head, [0.71, 0.24, 0.28], [-0.27, 0.44, 0.449], hair, 0.105)
    fringe.rotation.z = 0.25
  }
}

function makeArm(body, side, sleeve, cuff, skin) {
  const arm = new THREE.Group()
  arm.position.set(side * 0.63, 2.46, 0)
  arm.rotation.z = side * 0.12
  body.add(arm)
  box(arm, [0.36, 0.65, 0.43], [0, -0.32, 0], sleeve, 0.115)
  box(arm, [0.32, 0.13, 0.38], [0, -0.66, 0], cuff)
  const hand = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.071, 10, 24, Math.PI * 1.55), skin)
  hand.rotation.z = Math.PI * 0.24
  hand.position.set(0, -0.84, 0.067)
  hand.castShadow = true
  arm.add(hand)
  return arm
}

function makeLeg(body, side, pants, shoes, sole) {
  const leg = new THREE.Group()
  leg.position.set(side * 0.272, 1.1, 0)
  body.add(leg)
  box(leg, [0.49, 0.88, 0.57], [0, -0.44, 0.014], pants, 0.058)
  box(leg, [0.51, 0.27, 0.78], [0, -0.935, 0.104], shoes, 0.073)
  box(leg, [0.505, 0.074, 0.769], [0, -1.057, 0.104], sole, 0.036)
  return leg
}

export function createCharacter(settings) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  const outfit = new THREE.Color(settings.outfit)
  const sleeve = plastic(outfit)
  const cuff = plastic(outfit.clone().multiplyScalar(0.61))
  const pocket = plastic(outfit.clone().lerp(new THREE.Color('#16142b'), 0.24))
  const strings = plastic(outfit.clone().lerp(new THREE.Color('#ede4ff'), 0.76))
  const skin = plastic(settings.skin)
  const hair = plastic(settings.hair, { roughness: 0.4 })
  const pants = plastic('#38334d')
  const shoes = plastic('#231e35')
  const sole = plastic('#9389ac')

  box(body, [1.04, 0.31, 0.58], [0, 1.2, 0], pants)
  box(body, [1.18, 1.22, 0.76], [0, 1.9, 0], sleeve, 0.13)
  box(body, [1.18, 0.16, 0.75], [0, 1.365, 0], cuff)
  box(body, [1.03, 0.39, 0.57], [0, 2.39, -0.23], cuff, 0.175)
  box(body, [0.65, 0.24, 0.08], [0, 1.6, 0.382], pocket, 0.035)
  for (const side of [-1, 1]) {
    const string = box(body, [0.036, 0.33, 0.043], [side * 0.168, 2.21, 0.382], strings, 0.014)
    string.rotation.z = side * 0.13
    box(body, [0.049, 0.056, 0.046], [side * 0.187, 2.05, 0.384], cuff, 0.012)
  }
  cylinder(body, 0.282, 0.23, [0, 2.53, 0], skin)

  const head = new THREE.Group()
  head.position.y = 3.08
  body.add(head)
  box(head, [1.08, 1.04, 0.94], [0, -0.012, 0], skin, 0.17)
  for (const side of [-1, 1]) {
    box(head, [0.115, 0.23, 0.225], [side * 0.533, -0.043, 0.05], skin, 0.053)
  }
  makeHair(head, settings.hairstyle, hair)

  const texture = new THREE.CanvasTexture(defaultFace())
  texture.colorSpace = THREE.SRGBColorSpace
  const faceMaterial = new THREE.MeshStandardMaterial({
    map: texture, transparent: true, roughness: 0.68, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1,
  })
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.83, 0.805), faceMaterial)
  face.position.set(0, -0.045, 0.475)
  head.add(face)

  const faceImage = settings.photo?.texture ? new Image() : null
  if (faceImage) {
    faceImage.onload = () => {
      texture.image = faceImage
      texture.needsUpdate = true
    }
    faceImage.src = settings.photo.texture
  }

  return {
    root, body, head,
    arms: [-1, 1].map(side => makeArm(body, side, sleeve, cuff, skin)),
    legs: [-1, 1].map(side => makeLeg(body, side, pants, shoes, sole)),
    dispose() {
      if (faceImage) faceImage.onload = null
      disposeGroup(root)
    },
  }
}

export function disposeGroup(group) {
  const materials = new Set()
  group.traverse(child => {
    child.geometry?.dispose()
    if (child.material) materials.add(child.material)
  })
  for (const material of materials) {
    material.map?.dispose()
    material.dispose()
  }
}

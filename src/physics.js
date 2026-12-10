import { clamp } from './terrain.js'

// Positions use the sprite's feet. A platform catches the buddy only from above.
export const gravity = world => Math.max(world.height * 2.9, 440)
const ownsFoot = (body, surface) => body.x + body.w * 0.21 > surface.left && body.x - body.w * 0.21 < surface.right
const approach = (value, target, delta) => value + clamp(target - value, -delta, delta)

export function stepBody(body, world, dt, { vx = 0, lift = 0 } = {}) {
  const floor = world.surfaces[0]
  const unit = Math.min(world.width, world.height)
  const margin = Math.min(body.w * 0.49 + 2, (floor.right - floor.left) * 0.49)
  body.vx = approach(body.vx, vx, (body.ground ? 6.8 : 3.8) * unit * dt)
  body.x = clamp(body.x + body.vx * dt, floor.left + margin, floor.right - margin)
  if (body.ground && ownsFoot(body, body.ground) && !lift) return null
  body.ground = null
  const oldFoot = body.foot
  body.vy = clamp(body.vy + (gravity(world) - lift) * dt, -world.height * 1.9, world.height * 2.5)
  body.foot = Math.max(body.h + 3, oldFoot + body.vy * dt)
  if (body.foot === body.h + 3 && body.vy < 0) body.vy = 0

  if (body.vy < 0) return null
  let hit = null
  for (const surface of world.surfaces) {
    if (oldFoot <= surface.top + 1 && body.foot >= surface.top && ownsFoot(body, surface) && (!hit || hit.top > surface.top)) hit = surface
  }
  if (!hit && body.foot >= floor.top) hit = floor
  if (!hit) return null
  body.foot = hit.top
  body.ground = hit
  const impact = body.vy
  body.vy = 0
  return { impact, surface: hit }
}

export function launch(body, world, rise) {
  body.ground = null
  body.vy = -Math.sqrt(2 * gravity(world) * rise)
}

export function nearestIcon(body, world) {
  let closest = null
  let best = Infinity
  for (const surface of world.surfaces.slice(1)) {
    if (surface === body.ground || surface.top > body.foot + body.h * 0.22) continue
    const center = (surface.left + surface.right) / 2
    const score = Math.abs(body.x - center) + Math.abs(body.foot - surface.top) * 1.22
    if (score < best) {
      best = score
      closest = surface
    }
  }
  return closest
}

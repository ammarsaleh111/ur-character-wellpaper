import { clamp, drawStar } from './terrain.js'
import { gravity, launch, nearestIcon } from './physics.js'

export const skills = {
  jump: { name: 'Jump', duration: 1150 },
  double: { name: 'Double jump', duration: 1750 },
  dash: { name: 'Dash', duration: 470 },
  flip: { name: 'Somersault', duration: 1150 },
  flight: { name: 'Jet flight', duration: 2900 },
  climb: { name: 'Climb', duration: 5500 },
  nap: { name: 'Power nap', duration: 4200 },
  toss: { name: 'Star toss', duration: 1350 },
}

export function beginSkill(body, key, now, world) {
  if (!Object.hasOwn(skills, key) || !body?.w || body.x == null) return false
  const icon = key === 'climb' ? nearestIcon(body, world) : null
  if (key === 'climb' && !icon) return false
  const direction = body.x < (world.surfaces[0].left + world.surfaces[0].right) / 2 ? 1 : -1
  const center = icon ? (icon.left + icon.right) / 2 : null
  const floor = world.surfaces[0]
  const margin = body.w * 0.49 + 3
  const approachSide = icon ? clamp(body.x < center ? icon.left - body.w * 0.25 : icon.right + body.w * 0.25, floor.left + margin, floor.right - margin) : null
  const flightTarget = key === 'flight' ? nearestIcon(body, world) : null
  body.action = {
    key, start: now, direction, icon, center, flightTarget,
    side: approachSide,
  }
  body.target = null
  body.route = null
  body.bubble = null
  return true
}

export function skillMotion(body, now, world, dt) {
  const action = body.action
  if (!action) return null
  const { key, direction, icon, center, side, flightTarget } = action
  const elapsed = now - action.start
  const unit = Math.min(world.width, world.height)
  const pose = { key, direction, vx: 0, lift: 0, tilt: 0, squash: 0, elapsed }

  if (elapsed < 115 && ['jump', 'double', 'flip', 'flight'].includes(key)) {
    pose.squash = 0.18 * Math.sin(elapsed / 115 * Math.PI)
  }
  if (key === 'jump' || key === 'double' || key === 'flip') {
    if (elapsed >= 115 && !action.launched) {
      launch(body, world, world.height * (key === 'flip' ? 0.24 : 0.17))
      action.launched = true
    }
    if (key === 'double' && elapsed > 440 && !action.boosted && !body.ground) {
      launch(body, world, world.height * 0.17)
      action.boosted = true
      pose.boost = true
    }
    pose.vx = body.ground ? 0 : direction * unit * (key === 'jump' ? 0.2 : 0.38)
    if (key === 'flip' && !body.ground) pose.tilt = direction * Math.PI * 2 * clamp((elapsed - 115) / 760, 0, 1)
    if (action.launched && body.ground) pose.finished = true
  }
  if (key === 'dash') {
    pose.vx = direction * unit * 1.15
    pose.tilt = direction * 0.22
  }
  if (key === 'flight' && elapsed >= 115) {
    const targetX = flightTarget ? (flightTarget.left + flightTarget.right) / 2 : body.home + direction * world.width * 0.22
    const targetFeet = flightTarget ? flightTarget.top - body.h * 0.44 : world.surfaces[0].top - world.height * 0.39
    pose.vx = clamp((targetX - body.x) * 3.1, -unit * 0.73, unit * 0.73)
    // A powered ascent and controlled cruise give way to an ordinary fall.
    if (elapsed < 1900) {
      pose.lift = gravity(world) + clamp((Math.max(body.h + 6, targetFeet) - body.foot) * -8 + body.vy * 4.7, -gravity(world), gravity(world) * 1.7)
      pose.thrust = true
      pose.tilt = clamp(pose.vx / unit, -0.72, 0.72) * 0.28
    }
    if (elapsed > 1970 && body.ground) pose.finished = true
  }
  if (key === 'climb') {
    pose.vx = clamp((side - body.x) * 8, -unit * 0.75, unit * 0.75)
    const nearSide = Math.abs(body.x - side) < Math.max(7, body.w * 0.24)
    const handY = body.foot - body.h * 0.7
    if (!action.grabbed && nearSide && handY > icon.bottom) {
      // Cross the gap under a real icon under jet power before grabbing its edge.
      pose.lift = gravity(world) * 1.8
      pose.thrust = true
    } else if (action.grabbed || (nearSide && handY <= icon.bottom)) {
      action.grabbed = true
      pose.climbing = true
      body.ground = null
      body.vx = body.vy = 0
      // If the icon touches the top of the screen, hang from its side, then drop.
      const hasHeadroom = icon.top >= body.h + 3
      const grip = hasHeadroom ? icon.top : Math.max(body.h + 3, icon.top + body.h * 0.7)
      body.foot = Math.max(grip, body.foot - unit * 0.9 * dt)
      const overLip = body.foot <= grip + 0.1
      const goalX = overLip && hasHeadroom ? center : side
      body.x += clamp(goalX - body.x, -unit * 0.73 * dt, unit * 0.73 * dt)
      if (overLip && Math.abs(body.x - goalX) < 2) {
        if (hasHeadroom) {
          body.ground = icon
          pose.finished = true
        } else {
          action.hangSince ??= now
          pose.finished = now - action.hangSince >= 500
        }
      }
    }
  }
  if (key === 'nap' && body.ground) pose.tilt = Math.PI / 2 * clamp(Math.min(elapsed / 420, (skills.nap.duration - elapsed) / 380), 0, 1)
  if (elapsed >= skills[key].duration) pose.finished = true
  return pose
}

export function drawEffects(ctx, body, motion, now) {
  if (!motion) return
  const size = Math.max(2, body.h / 16)
  ctx.save()
  if (motion.thrust || motion.boost) {
    for (const side of [-1, 1]) {
      const x = body.x + side * body.w * 0.15
      const y = body.foot - 2
      const flame = size * (1.7 + Math.sin(now / 32 + side) * 0.6)
      ctx.fillStyle = '#ff865b'
      ctx.beginPath()
      ctx.moveTo(x - size * 0.46, y)
      ctx.lineTo(x + size * 0.46, y)
      ctx.lineTo(x - motion.tilt * 10, y + flame)
      ctx.fill()
      ctx.fillStyle = '#fff4aa'
      ctx.fillRect(x - size * 0.13, y, size * 0.26, flame * 0.61)
    }
  }
  if (motion.key === 'dash') {
    ctx.strokeStyle = '#fff0be'
    ctx.lineWidth = Math.max(1, size / 4)
    ctx.beginPath()
    for (let i = 0; i < 3; i++) {
      const x = body.x - motion.direction * body.w * 0.33
      const y = body.foot - body.h * 0.54 + size * i
      ctx.moveTo(x, y)
      ctx.lineTo(x - motion.direction * size * (3 + i), y)
    }
    ctx.stroke()
  }
  if (motion.key === 'toss') {
    const t = clamp(motion.elapsed / 1300, 0, 1)
    drawStar(ctx, body.x + motion.direction * size * (2 + 13 * t), body.foot - body.h * 0.63 - 36 * 4 * t * (1 - t), size, 1 - t * 0.75)
  }
  if (motion.key === 'nap' && motion.tilt > 1.4) {
    ctx.fillStyle = '#f9f0ff'
    ctx.font = 'bold 12px system-ui'
    ctx.fillText('z Z', body.x + body.w * 0.39, body.foot - 10 - Math.sin(now / 220) * 4)
  }
  ctx.restore()
}

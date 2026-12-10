import test from 'node:test'
import assert from 'node:assert/strict'
import { terrain } from '../src/terrain.js'
import { stepBody } from '../src/physics.js'
import { beginSkill, skillMotion } from '../src/skills.js'

const width = 1280, height = 720
const icon = { x: 0.45, y: 0.62, w: 0.05, h: 0.08 }
const dock = { bottom: 48 / height }

test('empty layouts and legacy sample settings produce only the screen edge or actual taskbar', () => {
  const [edge, ...previewIcons] = terrain(width, height, null, true)
  assert.equal(edge.top, height)
  assert.deepEqual(previewIcons, [])
  const [bar, ...hiddenIcons] = terrain(width, height, { dock, icons: [] }, true)
  assert.equal(bar.top, height - 48)
  assert.deepEqual(hiddenIcons, [])
})

test('reordering items preserves their surfaces and moving an icon replaces its old ledge', () => {
  const other = { ...icon, x: 0.12 }
  const surfaces = icons => terrain(width, height, { dock, icons }).slice(1)
  assert.deepEqual(surfaces([icon, other])[0], surfaces([other, icon])[1])
  const [moved] = surfaces([{ ...icon, x: 0.7 }])
  assert.equal(moved.left, width * 0.7)
  assert.notEqual(moved.id, surfaces([icon])[0].id)
  assert.deepEqual(surfaces([]), [])
})

for (const nearTop of [false, true]) {
  test(nearTop ? 'buddy hangs and releases at a top-row file' : 'buddy flies into reach then stands on the file', () => {
    const world = { width, height, surfaces: terrain(width, height, { dock, icons: [nearTop ? { ...icon, y: 0.015 } : icon] }) }
    const [floor, ledge] = world.surfaces
    const body = { w: 72, h: 96, x: width / 2, foot: floor.top, ground: floor, vx: 0, vy: 0 }
    assert.ok(beginSkill(body, 'climb', 0, world))
    let thrust = false, climbed = false
    for (let tick = 0; tick < 660; tick++) {
      const pose = skillMotion(body, tick * 1000 / 120, world, 1 / 120)
      thrust ||= Boolean(pose.thrust)
      climbed ||= Boolean(pose.climbing)
      if (!pose.climbing) stepBody(body, world, 1 / 120, pose)
      assert.ok(body.foot >= body.h)
      if (pose.finished) break
    }
    assert.ok(thrust && climbed)
    if (nearTop) {
      assert.ok(Number.isFinite(body.action.hangSince))
      for (let i = 0; i < 240; i++) stepBody(body, world, 1 / 120)
      assert.equal(body.foot, floor.top)
    } else {
      assert.equal(body.ground, ledge)
      assert.equal(body.foot, ledge.top)
    }
  })
}

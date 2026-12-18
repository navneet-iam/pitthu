import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { newView } from '../client/view.js'
import { follow } from '../scene/camera.js'
import { gait, advance, legPose } from '../scene/gait.js'
import { move, idle, STEP } from '../shared/rules.js'
import { use } from '../shared/arena.js'

test('feet alternate by distance and stand flat through the contact phase', () => {
  const counts = []
  for (const fps of [30, 60, 120]) {
    const g = gait()
    let last = -1,
      count = 0
    for (let i = 0; i < 4 * fps; i++) {
      advance(g, 6.3 / fps, 1 / fps, 0, false, false, 0)
      if (g.contact >= 0) {
        assert.notEqual(g.contact, last)
        last = g.contact
        count++
      }
      const hip = 0.927 - g.compress
      for (const side of [0, 1]) {
        const { thigh, knee, ankle, z } = legPose(g, side, hip, false)
        assert.ok(Number.isFinite(thigh + knee + ankle))
        if ((g.phase + 0.5 * side) % 1 > g.stance) continue
        const sole = hip - 0.442 * Math.cos(thigh) - 0.42 * Math.cos(thigh + knee) - 0.082
        assert.ok(Math.abs(sole) < 0.001)
        assert.ok(Math.abs(z + 0.442 * Math.sin(thigh) + 0.42 * Math.sin(thigh + knee)) < 0.001)
        assert.ok(Math.abs(thigh + knee + ankle) < 1e-6)
      }
    }
    counts.push(count)
  }
  assert.ok(counts[0] >= 15 && counts[0] <= 17)
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1)
})

test('no footfalls against a wall or midair, one compression on landing', () => {
  const g = gait()
  for (let i = 0; i < 60; i++) {
    advance(g, 0, STEP, 0, false, false, 0)
    assert.equal(g.contact, -1)
  }
  for (let vy = 7; vy >= -7; vy -= 0.5) {
    advance(g, 0.1, STEP, vy, true, false, 0)
    assert.equal(g.contact, -1)
  }
  advance(g, 0.1, STEP, 0, false, false, 0)
  assert.equal(g.contact, -1)
  assert.ok(g.landing && g.impact > 0.9)
  for (let i = 0; i < 45; i++) advance(g, 0, STEP, 0, false, false, 0)
  assert.ok(!g.landing && g.impact < 0.001)
})

test('release in flight preserves momentum, sand slows acceleration', () => {
  const runner = { x: 0, y: 0, z: 6, vx: 6, vz: 0, vy: 0 }
  const air = { ...runner, y: 1, vy: 3 }
  move(air, idle(), STEP)
  move(runner, idle(), STEP)
  assert.ok(air.vx > runner.vx)
  const dirt = { ...runner, vx: 0 },
    sand = { ...dirt }
  move(dirt, { x: 1, z: 0 }, STEP)
  use('beach')
  move(sand, { x: 1, z: 0 }, STEP)
  use('gully')
  assert.ok(dirt.vx > sand.vx)
})

test('stride and camera spring keep throw orientation stable and can be disabled', () => {
  function sample(motion, withGait) {
    const r = { view: newView() }
    const camera = new PerspectiveCamera(60, 1.6)
    const me = { x: 0, y: 0, z: 6, vx: 8, vz: 0 }
    const s = { round: 1, tick: 0 }
    follow(camera, r, s, me, me, STEP, motion)
    if (withGait) r.gait = { phase: 0.25, sprint: 1, weight: 1, bank: 0.6, contact: 1 }
    for (let i = 0; i < 15; i++) {
      s.tick++
      me.x += STEP * 8
      follow(camera, r, s, me, me, STEP, motion)
      if (r.gait) r.gait.contact = -1
    }
    assert.equal(Math.abs(r.view.yaw), 0)
    assert.equal(r.view.pitch, 0.3)
    return camera
  }
  const still = sample(0, false),
    off = sample(0, true),
    on = sample(1, true)
  assert.deepEqual(off.matrixWorld.elements, still.matrixWorld.elements)
  assert.equal(off.fov, still.fov)
  assert.ok(on.fov > off.fov && on.position.x > off.position.x)
})

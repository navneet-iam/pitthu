import test from 'node:test'
import assert from 'node:assert/strict'
import { direction, turn, newView, steer, rotate } from '../client/view.js'

const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6)
test('the same forward input works from either end of the court', () => {
  near(direction(0, -1, 0).z, -1)
  near(direction(0, -1, Math.PI).z, 1)
  near(direction(0, -1, Math.PI / 2).x, 1)
  near(direction(1, 0, Math.PI / 2).z, 1)
})
test('a held strafe maintains its world direction until the player steers', () => {
  const r = { view: newView() }
  steer(r, 1, 0, false, true)
  r.view.yaw = Math.PI / 2
  steer(r, 0.9, 0, false, true)
  near(r.input.x, 0.9)
  near(r.input.z, 0)
  steer(r, 0, 0)
  steer(r, 0, -1)
  near(r.input.x, 1)
  rotate(r, -Math.PI / 2, 5)
  near(r.input.z, -1)
  assert.ok(r.view.tilt <= 0.62)
})
test('camera turns through the shortest arc across the yaw boundary', () => {
  near(turn(Math.PI - 0.03, -Math.PI + 0.03), 0.06)
})

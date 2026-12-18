import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../shared/game.js'
import { settings, stoneKeys } from '../shared/rules.js'

function chase(options) {
  const game = new Game(
    null,
    [
      { id: 'a', team: 0 },
      { id: 'b', team: 1 },
    ],
    () => {},
    options,
  )
  game.phase = 'chase'
  const [a, b] = game.players
  game.give(b)
  Object.assign(game.stones[0], { state: 'loose', x: a.x, z: a.z })
  return { game, a, b }
}
const pick = { type: 'stone', action: 'pick' }
const stack = { type: 'stone', action: 'stack' }

test('stone settings default to automatic and exclude reserved keys', () => {
  assert.equal(settings().autoPick, true)
  assert.equal(settings().autoStack, true)
  assert.equal(settings().stoneKey, 'KeyE')
  for (const key of [
    'Space',
    'KeyF',
    'KeyC',
    'KeyP',
    'KeyM',
    'KeyW',
    'KeyS',
    'KeyA',
    'KeyD',
    'Digit1',
    'Digit6',
    'Tab',
    'Escape',
  ]) {
    assert.ok(!stoneKeys.includes(key))
    assert.equal(settings({ stoneKey: key }).stoneKey, 'KeyE')
  }
})

for (const autoPick of [true, false])
  for (const autoStack of [true, false]) {
    test(`stone actions with auto pickup ${autoPick} and auto stack ${autoStack}`, () => {
      const { game, a } = chase({ autoPick, autoStack, stoneKey: 'KeyR' })
      game.command(a, { type: 'stoneControls', autoPick: !autoPick, autoStack: !autoStack })
      game.step()
      assert.equal(a.carry, autoPick ? 0 : null)
      if (!autoPick) game.command(a, pick)
      assert.equal(a.carry, 0)
      game.command(a, stack)
      assert.equal(a.carry, 0, 'out of reach')
      a.z = 0.7
      game.command(a, pick)
      assert.equal(a.carry, 0, 'stale pickup cannot stack')
      game.step()
      assert.equal(a.carry, autoStack ? null : 0)
      if (!autoStack) game.command(a, stack)
      assert.equal(a.carry, null)
      assert.equal(game.stones[0].state, 'stack')
      assert.deepEqual(game.score, [1, 0])
      game.startRound()
      assert.equal(game.settings.autoPick, autoPick)
      assert.equal(game.settings.autoStack, autoStack)
      assert.equal(game.attack, 1)
    })
  }

test('manual stones require a nearby active attacker and leave ball pickup automatic', () => {
  const { game, a, b } = chase({ autoPick: false, autoStack: false })
  Object.assign(b, { x: a.x, z: a.z })
  game.command(b, pick)
  assert.equal(b.carry, null)
  a.out = true
  game.command(a, pick)
  assert.equal(a.carry, null)
  a.out = false
  a.y = 1
  game.command(a, pick)
  assert.equal(a.carry, null)
  a.y = 0
  game.phase = 'serve'
  game.command(a, pick)
  assert.equal(a.carry, null)
  game.phase = 'chase'
  game.ball = { x: b.x, z: b.z, y: 0.1, vx: 0, vy: 0, vz: 0, age: 1, live: false }
  game.step()
  assert.equal(game.ball.owner, b.id)
  assert.equal(a.carry, null)
})

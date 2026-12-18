import test from 'node:test'
import assert from 'node:assert/strict'
import { direct, DURATION, PERIOD, REVEAL, EYES_OPEN, TRANSFORMATION } from '../portal/timeline.js'
import { games } from '../portal/catalog.js'
import { existsSync } from 'node:fs'

const cameraAt = (time) => Object.values(direct(time).camera).flat()

test('the camera reaches the face before the eyes open and the light fades', () => {
  assert.ok(direct(0).camera.pos[2] < 0)
  const opening = direct(10.8)
  assert.ok(opening.camera.pos[2] > 0.5)
  assert.ok(opening.blink > 0 && opening.blink < 1)
  assert.equal(direct(11.3).blink, 0)
  assert.ok(direct(11.3).sun > 0.8)
  assert.ok(TRANSFORMATION >= 29)
  const end = EYES_OPEN + TRANSFORMATION
  let last = direct(EYES_OPEN)
  for (let t = EYES_OPEN + 0.05; t < end; t += 0.05) {
    const frame = direct(t)
    assert.ok(frame.night >= last.night && frame.sun <= last.sun)
    assert.ok(frame.scale.actor < 0.6 && frame.scale.actor !== frame.scale.particles)
    last = frame
  }
  assert.ok(last.resolve > 0.95)
  assert.ok(direct(12).camera.pos[1] < 1.6 && last.camera.pos[1] > 1.67)
  assert.ok(direct(12).frameRight > 0.14 && last.frameRight === 0)
})

test('Asha smiles, questions, recoils, winces and hardens into the final stare', () => {
  const [happy, confused, betrayed, pain, anger, villain] = [12, 17, 21, 26, 34, 40].map(direct)
  assert.ok(happy.smile > 0.9 && happy.night === 0)
  assert.ok(confused.question > 0.9 && confused.smile === 0)
  assert.ok(betrayed.shock > 0.9 && betrayed.jaw > 0.8)
  assert.ok(pain.hurt > 0.5 && pain.blink === 1 && pain.jaw < 0.1)
  assert.ok(anger.snarl > 0.8 && anger.anger > 0.9)
  assert.ok(villain.snarl < anger.snarl && villain.lift > anger.lift && villain.night === 1)
  for (let t = 0; t < 60; t += 0.01) {
    const frame = direct(t)
    for (const k of ['blink', 'resolve', 'question', 'hurt', 'smile', 'jaw', 'snarl']) {
      assert.ok(frame[k] >= 0 && frame[k] <= 1)
    }
  }
})

test('lightning is confined to three separated strikes in the transition', () => {
  const onsets = []
  let active = false
  for (let t = 0; t < DURATION + PERIOD; t += 0.01) {
    const { power } = direct(t).lightning
    assert.ok(power >= 0 && power <= 1)
    if (power > 0 && !active) onsets.push(t)
    active = power > 0
  }
  assert.equal(onsets.length, 3)
  assert.ok(onsets[0] > EYES_OPEN && onsets[2] < EYES_OPEN + TRANSFORMATION)
  assert.ok(onsets[1] - onsets[0] > 6 && onsets[2] - onsets[1] > 6)
})

test('the title and all subsequent orbits stay at night, with natural blinks', () => {
  let closed = 0,
    open = 0
  for (let t = REVEAL; t < DURATION + PERIOD * 3; t += 0.025) {
    const d = direct(t)
    assert.equal(d.night, 1)
    assert.equal(d.breakthrough, 0)
    assert.ok(d.camera.pos[2] > 0.5)
    assert.ok(d.resolve > 0.75)
    if (d.blink > 0.9) closed++
    if (d.blink === 0) open++
  }
  assert.ok(closed > 0 && open > closed * 10)
})

test('the dolly meets the orbit smoothly and camera parameters repeat without a cut', () => {
  const epsilon = 0.0001
  for (const t of [DURATION, DURATION + PERIOD]) {
    const before = cameraAt(t - epsilon),
      at = cameraAt(t),
      after = cameraAt(t + epsilon)
    at.forEach((v, i) => {
      assert.ok(Math.abs(v - cameraAt(DURATION)[i]) < 1e-8)
      assert.ok(Math.abs((after[i] + before[i] - 2 * v) / epsilon) < 0.002)
    })
  }
})

test('published library cards link to actual games and artwork', () => {
  assert.equal(new Set(games.map((g) => g.id)).size, games.length)
  assert.equal(games.find((g) => g.id === 'pitthu').route, '/pitthu')
  for (const game of games) {
    assert.ok(existsSync('public' + game.artwork))
    assert.ok(existsSync('public' + game.thumbnail))
    if (game.status === 'playable' && game.route.startsWith('/'))
      assert.ok(existsSync('app' + game.route + '/page.js'))
  }
})

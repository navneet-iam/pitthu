import test from 'node:test'
import assert from 'node:assert/strict'
import { Server } from 'socket.io'
import { io } from 'socket.io-client'
import { createServer } from 'node:http'
import { once } from 'node:events'
import rapier from '@dimforge/rapier3d-compat'
import { manage } from '../server/rooms.js'
import { RULES } from '../shared/rules.js'

test(
  'private capacity, team balance, resume, synchronized rounds, rematch and public queue',
  { timeout: 12000 },
  async () => {
    await rapier.init()
    const http = createServer()
    const host = new Server(http)
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const cleanup = manage(host, rapier),
      sockets = []
    const connect = () => {
      const s = io('http://127.0.0.1:' + http.address().port, {
        transports: ['websocket'],
        forceNew: true,
      })
      sockets.push(s)
      return s
    }
    // Short durations keep this a real network test without waiting two full rounds.
    Object.assign(RULES, { duration: 0.9, countdown: 0.25, intermission: 0.2 })
    try {
      const players = Array.from({ length: 8 }, connect)
      let code, room, token
      for (const [i, s] of players.entries()) {
        const info = once(s, 'identity'),
          next = once(s, 'room')
        s.emit('enter', { kind: i ? 'join' : 'create', name: 'Player ' + i, code })
        token = (await info)[0].token
        room = (await next)[0]
        code = room.code
      }
      assert.deepEqual(
        room.members.map((m) => m.team),
        [0, 1, 0, 1, 0, 1, 0, 1],
      )
      const extra = connect()
      extra.emit('enter', { kind: 'join', code })
      assert.match((await once(extra, 'problem'))[0], /unavailable/)
      const lobbyUpdate=(fn)=>new Promise(resolve=>{
        function listener(room){if(fn(room)){players[0].off('room',listener);resolve(room)}}
        players[0].on('room',listener)
      })
      assert.equal(room.host,room.members[0].id)
      const begin = Promise.all(players.map((s) => once(s, 'begin')))
      const ready=lobbyUpdate(room=>room.members.slice(1).every(m=>m.ready))
      players.slice(1).forEach((s) => s.emit('ready', true))
      await ready
      players[1].emit('start')
      await new Promise(r=>setTimeout(r,75))
      players[0].emit('start')
      const states = await begin
      assert.ok(states.every(([s]) => s.tick === 0 && s.phase === 'countdown'))
      const paused=lobbyUpdate(r=>r.paused)
      const frozen=once(players[0],'frozen')
      players[0].emit('pause',true)
      await paused
      const [snapshot]=await frozen
      players[2].emit('pause',false)
      await new Promise(r=>setTimeout(r,310))
      const resumed=once(players[0],'frozen')
      players[0].emit('pause',false)
      assert.equal((await resumed)[0].tick,snapshot.tick)
      const offline = once(players[0], 'room')
      players.pop().disconnect()
      assert.equal((await offline)[0].members[7].online, false)
      const replacement = connect()
      replacement.emit('resume', token)
      players.push(replacement)
      const [resume] = await once(replacement, 'begin')
      assert.equal(resume.players.length, 8)
      const results = await Promise.all(
        players.map(
          (s) =>
            new Promise((resolve) => {
              s.on('frame', (state) => {
                if (state.phase === 'result') resolve(state)
              })
            }),
        ),
      )
      assert.ok(results.every((s) => s.round === 2 && s.attack === 1 && s.score.join() === '1,1'))
      const again = once(players[0], 'begin')
      const rematchReady=lobbyUpdate(room=>room.members.slice(1).every(m=>m.ready))
      players.slice(1).forEach((s) => s.emit('ready', true))
      await rematchReady
      players[0].emit('start')
      assert.deepEqual((await again)[0].score, [0, 0])
      extra.emit('enter', { kind: 'public' })
      const pub = (await once(extra, 'room'))[0]
      assert.notEqual(pub.code, code)
      const last = connect()
      last.emit('enter', { kind: 'public' })
      assert.equal((await once(last, 'room'))[0].code, pub.code)
    } finally {
      sockets.forEach((s) => s.disconnect())
      host.disconnectSockets(true)
      cleanup()
      await host.close()
    }
  },
)

test('the host arranges teams and picks the arena in a private room', { timeout: 8000 }, async () => {
  await rapier.init()
  const http = createServer()
  const host = new Server(http)
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const cleanup = manage(host, rapier),
    sockets = []
  const connect = () => {
    const s = io('http://127.0.0.1:' + http.address().port, { transports: ['websocket'], forceNew: true })
    sockets.push(s)
    return s
  }
  const until = (s, fn) =>
    new Promise((resolve) => {
      const listener = (room) => {
        if (fn(room)) {
          s.off('room', listener)
          resolve(room)
        }
      }
      s.on('room', listener)
    })
  try {
    const [a, b, c] = [connect(), connect(), connect()]
    a.emit('enter', { kind: 'create', name: 'Host' })
    let room = (await once(a, 'room'))[0]
    assert.equal(room.members[0].team, 0)
    for (const s of [b, c]) {
      const next = until(a, (r) => r.members.length === (s === b ? 2 : 3))
      s.emit('enter', { kind: 'join', code: room.code, name: s === b ? 'B' : 'C' })
      room = await next
    }
    assert.deepEqual(room.members.map((m) => m.team), [0, 1, 0])
    const [, bee, cee] = room.members
    // Guests cannot rearrange teams; the host can.
    b.emit('team', { id: cee.id, team: 1 })
    let moved = until(a, (r) => r.members[2].team === 1)
    a.emit('team', { id: cee.id, team: 1 })
    room = await moved
    assert.deepEqual(room.members.map((m) => m.team), [0, 1, 1])
    // Everyone on one side blocks the start until the host moves someone back.
    moved = until(a, (r) => r.members.every((m) => m.team === 1))
    a.emit('team', { id: room.members[0].id, team: 1 })
    room = await moved
    b.emit('ready', true)
    c.emit('ready', true)
    await until(a, (r) => r.members.slice(1).every((m) => m.ready))
    a.emit('start')
    await new Promise((r) => setTimeout(r, 150))
    const check = once(a, 'room')
    a.emit('ready', false)
    assert.equal((await check)[0].playing, false)
    moved = until(a, (r) => r.members[1].team === 0)
    a.emit('team', { id: bee.id, team: 0 })
    room = await moved
    const arena = until(a, (r) => r.options.arena === 'beach')
    a.emit('configure', { duration: 60, rounds: 2, attempts: 3, arena: 'beach' })
    room = await arena
    const edited = until(a, r => r.options.rounds === 4)
    a.emit('configure', { duration: 45 })
    a.emit('configure', { rounds: 4 })
    assert.deepEqual((await edited).options, {
      duration: 45, rounds: 4, attempts: 3, arena: 'beach',
      autoPick: true, autoStack: true, stoneKey: 'KeyE',
    })
    const guestView = until(b, r => r.options.stoneKey === 'KeyR')
    a.emit('configure', { autoPick: false, autoStack: false, stoneKey: 'KeyR' })
    const manual = (await guestView).options
    assert.equal(manual.autoPick, false)
    assert.equal(manual.autoStack, false)
    b.emit('configure', { autoPick: true, stoneKey: 'KeyQ' })
    a.emit('configure', { stoneKey: 'KeyW' })
    a.emit('configure', { autoPick: 'off' })
    a.emit('configure', { duration: 60, rounds: 2, attempts: 3, arena: 'moon' })
    b.emit('ready', true)
    c.emit('ready', true)
    await until(a, (r) => r.members.slice(1).every((m) => m.ready))
    const begin = once(b, 'begin')
    a.emit('start')
    const [state] = await begin
    assert.equal(state.arena, 'beach')
    assert.deepEqual(state.players.map((p) => p.team), [1, 0, 1])
    // Even the host cannot change the key or automate stone actions during play.
    a.emit('configure', { autoPick: true, autoStack: true, stoneKey: 'KeyE' })
    // Teams stay put once a match is running.
    a.emit('shuffle')
    a.emit('team', { id: bee.id, team: 1 })
    await new Promise((r) => setTimeout(r, 120))
    const ended = until(a, (r) => !r.playing)
    a.emit('stop')
    const after = await ended
    assert.deepEqual(after.options, manual)
    assert.deepEqual(after.members.map((m) => m.team), [1, 0, 1])
  } finally {
    sockets.forEach((s) => s.disconnect())
    host.disconnectSockets(true)
    cleanup()
    await host.close()
  }
})

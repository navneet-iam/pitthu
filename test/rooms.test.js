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

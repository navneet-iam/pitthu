import { randomInt, randomUUID } from 'node:crypto'
import { Game } from '../shared/game.js'
import { STEP,settings,matchOptions } from '../shared/rules.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('')
const clean = (n) =>
  typeof n === 'string'
    ? n
        .trim()
        .replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '')
        .slice(0, 16)
    : ''
const round = (n) => Math.round(n * 100) / 100
// Public queues alternate teams automatically. In a private room the host
// arranges teams, so joiners only fill the smaller side and nobody moves later.
const MAX_TEAM = 4
const count = (room, team) => room.members.filter((m) => m.team === team).length
function balance(room) {
  if (room.public) room.members.forEach((m, i) => (m.team = i % 2))
}
function place(room, m) {
  if (room.public) return balance(room)
  const [gold, blue] = [0, 1].map((t) => room.members.filter((o) => o !== m && o.team === t).length)
  m.team = blue < gold ? 1 : 0
}
export function manage(io, rapier) {
  const rooms = new Map(),
    sessions = new Map()
  function update(room) {
    io.to(room.code).emit('room', {
      code: room.code,
      host:room.members[0].id,
      options:room.options,
      paused:room.paused,
      public: room.public,
      playing: !!room.game,
      members: room.members.map(({ id, name, team, ready, socket }) => ({
        id,
        name,
        team,
        ready,
        online: !!socket,
      })),
    })
  }
  function check(room,requested=false) {
    // Public queues launch on readiness. A private room needs an explicit host start.
    if(!room.public&&!requested)return
    if (room.members.length < 2 || !room.members.every((m,i) => m.socket && (m.ready||(!room.public&&i===0)))) return
    // Each side needs one to four players; spawn spots exist for four a side.
    if ([0, 1].some((t) => !count(room, t) || count(room, t) > MAX_TEAM)) return
    if (room.game && room.game.phase !== 'result') return
    room.members.forEach((m) => (m.ready = false))
    room.game?.dispose()
    room.paused=false
    room.game = new Game(rapier, room.members, (...args) => io.to(room.code).emit('effect', ...args),room.options)
    room.lastStones = ''
    room.finished = false
    update(room)
    io.to(room.code).emit('begin', room.game.snapshot())
  }
  function remove(member) {
    clearTimeout(member.expire)
    const room = member.room
    sessions.delete(member.token)
    room.members = room.members.filter((m) => m !== member)
    if (room.game) {
      room.game.dispose()
      room.game = null
      room.paused=false
      io.to(room.code).emit('aborted', member.name + ' left the match')
      room.members.forEach((m) => (m.ready = false))
    }
    if (!room.members.length) rooms.delete(room.code)
    else {
      balance(room)
      update(room)
      check(room)
    }
  }
  io.on('connection', (socket) => {
    let member,
      limit = 0,
      since = 0
    function attach(m) {
      clearTimeout(m.expire)
      member = m
      m.socket = socket
      socket.join(m.room.code)
      socket.emit('identity', { id: m.id, token: m.token })
      update(m.room)
      if (m.room.game) socket.emit('begin', m.room.game.snapshot())
      check(m.room)
    }
    socket.on('resume', (token) => {
      if (member) return
      const m = sessions.get(token)
      if (m && !m.socket) attach(m)
      else socket.emit('problem', 'Session unavailable. Join a room again.')
    })
    socket.on('enter', (data) => {
      if (member || !data) return
      const { kind } = data
      if (!['join', 'create', 'public'].includes(kind)) return
      const name = clean(data.name) || 'Guest' + randomInt(100, 999)
      let room
      if (kind === 'join') {
        room = rooms.get((typeof data.code === 'string' ? data.code : '').toUpperCase().trim())
        if (!room || room.game || room.members.length >= 8)
          return socket.emit('problem', 'Room unavailable. Check the code or try another room.')
      } else {
        if (kind === 'public')
          room = Array.from(rooms.values()).find((v) => v.public && !v.game && v.members.length < 8)
        if (!room) {
          let key = code()
          while (rooms.has(key)) key = code()
          room = { code: key, public: kind === 'public', members: [],options:settings(),paused:false }
          rooms.set(key, room)
        }
      }
      const m = { id: randomUUID().slice(0, 8), name, token: randomUUID(), room, ready: false, team: 0 }
      room.members.push(m)
      sessions.set(m.token, m)
      place(room, m)
      attach(m)
    })
    socket.on('configure', value=>{
      const room=member?.room
      if(!room||room.members[0]!==member||room.game||room.public)return
      // A host may edit another field before the last update returns.
      // Merge validated changes into the latest room state in socket order.
      if (!value || typeof value !== 'object' || Array.isArray(value)) return
      const keys = Object.keys(value)
      if (!keys.length || !keys.every(k => Object.hasOwn(matchOptions,k) && matchOptions[k].includes(value[k]))) return
      room.options = settings({ ...room.options, ...value })
      room.members.forEach(m=>m.ready=false)
      update(room)
    })
    // Host moves one player to the other side, before a match starts.
    socket.on('team', (data) => {
      const room = member?.room
      if (!room || room.members[0] !== member || room.public || room.game) return
      const m = room.members.find((o) => o.id === data?.id)
      if (!m || ![0, 1].includes(data.team) || m.team === data.team || count(room, data.team) >= MAX_TEAM) return
      m.team = data.team
      update(room)
    })
    socket.on('shuffle', () => {
      const room = member?.room
      if (!room || room.members[0] !== member || room.public || room.game) return
      const order = room.members.map((m) => [Math.random(), m]).sort((a, b) => a[0] - b[0])
      order.forEach(([, m], i) => (m.team = i % 2))
      update(room)
    })
    socket.on('start',()=>{
      if(member&&member.room.members[0]===member&&!member.room.public)check(member.room,true)
    })
    socket.on('stop',()=>{
      const room=member?.room
      if(!room?.game||room.members[0]!==member)return
      room.game.dispose()
      room.game=null
      room.paused=false
      room.finished=false
      room.members.forEach((m) => (m.ready = false))
      io.to(room.code).emit('aborted', 'The host ended the match')
      update(room)
    })
    socket.on('pause',value=>{
      const room=member?.room
      if(!room?.game||room.members[0]!==member||room.finished||typeof value!=='boolean'||room.paused===value)return
      room.paused=value
      for(const p of room.game.players){
        p.input={x:0,z:0}
        p.charge=null
      }
      update(room)
      io.to(room.code).emit('frozen',room.game.snapshot())
    })
    socket.on('ready', (value) => {
      if (!member) return
      const room = member.room
      if (room.game && room.game.phase !== 'result') return
      member.ready = value === true
      update(room)
      check(room)
    })
    socket.on('input', (data) => {
      const g = member?.room.game
      if (!g) return
      const paused = member.room.paused || member.room.members.some((m) => !m.socket)
      if (paused) return
      const now = performance.now()
      if (now - since > 1000) {
        since = now
        limit = 0
      }
      if (++limit > 90) return
      g.command(
        g.players.find((p) => p.id === member.id),
        data,
      )
    })
    socket.on('leave', () => {
      if (member) {
        socket.leave(member.room.code)
        remove(member)
        member = null
      }
    })
    socket.on('disconnect', () => {
      if (!member) return
      const m = member
      m.socket = null
      for (const p of m.room.game?.players || []) {
        p.charge = null
        p.input = { x: 0, z: 0 }
      }
      m.expire = setTimeout(() => remove(m), 25000)
      update(m.room)
    })
  })
  let last = performance.now(),
    acc = 0
  const timer = setInterval(() => {
    const now = performance.now()
    acc += Math.min(0.2, (now - last) / 1000)
    last = now
    while (acc >= STEP) {
      acc -= STEP
      for (const room of rooms.values()) {
        const g = room.game
        if (!g || room.paused || room.finished || room.members.some((m) => !m.socket)) continue
        g.step()
        if (g.tick % 3 !== 0 && g.phase !== 'result') continue
        const s = g.snapshot()
        // Reliable ordered stream. Omit unchanged stone data, pack player poses,
        // and never transmit meshes, colliders or static arena data.
        const key = JSON.stringify(s.stones)
        if (room.lastStones === key) delete s.stones
        else room.lastStones = key
        const poses = s.players.map((p) => [
          round(p.x),
          round(p.z),
          round(p.vx),
          round(p.vz),
          +p.out,
          p.carry,
          p.charge,
          p.action,
          p.acted,
          p.aim,round(p.y),round(p.vy),p.emote,p.emoteTick,
          +p.crouch,round(p.stamina),+p.tired,
        ])
        delete s.players
        io.to(room.code).emit('frame', s, poses)
        room.finished = g.phase === 'result'
      }
    }
  }, 1000 / 60)
  return () => {
    clearInterval(timer)
    for (const room of rooms.values()) {
      room.game?.dispose()
      room.members.forEach((m) => clearTimeout(m.expire))
    }
  }
}

import { io } from 'socket.io-client'
import { settings } from '../shared/rules'
import { runtime as r, receive, reset, event, set, useUI } from './runtime'

let socket
export const preload = () => import('../scene/Arena')
export function connect() {
  socket = io(process.env.NEXT_PUBLIC_GAME_SERVER_URL || undefined, { autoConnect: false })
  r.send = (data) => {
    if (socket.connected) (data.type === 'move' ? socket.volatile : socket).emit('input', data)
  }
  socket.on('connect', () => {
    set({ connected: true, error: '' })
    if (sessionStorage.session) socket.emit('resume', sessionStorage.session)
  })
  socket.on('disconnect', () => set({ connected: false }))
  socket.on('identity', ({ id, token }) => {
    r.id = id
    sessionStorage.session = token
    set({ mode: 'lobby', error: '' })
    preload()
  })
  socket.on('problem', (error) => {
    sessionStorage.removeItem('session')
    reset()
    set({ error, mode: 'home', room: null })
  })
  socket.on('room', (room) => {
    if (room.paused||room.members.some((m) => !m.online))r.charging=0
    set({ room: { ...room, options: settings(room.options) } })
  })
  socket.on('aborted', (error) => {
    reset()
    set({ error, mode: 'lobby' })
  })
  socket.on('begin', (s) => {
    reset()
    receive(s)
    set({ mode: 'online' })
  })
  socket.on('frozen',receive)
  socket.on('effect', event)
  socket.on('frame', (s, poses) => {
    const prev = r.state
    if (!prev || useUI.getState().mode !== 'online') return
    s.stones ??= prev.stones
    s.players = poses.map(([x, z, vx, vz, out, carry, charge, action, acted, aim,y,vy,emote,emoteTick,crouch,stamina,tired], i) => ({
      ...prev.players[i],
      x,
      z,
      vx,
      vz,
      out: !!out,
      carry,
      charge,
      action,
      acted,
      aim,y,vy,emote,emoteTick,crouch:!!crouch,stamina,tired:!!tired,
    }))
    receive(s)
  })
  socket.connect()
  return () => {
    socket.removeAllListeners()
    socket.disconnect()
  }
}
export function enter(kind, name, code) {
  if (kind === 'practice') {
    sessionStorage.removeItem('session')
    r.id = 'you'
    reset()
    set({ mode: 'practice', error: '' })
  } else if (socket?.connected) socket.emit('enter', { kind, name, code })
  else set({ error: 'Server unavailable. Try practice while we reconnect.' })
}
export function ready(value) {
  socket?.emit('ready', value)
}
export function leave() {
  sessionStorage.removeItem('session')
  if (socket?.connected) socket.emit('leave')
  reset()
  set({ mode: 'home', room: null, error: '', blocked: false })
}

export function configure(options){socket?.emit('configure',options)}
export function start(){socket?.emit('start')}
export function pause(value){if(socket?.connected)socket.emit('pause',value)}
export function stop(){if(socket?.connected)socket.emit('stop')}
export function team(id,side){if(socket?.connected)socket.emit('team',{id,team:side})}
export function shuffle(){if(socket?.connected)socket.emit('shuffle')}

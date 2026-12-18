import { newView, turn } from './view'
import { create } from 'zustand'
import { sound, voice, crowd } from './audio'
import { idle, distance, RULES, settings, clamp, height, nearbyStone, canStack } from '../shared/rules'

export const keyLabel = (key = RULES.stoneKey) => ({
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
}[key] || key.replace(/^(Key|Digit)/, ''))
export const practiceDefaults = () => ({ ...settings(), team: 1, skill: 1 })
export const useUI = create(() => ({
  hud: null,
  notice: '',
  room: null,
  error: '',
  mode: 'home',
  connected: false,
  blocked: false,
  practiceSettings: practiceDefaults(),
  music: true,
  sensitivity: 1,
  motion: 0.7,
  invert: false,
  locked: false,
}))
export const set = useUI.setState
export const runtime = {
  state: null,
  view: newView(),
  id: 'you',
  local: null,
  send: null,
  input: idle(),
  nodes: {},
  charging: 0,
  aim: null,
  path: null,
  shake: null,
  version: 0,
}
export function command(data) {
  if (runtime.local) runtime.local.command(runtime.local.players[0], data)
  else runtime.send?.(data)
}
// The room broadcast also precedes reconnects and rematches. A saved
// practice preference must never override the rules in a multiplayer room.
export function stoneControls(state) {
  return state.mode === 'practice' ? state.practiceSettings : state.room?.options ?? RULES
}
export function handleStone() {
  const state = useUI.getState()
  const { hud } = state
  const { autoPick, autoStack } = stoneControls(state)
  if (suspended() || !hud || hud.out || hud.phase !== 'chase' || hud.me !== hud.attack) return
  if (hud.carry ? autoStack : autoPick) return
  command({ type: 'stone', action: hud.carry ? 'stack' : 'pick' })
}
export const power = () =>
  runtime.charging ? clamp((performance.now() - runtime.charging) / (1000 * RULES.chargeTime), 0, 1) : 0
// Throw direction comes from the camera: yaw left and right, pitch for the
// launch angle. A light pull toward a target close to the crosshair keeps
// trackpad aiming fair without taking the skill away.
export function aiming(s, p) {
  const v = runtime.view
  let yaw = v.yaw
  const pitch = clamp(0.4 - (v.pitch ?? 0.3), -0.6, 0.95)
  const goals =
    s.phase === 'serve'
      ? [{ x: 0, z: 0, pull: 0.07 }]
      : s.players.filter((t) => t.team === s.attack && !t.out && t.id !== p.id).map((t) => ({ x: t.x, z: t.z, pull: 0.11 }))
  let best = null
  for (const g of goals) {
    const d = distance(g, p)
    if (d < 0.6 || d > 17) continue
    const off = turn(yaw, Math.atan2(g.x - p.x, p.z - g.z))
    if (Math.abs(off) < g.pull && (!best || Math.abs(off) < Math.abs(best))) best = off
  }
  if (best) yaw += best * 0.75
  return { yaw, pitch, power: power(), x: p.x + Math.sin(yaw) * 5, z: p.z - Math.cos(yaw) * 5 }
}
export function suspended() {
  const { room, blocked, connected, mode } = useUI.getState()
  return blocked || room?.paused || (mode === 'online' && (!connected || room?.members.some((m) => !m.online)))
}
export function interact() {
  if (suspended()) return
  // Space only throws. Ball pickup is always automatic.
  if (runtime.state?.ball.owner === runtime.id) startCharge()
}
function startCharge() {
  const s = runtime.state
  if (runtime.charging || s?.ball.owner !== runtime.id || !['serve', 'chase'].includes(s.phase)) return
  runtime.charging = performance.now()
  command({ type: 'charge' })
  sound('stretch')
}
export function release(cancel = false) {
  const s = runtime.state
  if (!runtime.charging || !s) return
  const me = s.players.find((p) => p.id === runtime.id)
  if (cancel || !me) command({ type: 'cancel' })
  else {
    const a = aiming(s, me)
    command({ type: 'throw', yaw: a.yaw, pitch: a.pitch, power: a.power })
    // Keep the shot's arc as a faint guide for the next try, like a slingshot game.
    runtime.ghost = runtime.path?.slice(0, runtime.pathCount * 3)
  }
  runtime.charging = 0
}
let previous = '',
  noticeTimer
export function receive(s) {
  runtime.state = s
  runtime.version++
  const me = s.players.find((p) => p.id === runtime.id)
  if (!me) return
  if (s.ball.owner !== me.id || !['serve', 'chase'].includes(s.phase)) runtime.charging = 0
  if (s.phase !== 'serve') runtime.ghost = null
  const owner = s.players.find((p) => p.id === s.ball.owner)
  const hud = {
    me: me.team,
    attack: s.attack,
    out: me.out,
    carry: me.carry !== null,
    phase: s.phase,
    score: s.score,
    round: s.round,
    rounds: s.rounds,
    near: s.phase === 'chase' && me.team === s.attack &&
      (me.carry !== null ? canStack(me) : !!nearbyStone(me, s.stones)),
    time: s.time,
    turn: s.phase === 'serve' ? s.serveTime : null,
    attempts: s.attempts,
    reason: s.reason,
    winner: s.winner,
    held: owner?.id === me.id,
    owner: owner?.name,
    crouch: !!me.crouch,
    tired: !!me.tired,
    alive: s.players.filter((p) => !p.out && p.team === s.attack).length,
    total: s.players.filter((p) => p.team === s.attack).length,
    stones: s.stones.map((t) => t.state),
  }
  const k = JSON.stringify(hud)
  if (k !== previous) {
    previous = k
    set({ hud })
  }
}
export const bubbles = {
  shout: 'Oye!',
  wave: 'Hello!',
  dance: 'Balle balle!',
  taunt: 'Ha ha ha!',
  clap: 'Shabaash!',
  namaste: 'Namaste',
}
function shake(amount) {
  runtime.shake = { at: performance.now(), amount }
}
export function event(type, id) {
  const s = runtime.state,
    index = s?.players.findIndex((p) => p.id === id) ?? -1,
    p = s?.players[index]
  const me = s?.players.find((v) => v.id === runtime.id)
  const at = p ? { x: p.x, z: p.z } : type === 'smash' || type === 'place' ? { x: 0, z: 0 } : null
  if (['hit', 'place', 'smash'].includes(type)) runtime.burst = { x: at?.x || 0, z: at?.z || 0, y: type === 'place' ? height * 7 : 0, at: performance.now(), type }
  if (type in bubbles) return voice(type, index, at)
  if (type === 'end') {
    const won = me?.team === id
    sound(won ? 'win' : 'lost')
    crowd(1)
    runtime.cheer = performance.now()
  } else sound(type, at, index)
  if (type === 'smash') {
    shake(0.22)
    crowd(0.8)
    runtime.cheer = performance.now()
  }
  if (type === 'hit') {
    shake(id === runtime.id ? 0.42 : 0.12)
    voice('ouch', index, at)
    crowd(0.65)
    runtime.cheer = performance.now()
  }
  if (type === 'place') crowd(0.3)
  if (type === 'land' && id === runtime.id) shake(0.05)
  const message = {
    dodge: 'Dodge!',
    smash: 'Tower down!',
    hit: id === runtime.id ? 'You’re out!' : (p?.name || 'Player') + ' tagged',
    place: 'Stone stacked!',
    miss: 'Missed!',
    start: 'Go!',
  }[type]
  if (message) {
    clearTimeout(noticeTimer)
    set({ notice: message })
    noticeTimer = setTimeout(() => set({ notice: '' }), 950)
  }
}
export function reset() {
  runtime.gait = null
  runtime.state = null
  runtime.view = newView()
  runtime.input = idle()
  runtime.charging = 0
  runtime.ghost = null
  previous = ''
  set({ hud: null, notice: '' })
}

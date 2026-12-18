import {moveVertical,blockSide,canStand,arenas,current} from './arena.js'
export const RULES = {
  width: 10,
  depth: 9,
  speed: 6.3,
  countdown: 3,
  duration: 75,
  attempts: 3,
  rounds: 2,
  intermission: 4,
  pickup: 1.05,
  place: 1.22,
  gravity: 14,
  chargeTime: 1.2,
  recovery: 0.54,
  sprint: 1.34,
  crouch: 0.48,
  arena: 'gully',
  autoPick: true,
  autoStack: true,
  stoneKey: 'KeyE',
}
export const STEP = 1 / 60
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// A real pitthu: seven flat palm-sized stones, about 35 cm tall when stacked.
export const radius = (i) => 0.158 - i * 0.011
export const height = 0.052
export const center = { x: 0, z: 0, y:0 }
// Shared by the interaction prompt and the authoritative simulation.
export function nearbyStone(p, stones) {
  let nearest = null, range = RULES.pickup
  for (const stone of stones) {
    if (stone.state !== 'loose' || Math.abs(p.y - stone.y) >= 0.75) continue
    const d = distance(p, stone)
    if (d < range) {
      nearest = stone
      range = d
    }
  }
  return nearest
}
export const canStack = (p) => p.y <= 0.45 && distance(p, center) <= RULES.place
export const ballRadius=.088
export const gestures=['shout','wave','dance','taunt','clap','namaste']
// Only offer unbound keys. Movement, throwing, host controls and gestures keep their bindings.
export const stoneKeys = [...'BEGHIJKLNOQRTUVXYZ'].map(letter => 'Key' + letter)
  .concat(['Digit0', 'Digit7', 'Digit8', 'Digit9', 'Comma', 'Period', 'Slash', 'Semicolon', 'Quote', 'Minus', 'Equal', 'BracketLeft', 'BracketRight'])

export const matchOptions = {
  duration: [30, 45, 60, 75, 90, 120, 180],
  rounds: [1, 2, 3, 4, 5, 6, 8, 10],
  attempts: [1, 2, 3, 4, 5],
  arena: arenas,
  autoPick: [true, false],
  autoStack: [true, false],
  stoneKey: stoneKeys,
}
export function settings(input={}){
  const result={}
  for(const [key,choices] of Object.entries(matchOptions))result[key]=choices.includes(input?.[key])?input[key]:RULES[key]
  return result
}
// Stamina drains while sprinting. Emptying it leaves the runner winded until
// it recovers to a third, so sprint has to be spent on purpose.
export function move(p, input, dt) {
  if(input.crouch)p.crouch=true
  else if(p.crouch&&canStand(p))p.crouch=false
  moveVertical(p,dt)
  const amount = Math.max(1, Math.hypot(input.x, input.z))
  const moving=Math.hypot(input.x,input.z)>.15
  p.stamina??=1
  let factor=1
  if(p.crouch)factor=RULES.crouch
  else if(input.sprint&&moving&&!p.tired){
    factor=RULES.sprint
    p.stamina=Math.max(0,p.stamina-dt*.36)
    if(!p.stamina)p.tired=true
  }
  if(factor!==RULES.sprint){
    p.stamina=Math.min(1,p.stamina+dt*(moving?.2:.3))
    if(p.stamina>.34)p.tired=false
  }
  const speed = (RULES.speed * factor) / amount
  // Ground traction accelerates runners and brakes a reversal. In flight
  // they keep take-off momentum, with limited steering for landing on props.
  const air = p.vy !== 0
  const sand = current === 'beach' && !p.y
  const reversing = p.vx * input.x + p.vz * input.z < 0
  const response = air ? (moving ? 4.6 : 1.65) : sand ? (moving ? 9 : 21) : reversing ? 10 : 15
  const blend = 1 - Math.exp(-dt * response)
  for (const axis of ['x', 'z']) {
    const v = 'v' + axis
    const max = axis === 'x' ? RULES.width : RULES.depth
    p[v] += (input[axis] * speed - p[v]) * blend
    const old=p[axis]
    p[axis] = clamp(p[axis] + p[v] * dt, -max, max)
    blockSide(p,axis,old)
  }
  const d = distance(p, center)
  if (d < 0.42 && p.y<.5) {
    // Deflect a head-on run around the center instead of pinning the
    // player against the stack when holding a single direction.
    if (Math.abs(p.x * p.vz - p.z * p.vx) < 0.85 && p.x * p.vx + p.z * p.vz < 0) {
      p.x += p.vz * dt * 0.72
      p.z -= p.vx * dt * 0.72
    }
    const len = distance(p, center)
    p.x = len ? (p.x * 0.42) / len : 0
    p.z = len ? (p.z * 0.42) / len : 0.42
  }
}
export const hand=p=>(p.y||0)+(p.crouch?.92:1.45)
export const throwSpeed=power=>7+clamp(power,0,1)*17
// Manual throw. Yaw 0 faces -z, the same convention as the camera. Pitch is
// the launch elevation in radians and power scales the release speed.
export function fling(p,yaw,pitch,power){
  const s=throwSpeed(power),c=Math.cos(pitch),fx=Math.sin(yaw),fz=-Math.cos(yaw)
  return {x:p.x+fx*.22,y:hand(p),z:p.z+fz*.22,vx:fx*c*s,vy:Math.sin(pitch)*s,vz:fz*c*s}
}
// Assisted throw that lands on a target point. Bots use it.
export function launch(p, target, power) {
  const d = Math.max(0.1, distance(p, target))
  const speed = 9 + power * 15
  const time = Math.min(d / speed, 1.25)
  const start=hand(p)
  const goal=target.y===undefined&&Math.hypot(target.x,target.z)<.8?height*3.5:(target.y||0)+.95
  const vy = clamp((0.5 * RULES.gravity * time * time + goal-start) / time, -16, 7)
  return {
    x: p.x,
    y: start,
    z: p.z,
    vx: ((target.x - p.x) / d) * speed,
    vz: ((target.z - p.z) / d) * speed,
    vy,
  }
}
export const idle = () => ({ x: 0, z: 0, sprint: false, crouch: false })

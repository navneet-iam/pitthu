import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { kit, printNumber } from './avatar'
import { runtime as r, bubbles, power } from '../client/runtime'
import { sound } from '../client/audio'
import { move } from '../shared/rules'
import { jump, grounded } from '../shared/arena'
export const colors = ['#ffb516', '#168bff']
// How long each gesture plays, in seconds.
const LENGTH = { shout: 0.9, wave: 1.4, dance: 2.2, taunt: 1.4, clap: 1.3, namaste: 1.4 }

export default function Player({ id, team, index, material }) {
  const self = id === r.id
  const geo = useMemo(() => kit(team, index), [team, index])
  const number = useMemo(() => printNumber(team, index), [team, index])
  useEffect(() => () => number.dispose(), [number])
  const chest = useRef(),
    head = useRef(),
    mouth = useRef(),
    elbows = useRef([]),
    knees = useRef([]),
    feet = useRef([])
  const group = useRef(),
    body = useRef(),
    arms = useRef([]),
    legs = useRef([]),
    name = useRef(),
    bubble = useRef(),
    ballAnchor = useRef(),
    stoneAnchor = useRef()
  const pred = useRef(null),
    stamp = useRef(-1),
    cycle = useRef(0),
    stride = useRef(0),
    jumped = useRef({ seen: 0, at: -1e9 })
  useEffect(() => {
    r.nodes[id] = { group: group.current, ball: ballAnchor.current, stone: stoneAnchor.current }
    return () => {
      if (r.nodes[id]?.group === group.current) delete r.nodes[id]
    }
  }, [id])
  useFrame(({ clock }, dt) => {
    const s = r.state,
      p = s?.players[index]
    if (!p) return
    dt = Math.min(dt, 0.05)
    const g = group.current,
      root = body.current,
      damp = 1 - Math.exp(-dt * 17)
    // A new round, or a new match (ticks restart), snaps the avatar to its spawn.
    const fresh = !pred.current || stamp.current !== s.round || s.tick < (pred.current.seen ?? 0)
    if (pred.current) pred.current.seen = s.tick
    if (fresh) {
      pred.current = { ...p, seen: s.tick }
      stamp.current = s.round
      g.position.set(p.x, p.y, p.z)
      root.rotation.y = Math.atan2(-p.x, -p.z)
    }
    let t = p
    const now = performance.now()
    if (self && !r.local && !p.out && s.phase === 'chase') {
      // Predict our own runner, including a jump, then ease toward the server.
      t = pred.current
      const j = jumped.current
      if (r.jumpAt && r.jumpAt !== j.seen) {
        j.seen = r.jumpAt
        if (jump(t)) j.at = now
      }
      if (now - j.at > 650) {
        t.y = p.y
        t.vy = p.vy
      }
      t.stamina = p.stamina
      t.tired = p.tired
      move(t, r.input, dt)
      for (const key of ['x', 'z', 'vx', 'vz']) t[key] += (p[key] - t[key]) * (1 - Math.exp(-dt * 10))
    } else Object.assign(pred.current, p)
    g.position.y += (t.y - g.position.y) * (self ? Math.min(1, dt * 38) : damp)
    g.position.x += (t.x - g.position.x) * (self ? Math.min(1, dt * 42) : damp)
    g.position.z += (t.z - g.position.z) * (self ? Math.min(1, dt * 42) : damp)
    const age = (s.tick - p.acted) / 60,
      throwing = p.action === 'throw' && age < 0.38
    const speed = Math.min(1, Math.hypot(t.vx, t.vz) / 6)
    const crouch = !p.out && !!t.crouch
    const carrying = p.carry !== null,
      charging = p.charge != null || (self && r.charging)
    const pull = self && r.charging ? power() : charging ? 0.6 : 0
    const target = throwing ? p.aim : charging && self ? r.aim : null
    let dx = target ? target.x - t.x : t.vx,
      dz = target ? target.z - t.z : t.vz
    if (Math.hypot(dx, dz) > 0.2 && !p.out) {
      const a = Math.atan2(dx, dz) - root.rotation.y
      root.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * damp
    }
    const time = clock.elapsedTime
    const airborne = Math.abs(t.vy) > 0.01
    const since = (s.tick - p.emoteTick) / 60
    const gesture = !p.out && !charging && !throwing && p.emote && since < (LENGTH[p.emote] || 1) ? p.emote : null
    const beat = Math.sin(since * 12.6)
    const dancing = gesture === 'dance'
    const held = s.ball.owner === p.id
    const catchPose = p.action === 'catch' && age < 0.28
    const bend = p.action === 'place' && age < 0.44 ? Math.sin((age / 0.44) * Math.PI) : 0
    cycle.current += dt * (7 + speed * 7.6) * (crouch ? 0.7 : 1)
    const phase = cycle.current,
      swing = Math.sin(phase) * speed,
      win = s.winner === team && !p.out
    // Footsteps: a sound for our own runner, dust for everyone.
    const foot = Math.floor(phase / Math.PI)
    if (foot !== stride.current) {
      stride.current = foot
      if (speed > 0.35 && !airborne && !p.out) {
        if (self) sound('step')
        if (speed > 0.6 && r.puffs) r.puffs.push({ x: g.position.x, y: g.position.y, z: g.position.z, at: now })
      }
    }
    const ease = (obj, key, goal, factor = damp) => {
      obj[key] += (goal - obj[key]) * factor
    }
    let rise =
      0.946 +
      (dancing ? 0.13 * Math.abs(beat) : 0) +
      (gesture === 'taunt' ? Math.abs(Math.sin(since * 22)) * 0.03 : 0) +
      Math.sin(time * 3) * 0.006 +
      (win ? Math.abs(Math.sin(time * 8)) * 0.26 : Math.abs(swing) * 0.054) -
      0.1 * bend
    if (crouch) rise -= 0.36
    if (p.out) rise -= 0.79 * Math.min(1, age * 4)
    ease(root.position, 'y', rise, crouch || p.out ? damp : 1)
    ease(root.rotation, 'x', p.out ? -1.48 : 0)
    let lean = 0.035 + speed * 0.22 + bend * 0.82 + (crouch ? 0.42 : 0) - pull * 0.16
    let twist = charging ? -0.4 - 0.55 * pull : throwing ? 0.59 : swing * 0.19
    if (gesture === 'shout') lean += 0.18
    if (gesture === 'taunt') lean -= 0.28
    if (gesture === 'namaste') lean += 0.32 * Math.sin(Math.min(1, since / 0.5) * Math.PI)
    ease(chest.current.rotation, 'x', lean)
    ease(chest.current.rotation, 'y', twist)
    chest.current.rotation.z = dancing ? 0.23 * beat : gesture === 'taunt' ? Math.sin(since * 22) * 0.04 : 0
    head.current.rotation.x =
      -speed * 0.15 + Math.sin(time * 2) * 0.018 + (gesture === 'shout' ? -0.25 : gesture === 'taunt' ? -0.35 : gesture === 'namaste' ? 0.3 : 0)
    head.current.rotation.y = -chest.current.rotation.y * 0.86 + (gesture === 'taunt' ? Math.sin(since * 9) * 0.25 : 0)
    // The mouth opens with any voiced gesture.
    const talk = gesture && gesture !== 'clap' ? Math.abs(Math.sin(since * 14)) : p.out && age < 0.6 ? 1 : 0
    mouth.current.scale.y = 0.25 + talk * (gesture === 'shout' ? 1.6 : 1)
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1,
        step = k * swing
      const lift = (0.5 + 0.5 * Math.cos(phase + Math.PI * i)) * speed
      let knee = airborne
        ? i
          ? 1.25
          : 0.78
        : 0.1 + lift * 1.33 + bend * 0.84 + (dancing ? (i ? Math.max(0, beat) : Math.max(0, -beat)) * 1.1 : 0)
      let thigh = 0.78 * step - 0.48 * knee
      if (crouch && !airborne) {
        knee = 1.85 + lift * 0.5
        thigh = -1.05 + step * 0.5
      }
      ease(legs.current[i].rotation, 'x', thigh, 0.5)
      ease(knees.current[i].rotation, 'x', knee, 0.5)
      feet.current[i].rotation.x = crouch && !airborne ? -0.75 : -0.34 * step - 0.3 * knee
      let shoulder = -step * 0.89 + 0.13,
        elbow = -0.23 - speed * 0.92,
        spread = 0.12
      if (win) {
        shoulder = -2.65
        elbow = -0.34
        spread = 0.55
      } else if (carrying) {
        shoulder = -0.86
        elbow = -1.03
        spread = -0.12
      } else if (throwing && !i) {
        shoulder = -1.56 + age * 3
        elbow = -0.18
        spread = 0.28
      } else if (charging && !i) {
        // Slingshot wind-up: the further the pull, the further back the arm.
        shoulder = -1.32 - pull * 0.5
        elbow = -1.39 - pull * 0.35
        spread = 1.3 + pull * 0.45
      } else if (charging && i) {
        shoulder = -1.18 - pull * 0.25
        elbow = -0.24
        spread = 0.27
      } else if (held && !i) {
        shoulder = 0.1
        elbow = -1.6
        spread = 0.46
      } else if (gesture === 'wave' && i) {
        shoulder = -2.45
        elbow = -0.58
        spread = 0.55 + beat * 0.48
      } else if (gesture === 'shout') {
        shoulder = -1.25
        elbow = -2.15
        spread = -0.32
      } else if (dancing) {
        shoulder = -2.55 + k * beat * 0.5
        elbow = -0.55
        spread = 0.95
      } else if (gesture === 'taunt') {
        shoulder = 0.35
        elbow = -1.75
        spread = 0.75
      } else if (gesture === 'clap') {
        shoulder = -1.3
        elbow = -0.45
        spread = Math.sin(since * 26) > 0 ? 0.42 : -0.1
      } else if (gesture === 'namaste') {
        shoulder = -0.62
        elbow = -2.0
        spread = -0.46
      } else if (airborne) {
        shoulder = -0.48
        elbow = -0.44
        spread = 0.74
      } else if (crouch) {
        shoulder = -0.55
        elbow = -1.05
        spread = 0.2
      } else if (catchPose) {
        shoulder = -1.04
        elbow = -0.45
      }
      const fast = throwing || gesture === 'clap'
      ease(arms.current[i].rotation, 'x', shoulder, fast ? Math.min(1, dt * 30) : damp)
      ease(arms.current[i].rotation, 'z', k * spread, fast ? Math.min(1, dt * 30) : damp)
      ease(elbows.current[i].rotation, 'x', elbow)
    }
    if (name.current) {
      const label = p.out ? 'OUT' : p.name
      if (name.current.textContent !== label) name.current.textContent = label
    }
    const el = bubble.current
    if (el) {
      const text = gesture ? bubbles[gesture] : ''
      if (el.textContent !== text) el.textContent = text
      el.hidden = !text
    }
  }, -1)
  return (
    <group ref={group} name={'p' + id}>
      <group ref={body}>
        <mesh castShadow geometry={geo.pelvis} material={material} />
        <group ref={chest}>
          <mesh castShadow geometry={geo.top} material={material} />
          <mesh position={[0, 0.301, -0.151]} rotation-y={Math.PI}>
            <planeGeometry args={[0.271, 0.331]} />
            <meshBasicMaterial map={number} transparent depthWrite={false} />
          </mesh>
          <group ref={head} position={[0, 0.767, 0.009]}>
            <mesh castShadow geometry={geo.head} material={material} />
            <mesh ref={mouth} position={[0, -0.086, 0.141]} scale={[1, 0.25, 0.6]}>
              <sphereGeometry args={[0.03, 10, 6]} />
              <meshBasicMaterial color="#3d1414" />
            </mesh>
          </group>
          <group ref={stoneAnchor} position={[0, 0.347, 0.5]} />
          {geo.limbs.map(([upper, lower], i) => (
            <group key={i} position={[(i ? 1 : -1) * 0.229, 0.472, 0]} ref={(el) => (arms.current[i] = el)}>
              <mesh castShadow geometry={upper} material={material} />
              <group position={[0, -0.318, 0]} ref={(el) => (elbows.current[i] = el)}>
                <mesh castShadow geometry={lower} material={material} />
                {!i && <group ref={ballAnchor} position={[-0.035, -0.394, 0.083]} />}
              </group>
            </group>
          ))}
        </group>
        {geo.limbs.map(([, , thigh, calf, shoe], i) => (
          <group
            key={i}
            position={[(i ? 1 : -1) * 0.099, 0, 0]}
            rotation-z={(i ? 1 : -1) * 0.062}
            ref={(el) => (legs.current[i] = el)}
          >
            <mesh castShadow geometry={thigh} material={material} />
            <group position={[0, -0.442, 0]} ref={(el) => (knees.current[i] = el)}>
              <mesh castShadow geometry={calf} material={material} />
              <mesh
                castShadow
                ref={(el) => (feet.current[i] = el)}
                position={[0, -0.42, 0]}
                geometry={shoe}
                material={material}
              />
            </group>
          </group>
        ))}
      </group>
      <Html center position={[0, 2.2, 0]} zIndexRange={[3, 1]} style={{ pointerEvents: 'none' }}>
        <div className="tag">
          <div className="bubble" ref={bubble} hidden />
          {!self && <div className="nametag" style={{ borderBottomColor: colors[team] }} ref={name} />}
        </div>
      </Html>
    </group>
  )
}

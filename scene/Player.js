import * as T from 'three'
import { PlayerParts, anatomy } from './anatomy'
import { gait, advance, legPose } from './gait'
import { useMemo, useRef, useEffect } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { kit, printNumber } from './avatar'
import { runtime as r, bubbles, power } from '../client/runtime'
import { footstep } from '../client/audio'
import { move } from '../shared/rules'
import { jump, grounded, current, inside, obstacles } from '../shared/arena'
export const colors = ['#ffb516', '#168bff']
// How long each gesture plays, in seconds.
const LENGTH = { shout: 0.9, wave: 1.4, dance: 2.2, taunt: 1.4, clap: 1.3, namaste: 1.4 }

function floorKind(p) {
  const prop = p.y > 0.05 && obstacles.find((o) => Math.abs(o.top - p.y) < 0.04 && inside(p, o, 0.24))
  if (prop) {
    if (['crate', 'takht', 'desk', 'cart', 'boat', 'lounger', 'bhel'].includes(prop.kind)) return 'wood'
    if (['drum', 'car', 'cooler', 'vending', 'climber', 'bin', 'kulfi'].includes(prop.kind)) return 'metal'
    return 'tile'
  }
  return current === 'office' ? 'tile' : current === 'beach' ? 'sand' : 'dirt'
}
export default function Player({ id, team, index, material, name: playerName }) {
  const self = id === r.id
  const buffer = useLoader(PlayerParts, '/players.bin')
  const parts = useMemo(() => anatomy(buffer), [buffer])
  const geo = useMemo(() => kit(team, index, parts), [team, index, parts])
  const ribbon = useRef(),
    contact = useMemo(() => new T.Vector3(), [])
  const number = useMemo(() => printNumber(team, index, playerName), [team, index, playerName])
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
    motion = useRef(gait()),
    jumped = useRef({ seen: 0, at: -1e9 })
  useEffect(() => {
    const node = group.current
    r.nodes[id] = { group: node, ball: ballAnchor.current, stone: stoneAnchor.current }
    return () => {
      if (r.nodes[id]?.group === node) delete r.nodes[id]
    }
  }, [id])
  useFrame(({ clock }, dt) => {
    const s = r.state,
      p = s?.players[index]
    if (!p) return
    const frame = Math.min(dt, 0.12)
    dt = Math.min(dt, 0.05)
    const g = group.current,
      root = body.current,
      damp = 1 - Math.exp(-dt * 17)
    // A new round, or a new match (ticks restart), snaps the avatar to its spawn.
    const fresh = !pred.current || stamp.current !== s.round || s.tick < (pred.current.seen ?? 0)
    if (pred.current) pred.current.seen = s.tick
    if (fresh) {
      motion.current = gait()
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
    const lastX = g.position.x,
      lastZ = g.position.z
    g.position.y += (t.y - g.position.y) * (self ? Math.min(1, dt * 38) : damp)
    g.position.x += (t.x - g.position.x) * (self ? Math.min(1, dt * 42) : damp)
    g.position.z += (t.z - g.position.z) * (self ? Math.min(1, dt * 42) : damp)
    const age = (s.tick - p.acted) / 60,
      throwing = p.action === 'throw' && age < 0.38
    let turn = 0
    const crouch = !p.out && !!t.crouch
    const carrying = p.carry !== null,
      charging = p.charge != null || (self && r.charging)
    const pull = self && r.charging ? power() : charging ? 0.6 : 0
    const target = throwing ? p.aim : charging && self ? r.aim : null
    let dx = target ? target.x - t.x : t.vx,
      dz = target ? target.z - t.z : t.vz
    if (Math.hypot(dx, dz) > 0.2 && !p.out) {
      const a = Math.atan2(dx, dz) - root.rotation.y
      turn = Math.atan2(Math.sin(a), Math.cos(a))
      root.rotation.y += turn * damp
    }
    const time = clock.elapsedTime
    const airborne = !grounded(t)
    const travel =
      p.out || fresh || s.phase !== 'chase' ? 0 : Math.hypot(g.position.x - lastX, g.position.z - lastZ)
    const stride = advance(motion.current, travel, frame, t.vy, airborne, crouch, turn)
    const speed = stride.weight
    if (self) r.gait = stride
    ribbon.current.rotation.x = -0.7 + speed * 0.55 + 0.08 * Math.sin(time * 9) + stride.impact * 0.42
    ribbon.current.rotation.y = -0.22 + stride.bank * 0.57 + 0.1 * Math.sin(time * 7)
    const since = (s.tick - p.emoteTick) / 60
    const gesture =
      !p.out && !charging && !throwing && p.emote && since < (LENGTH[p.emote] || 1) ? p.emote : null
    const beat = Math.sin(since * 12.6)
    const dancing = gesture === 'dance'
    const held = s.ball.owner === p.id
    const catchPose = p.action === 'catch' && age < 0.28
    const bend = p.action === 'place' && age < 0.44 ? Math.sin((age / 0.44) * Math.PI) : 0
    const swing = Math.cos(2 * Math.PI * (stride.phase + 0.125)) * speed
    const win = s.winner === team && !p.out
    const ease = (obj, key, goal, factor = damp) => {
      obj[key] += (goal - obj[key]) * factor
    }
    let rise =
      0.927 -
      stride.compress -
      stride.impact * 0.145 +
      (dancing ? 0.13 * Math.abs(beat) : 0) +
      (gesture === 'taunt' ? Math.abs(Math.sin(since * 22)) * 0.03 : 0) +
      Math.sin(time * 3) * 0.006 +
      (win ? Math.abs(Math.sin(time * 8)) * 0.26 : 0) -
      0.1 * bend
    if (crouch) rise -= 0.387
    if (p.out) rise -= 0.79 * Math.min(1, age * 4)
    ease(root.position, 'y', rise, crouch || p.out ? damp : 1)
    ease(root.rotation, 'x', p.out ? -1.48 : 0)
    root.rotation.z += (-stride.bank * 0.16 - root.rotation.z) * damp
    let lean =
      0.035 +
      speed * 0.14 +
      stride.sprint * 0.12 +
      stride.drive * 0.14 +
      stride.impact * 0.25 +
      bend * 0.82 +
      (crouch ? 0.42 : 0) -
      pull * 0.16
    let twist = charging ? -0.4 - 0.55 * pull : throwing ? 0.59 : swing * 0.19
    if (gesture === 'shout') lean += 0.18
    if (gesture === 'taunt') lean -= 0.28
    if (gesture === 'namaste') lean += 0.32 * Math.sin(Math.min(1, since / 0.5) * Math.PI)
    ease(chest.current.rotation, 'x', lean)
    ease(chest.current.rotation, 'y', twist)
    chest.current.rotation.z = dancing ? 0.23 * beat : gesture === 'taunt' ? Math.sin(since * 22) * 0.04 : 0
    head.current.rotation.x =
      -speed * 0.15 +
      Math.sin(time * 2) * 0.018 +
      (gesture === 'shout' ? -0.25 : gesture === 'taunt' ? -0.35 : gesture === 'namaste' ? 0.3 : 0)
    head.current.rotation.y =
      stride.bank * 0.3 -
      chest.current.rotation.y * 0.86 +
      (gesture === 'taunt' ? Math.sin(since * 9) * 0.25 : 0)
    // The mouth opens with any voiced gesture.
    const talk = gesture && gesture !== 'clap' ? Math.abs(Math.sin(since * 14)) : p.out && age < 0.6 ? 1 : 0
    mouth.current.scale.y = 0.06 + talk * 0.46
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1,
        step = k * swing
      const pose = legPose(stride, i, root.position.y, crouch)
      let { knee, thigh, ankle } = pose
      if (airborne) {
        knee = (i ? 1.28 : 0.88) + 0.21 * Math.cos(t.vy * 0.45)
        thigh = (i ? -0.98 : -0.14) - 0.025 * t.vy
        ankle = -0.38
      } else if (dancing) {
        const hop = Math.max(0, beat * k)
        knee += hop * 1.25
        thigh -= hop * 1.23
      }
      const blend = 1 - Math.exp(-frame * (airborne ? 23 : 78))
      ease(legs.current[i].rotation, 'x', thigh, blend)
      ease(knees.current[i].rotation, 'x', knee, blend)
      ease(feet.current[i].rotation, 'x', ankle, blend)
      let shoulder = -step * 0.83 + 0.13,
        elbow = -0.23 - speed * 0.98 - step * 0.23,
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
    if (stride.contact >= 0 || stride.landing) {
      const kind = floorKind(t)
      for (let side = 0; side < 2; side++) {
        if (!stride.landing && side !== stride.contact) continue
        feet.current[side].getWorldPosition(contact)
        const loud = (self ? 1 : 0.48) * (crouch ? 0.37 : 1) * Math.min(1.22, 0.39 + stride.velocity * 0.107)
        if (!stride.landing) footstep(kind, contact, loud, side)
        if ((kind === 'dirt' || kind === 'sand') && (speed > 0.48 || stride.landing)) {
          const mark = { x: contact.x, y: t.y, z: contact.z, at: now, yaw: root.rotation.y, side }
          r.puffs?.push(mark)
          r.tracks?.push(mark)
        }
      }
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
            <group ref={ribbon} position={[0.035, 0.05, -0.125]}>
              {[-1, 1].map((k) => (
                <mesh key={k} position={[k * 0.026, -0.033, -0.07]} rotation-y={-k * 0.31}>
                  <boxGeometry args={[0.032, 0.006, 0.168]} />
                  <meshStandardMaterial color={team ? '#32ddfb' : '#de2619'} />
                </mesh>
              ))}
            </group>
            <mesh ref={mouth} position={[0, -0.062, 0.123]} scale={[0.77, 0.16, 0.13]}>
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
                {!i && <group ref={ballAnchor} position={[0.043, -0.356, 0.055]} />}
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

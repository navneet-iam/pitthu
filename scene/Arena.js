import { scenery, shadeMap } from './materials'
import GroundLife from './GroundLife'
import Cover from './Cover'
import Bazaar from './Bazaar'
import Life from './Life'
import Sky from './Sky'
import { follow } from './camera'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as T from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Physics, useRapier } from '@react-three/rapier'
import { street, court, stone } from './environment'
import Player from './Player'
import Feedback from './Feedback'
import { Game } from '../shared/game'
import { integrate, stackHit, bodyHit } from '../shared/physics'
import { STEP, radius, height, ballRadius, fling, clamp } from '../shared/rules'
import { surface, use } from '../shared/arena'
import { theme as themeOf } from './themes'
import { scenes, grounds, Extras } from './places'
import { runtime as r, receive, event, aiming, useUI } from '../client/runtime'
import { bindControls } from '../client/controller'
import { ambient, playMusic, setListener } from '../client/audio'

const names = ['Ravi', 'Pinky', 'Golu', 'Chintu', 'Bunty', 'Munni', 'Sonu', 'Tinku']
function Practice({ name, match, arena }) {
  const { rapier } = useRapier()
  const accumulator = useRef(0)
  useEffect(() => {
    const opts = useUI.getState().practiceSettings,
      size = clamp(opts.team || 1, 1, 4)
    const roster = [{ id: r.id, team: 0, name }]
    for (let i = 1; i < size * 2; i++) roster.push({ id: 'bot' + i, team: i % 2 ? 1 : 0, name: names[i - 1], bot: true })
    const g = new Game(rapier, roster, event, opts)
    r.local = g
    receive(g.snapshot())
    return () => {
      r.local = null
      g.dispose()
    }
  }, [name, rapier, match, arena])
  useFrame((_, dt) => {
    if (!r.local || useUI.getState().blocked || r.local.phase === 'result') return
    accumulator.current += Math.min(0.12, dt)
    while (accumulator.current >= STEP) {
      r.local.step()
      accumulator.current -= STEP
    }
    receive(r.local.snapshot())
  }, -2)
  return null
}
// Simulate the same flight the authority will run, step for step, until the
// ball first strikes something. Returns how it ends.
const MAX = 170
function predict(start, s, out) {
  const b = { ...start }
  let end = 'ground',
    n = 0
  for (let i = 0; i < MAX; i++) {
    const impact = integrate(b)
    out[n * 3] = b.x
    out[n * 3 + 1] = b.y
    out[n * 3 + 2] = b.z
    n++
    if (stackHit(b, s.stones)) {
      end = 'stack'
      break
    }
    if (s.phase === 'chase' && s.players.some((t) => t.team === s.attack && !t.out && bodyHit(t, b))) {
      end = 'player'
      break
    }
    if (impact) break
  }
  return [n, end]
}
const DOTS = 44
function World({ arena }) {
  const env = useMemo(() => (scenes[arena] || street)(), [arena]),
    map = useMemo(() => (grounds[arena] || court)(), [arena]),
    theme = themeOf(arena)
  const pebbles = useMemo(() => Array.from({ length: 7 }, (_, i) => stone(i)), [])
  const kitMat=useMemo(()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:0}),[])
  const mat = useMemo(() => scenery(env), [env])
  const softShadow = useMemo(shadeMap, [])
  const { gl, camera, setDpr } = useThree()
  const [roster, setRoster] = useState([])
  const stones = useRef([]),
    rings = useRef([]),
    ball = useRef(),
    dots = useRef(),
    ghost = useRef(),
    marker = useRef(),
    trail = useRef(),
    shadows = useRef()
  const temp = useMemo(() => new T.Object3D(), [])
  const history = useMemo(() => ({ list: Array.from({ length: 14 }, () => new T.Vector3()), head: 0, last: 0 }), [])
  const perf = useRef({ elapsed: 0, frames: 0, quality: Math.min(devicePixelRatio, 1.5) })
  useEffect(() => {
    ambient(true, arena)
    r.path = new Float32Array(MAX * 3)
    const unbind = bindControls(gl.domElement)
    return () => {
      unbind()
      ambient(false)
      map.dispose()
      mat.map.dispose()
      mat.dispose()
      softShadow.dispose()
      kitMat.dispose()
      env.dispose()
      pebbles.forEach((p) => p.dispose())
    }
  }, [gl, map, mat, kitMat, softShadow, env, pebbles, arena])
  function arc(mesh, data, count, size, every) {
    let k = 0
    for (let i = every - 1; i < count && k < DOTS; i += every, k++) {
      temp.position.set(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])
      temp.scale.setScalar(size * (k % 2 ? 0.72 : 1) * (1 - (0.35 * k) / DOTS))
      temp.updateMatrix()
      mesh.setMatrixAt(k, temp.matrix)
    }
    mesh.count = k
    mesh.instanceMatrix.needsUpdate = true
  }
  useFrame(({ clock }, dt) => {
    const s = r.state
    if (!s) return
    if (!roster.length) {
      setRoster(s.players)
      return
    }
    const me = s.players.find((p) => p.id === r.id)
    if (!me) return
    const get = (id) => r.nodes[id]?.group?.position
    const own = get(r.id) || me
    follow(camera, r, s, me, own, dt, useUI.getState().motion)
    setListener(own.x, own.z, r.view.yaw)
    const b = s.ball,
      holder = b.owner && r.nodes[b.owner]?.ball,
      t = clock.elapsedTime
    const blend = 1 - Math.exp(-dt * 32)
    const track = (obj, x, y, z, instant = false) => {
      const v = obj.position,
        a = instant || Math.abs(v.x - x) + Math.abs(v.z - z) > 4 ? 1 : blend
      v.x += (x - v.x) * a
      v.y += (y - v.y) * a
      v.z += (z - v.z) * a
    }
    if (holder) holder.getWorldPosition(ball.current.position)
    else track(ball.current, b.x, b.y, b.z, !!r.local && b.age > 0.075)
    if (!holder) ball.current.rotation.x += dt * Math.hypot(b.vx || 0, b.vz || 0) * 4
    // Fading trail behind a ball in flight.
    const flying = !b.owner && b.live
    if (flying && t - history.last > 0.016) {
      history.last = t
      history.head = (history.head + 1) % history.list.length
      history.list[history.head].copy(ball.current.position)
    }
    trail.current.visible = flying
    if (flying) {
      const L = history.list.length
      for (let i = 0; i < L; i++) {
        temp.position.copy(history.list[(history.head - i + L) % L])
        temp.scale.setScalar(ballRadius * (1 - i / L) * 0.9)
        temp.updateMatrix()
        trail.current.setMatrixAt(i, temp.matrix)
      }
      trail.current.instanceMatrix.needsUpdate = true
    } else history.list.forEach((v) => v.copy(ball.current.position))
    let n = 0
    temp.rotation.set(-Math.PI / 2, 0, 0)
    function shade(v, size, y = 0) {
      temp.position.set(v.x, y + 0.018, v.z)
      temp.scale.set(size, size * 0.77, 1)
      temp.updateMatrix()
      shadows.current.setMatrixAt(n++, temp.matrix)
    }
    shade(ball.current.position, 0.2)
    for (const p of s.players) {
      const v = get(p.id)
      if (v) shade(v, p.crouch ? 0.63 : 0.57, surface(p, 0.24))
    }
    s.stones.forEach((a, i) => {
      const m = stones.current[i],
        ring = rings.current[i],
        loose = a.state === 'loose'
      if (a.state === 'held') {
        const id = s.players.find((p) => p.carry === i)?.id,
          anchor = id && r.nodes[id]?.stone
        if (anchor) anchor.getWorldPosition(m.position)
      } else track(m, a.x, a.y, a.z, a.state === 'stack' || !!r.local)
      if (a.q) m.quaternion.fromArray(a.q)
      else m.rotation.set(0, i * 1.31, 0)
      ring.visible = loose
      if (loose) {
        ring.position.set(a.x, a.y - height / 2 + 0.006, a.z)
        ring.scale.setScalar(1 + 0.08 * Math.sin(5 * t + i))
      }
      if (a.state !== 'stack' || i === s.stones.findIndex((v) => v.state === 'stack')) shade(m.position, radius(i) * 1.15)
    })
    temp.rotation.set(0, 0, 0)
    shadows.current.count = n
    shadows.current.instanceMatrix.needsUpdate = true
    // Slingshot preview: the arc grows with the wind-up. The last shot stays
    // as a faint guide until the next throw.
    const mine = b.owner === me.id && ['serve', 'chase'].includes(s.phase)
    const aim = mine ? aiming(s, me) : null
    r.aim = aim
    dots.current.visible = marker.current.visible = mine && !!r.charging
    r.projectedHit = false
    if (dots.current.visible) {
      const from = { x: own.x, y: me.y, z: own.z, crouch: me.crouch }
      const [count, end] = predict(fling(from, aim.yaw, aim.pitch, aim.power), s, r.path)
      r.projectedHit = end !== 'ground'
      r.pathCount = count
      arc(dots.current, r.path, count, 0.055, Math.max(2, Math.ceil(count / DOTS)))
      const i = (count - 1) * 3
      marker.current.position.set(r.path[i], Math.max(0.03, r.path[i + 1] - ballRadius + 0.02), r.path[i + 2])
      marker.current.scale.setScalar(0.85 + 0.12 * Math.sin(t * 10))
      marker.current.material.color.set(end === 'player' ? '#ff3b2f' : end === 'stack' ? '#ffd23a' : '#ffffff')
    }
    ghost.current.visible = mine && !r.charging && !!r.ghost
    if (ghost.current.visible) {
      const count = r.ghost.length / 3
      arc(ghost.current, r.ghost, count, 0.04, Math.max(2, Math.ceil(count / DOTS)))
    }
    const f = perf.current
    f.elapsed += dt
    f.frames++
    if (f.elapsed > 2) {
      const fps = f.frames / f.elapsed
      f.frames = f.elapsed = 0
      const next = clamp(f.quality + (fps < 43 ? -0.25 : fps > 57 ? 0.125 : 0), 0.75, Math.min(devicePixelRatio, 1.5))
      if (next !== f.quality) {
        setDpr(next)
        f.quality = next
      }
    }
  })
  return (
    <>
      <color attach="background" args={[theme.background]} />
      <Sky theme={theme} />
      <Cover arena={arena} />
      {arena === 'gully' ? <Bazaar /> : <Extras arena={arena} theme={theme} />}
      <Life arena={arena} theme={theme} />
      <GroundLife arena={arena} />
      <fog attach="fog" args={theme.fog} />
      <hemisphereLight args={theme.hemi} />
      <directionalLight
        position={theme.sun.position}
        intensity={theme.sun.intensity}
        color={theme.sun.color}
        castShadow
        shadow-mapSize={innerWidth > 800 ? [2048, 2048] : [1024, 1024]}
        shadow-radius={3}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-far={45}
        shadow-bias={-0.0005}
        shadow-normalBias={0.035}
      />
      <mesh geometry={env} material={mat} castShadow receiveShadow />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[22.76, 22.76]} />
        <meshLambertMaterial map={map} />
      </mesh>
      {roster.map((p, i) => (
        <Player key={p.id} {...p} index={i} material={kitMat} />
      ))}
      {pebbles.map((geo, i) => (
        <group key={i}>
          <mesh ref={(el) => (stones.current[i] = el)} geometry={geo} castShadow receiveShadow>
            <meshStandardMaterial flatShading vertexColors roughness={0.92} />
          </mesh>
          <mesh ref={(el) => (rings.current[i] = el)} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.27, 0.31, 28]} />
            <meshBasicMaterial color="#fff35c" transparent opacity={0.85} depthWrite={false} />
          </mesh>
        </group>
      ))}
      <mesh ref={ball} castShadow>
        <sphereGeometry args={[ballRadius, 20, 16]} />
        <meshStandardMaterial color="#e3191b" emissive="#5a0303" roughness={0.55} />
        <mesh rotation-x={0.8}>
          <torusGeometry args={[ballRadius, 0.006, 6, 28]} />
          <meshBasicMaterial color="#ffe394" />
        </mesh>
      </mesh>
      <instancedMesh ref={trail} args={[null, null, 14]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#ffb2a0" transparent opacity={0.3} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={shadows} args={[null, null, 18]} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial map={softShadow} transparent opacity={0.38} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={dots} args={[null, null, DOTS]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={ghost} args={[null, null, DOTS]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 4]} />
        <meshBasicMaterial color="#fff2c4" transparent opacity={0.42} depthWrite={false} />
      </instancedMesh>
      <mesh ref={marker} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.16, 0.24, 28]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthWrite={false} side={T.DoubleSide} />
      </mesh>
    </>
  )
}
export default function Arena({ practice, name, match }) {
  const arena = useUI((s) => (practice ? s.practiceSettings.arena : s.room?.options.arena)) || 'gully'
  // Prediction and the local practice game read the active collision layout.
  use(arena)
  const [active, setActive] = useState(true)
  const [rest, setRest] = useState(false)
  const paused = useUI((s) =>
    practice ? s.blocked : s.room?.paused || !s.connected || s.room?.members.some((m) => !m.online),
  )
  const music = useUI((s) => s.music)
  const finished = useUI((s) => s.hud?.phase === 'result')
  useEffect(() => {
    if (active && !paused && !finished && music) return playMusic()
  }, [music, active, paused, finished])
  useEffect(() => {
    if (!finished) {
      setRest(false)
      return
    }
    const timer = setTimeout(() => setRest(true), 1600)
    return () => clearTimeout(timer)
  }, [finished])
  useEffect(() => {
    const change = () => setActive(!document.hidden)
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [])
  return (
    <Canvas
      camera={{ fov: 60, near: 0.045, far: 120, position: [0, 2.5, 9.6] }}
      shadows={{ type: T.PCFShadowMap }}
      dpr={[1, 1.5]}
      frameloop={active && !rest && !paused ? 'always' : 'never'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <World key={arena} arena={arena} />
      <Feedback />
      {practice && (
        <Physics paused>
          <Practice name={name} match={match} arena={arena} />
        </Physics>
      )}
    </Canvas>
  )
}

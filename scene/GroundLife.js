import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { runtime as r } from '../client/runtime'

const MAX_MARKS = 60
const LEAVES = 40
// Loose leaves on the court flutter in the breeze and get kicked up by
// nearby runners and low passes. These visual particles never block a throw.
function flutter(leaf, body) {
  if (!body || !Number.isFinite(body.vx) || !Number.isFinite(body.vz) || body.y > 0.45 || leaf.y > 0.14)
    return
  const x = leaf.x - body.x,
    z = leaf.z - body.z
  const speed = Math.hypot(body.vx, body.vz)
  const force = Math.max(0, 1 - (x * x + z * z) / 0.72) * Math.min(1, speed / 6)
  if (force < 0.09 || leaf.vy > 0.05) return
  leaf.vx = (x * 3 + body.vx * 0.18) * force
  leaf.vz = (z * 3 + body.vz * 0.18) * force
  leaf.vy = 1 + force * 2.4
}
export default function GroundLife({ arena }) {
  const marks = useRef(),
    leaves = useRef()
  const temp = useMemo(() => new T.Object3D(), [])
  const particles = useMemo(
    () =>
      Array.from({ length: LEAVES }, (_, i) => ({
        x: Math.cos(i * 4.83) * (3 + (i % 8)),
        z: Math.sin(i * 4.83) * (4 + (i % 7)),
        vx: 0,
        vz: 0,
        y: 0,
        vy: 0,
        yaw: i * 2.4,
      })),
    [],
  )
  useEffect(() => {
    r.tracks = []
    return () => {
      r.tracks = null
    }
  }, [])
  useFrame(({ clock }, elapsed) => {
    if (!r.state || !r.tracks) return
    const now = performance.now(),
      list = r.tracks
    const life = arena === 'beach' ? 9000 : 4500
    while (list.length > MAX_MARKS || (list.length && now - list[0].at > life)) list.shift()
    let j = 0
    for (const p of list) {
      const width = 1 - ((now - p.at) / life) ** 3
      temp.rotation.set(0, p.yaw + (p.side ? 0.08 : -0.08), 0)
      for (const heel of [false, true]) {
        const d = heel ? -0.032 : 0.127
        temp.position.set(p.x + Math.sin(p.yaw) * d, 0.008, p.z + Math.cos(p.yaw) * d)
        temp.scale.set((heel ? 0.053 : 0.073) * width, 0.002, (heel ? 0.051 : 0.098) * width)
        temp.updateMatrix()
        marks.current.setMatrixAt(j++, temp.matrix)
      }
    }
    marks.current.count = j
    marks.current.instanceMatrix.needsUpdate = true
    const dt = Math.min(0.05, elapsed)
    particles.forEach((p, i) => {
      for (const player of r.state.players) if (!player.out) flutter(p, player)
      const b = r.state.ball
      if (!b.owner) flutter(p, b)
      p.vy -= dt * 9.81
      p.y = Math.max(0, p.y + dt * p.vy)
      if (!p.y) p.vy = 0
      const breeze = Math.sin(clock.elapsedTime * 1.4 + p.z)
      const drag = Math.exp(-dt * (p.y ? 1.4 : 8))
      p.vx = (p.vx + dt * breeze * (p.y ? 2.8 : 0.16)) * drag
      p.vz *= drag
      p.x += p.vx * dt
      p.z += p.vz * dt
      p.yaw += (p.y ? 6 : breeze * 0.11) * dt
      temp.rotation.set(p.y * 4, p.yaw, p.y * 6)
      temp.position.set(p.x, 0.014 + p.y, p.z)
      temp.scale.set(0.073, 0.006, 0.026)
      temp.updateMatrix()
      leaves.current.setMatrixAt(i, temp.matrix)
    })
    leaves.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={marks} args={[null, null, MAX_MARKS * 2]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 4]} />
        <meshBasicMaterial
          color="#703709"
          transparent
          opacity={arena === 'beach' ? 0.32 : 0.17}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh ref={leaves} args={[null, null, LEAVES]} frustumCulled={false} receiveShadow>
        <octahedronGeometry />
        <meshLambertMaterial color={arena === 'beach' ? '#93733a' : '#ab7826'} />
      </instancedMesh>
    </>
  )
}

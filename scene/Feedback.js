import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { runtime as r } from '../client/runtime'
import { center, distance, clamp } from '../shared/rules'

// Render only one directional cue, and only if the current target is off-screen.
function guide(project, camera, s) {
  const el = r.guide
  if (!el) return
  const p = s.players.find((v) => v.id === r.id)
  let goal, label
  if (s.phase === 'chase' && p && !p.out) {
    if (p.team === s.attack) {
      if (p.carry !== null) {
        goal = center
        label = 'Tower'
      } else {
        label = 'Stone'
        for (const a of s.stones)
          if (a.state === 'loose' && (!goal || distance(p, a) < distance(p, goal))) goal = a
      }
    } else if (s.ball.owner === p.id) {
      label = 'Tag'
      for (const a of s.players)
        if (!a.out && a.team === s.attack && (!goal || distance(p, a) < distance(p, goal))) goal = a
    } else {
      goal = s.ball
      label = 'Ball'
    }
  }
  if (goal) {
    project.set(goal.x, goal.y || 0.6, goal.z).applyMatrix4(camera.matrixWorldInverse)
    const behind = project.z >= -0.05
    if (behind) {
      project.x = clamp(project.x * 0.25, -1.2, 1.2)
      project.y = -1
    } else project.applyMatrix4(camera.projectionMatrix)
    if (Math.abs(project.x) > 0.94 || Math.abs(project.y) > 0.92) {
      el.hidden = false
      el.style.left = clamp(50 + project.x * 50, 11, 89) + '%'
      el.style.top = clamp(50 - project.y * 50, 25, 74) + '%'
      const text =
        (project.x < -0.94 ? '◀ ' : '') +
        label +
        (project.x > 0.94 ? ' ▶' : project.y < -0.92 ? ' ▼' : '')
      if (el.textContent !== text) el.textContent = text
      return
    }
  }
  el.hidden = true
}

const PUFFS = 28
export default function Feedback() {
  const dust = useRef(),
    ring = useRef(),
    puffs = useRef(),
    project = useMemo(() => new T.Vector3(), [])
  const temp = useMemo(() => new T.Object3D(), [])
  const count = innerWidth > 800 ? 22 : 9
  useEffect(() => {
    r.puffs = []
    return () => (r.puffs = null)
  }, [])
  useFrame(({ camera, clock }) => {
    const s = r.state
    if (!s) return
    guide(project, camera, s)
    // Little clouds of dust kicked up by running feet.
    const now = performance.now(),
      list = r.puffs
    while (list.length && (now - list[0].at > 700 || list.length > PUFFS)) list.shift()
    for (let i = 0; i < PUFFS; i++) {
      const p = list[i]
      if (p) {
        const f = (now - p.at) / 700
        temp.position.set(p.x + Math.sin(p.at) * 0.15, p.y + 0.06 + f * 0.25, p.z + Math.cos(p.at) * 0.15)
        temp.scale.setScalar(0.06 + f * 0.2 * (1 - f))
      } else temp.scale.setScalar(0)
      temp.updateMatrix()
      puffs.current.setMatrixAt(i, temp.matrix)
    }
    puffs.current.instanceMatrix.needsUpdate = true
    const b = s.ball
    ring.current.visible = s.phase === 'chase' && !b.owner && !b.live
    if (ring.current.visible) {
      ring.current.position.set(b.x, Math.max(0.045, b.y - 0.07), b.z)
      ring.current.scale.setScalar(0.51 + 0.065 * Math.sin(clock.elapsedTime * 8))
    }
    const burst = r.burst
    const t = burst ? (performance.now() - burst.at) / 660 : 2
    dust.current.visible = t < 1
    if (t >= 1) return
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        rad = (0.43 + 1.5 * t) * (1 + (i % 4) * 0.16)
      temp.position.set(
        burst.x + Math.sin(a) * rad,
        (burst.y || 0) + 0.12 + t * (1 - t) * (2 + (i % 7)),
        burst.z + Math.cos(a) * rad,
      )
      temp.scale.setScalar((1 - t) * (0.09 + 0.026 * (i % 4)))
      temp.updateMatrix()
      dust.current.setMatrixAt(i, temp.matrix)
    }
    dust.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <mesh ref={ring} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.83, 1, 24]} />
        <meshBasicMaterial color="#ff3217" />
      </mesh>
      <instancedMesh ref={puffs} frustumCulled={false} args={[null, null, PUFFS]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial color="#e9c193" transparent opacity={0.45} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={dust} frustumCulled={false} args={[null, null, count]}>
        <dodecahedronGeometry args={[1]} />
        <meshBasicMaterial color="#fff0b8" transparent opacity={0.77} depthWrite={false} />
      </instancedMesh>
    </>
  )
}

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { builder, trees } from './environment'
import { runtime as r } from '../client/runtime'

const shirts = ['#e8442e', '#2a7fd4', '#f2b51d', '#3c9a55', '#d9579a', '#f4f0e2', '#7a4bb3', '#ef7f22', '#1f9c9b']
const skins = ['#b96a42', '#8f5233', '#d39462', '#a35c38', '#c47a4c']
const pants = ['#25324a', '#3b3b3b', '#5a4632', '#20406e']
// Spectators sit on the side walls, on the end walls and stand on balconies,
// a school verandah, an office terrace or the sand, depending on the arena.
function audience(arena) {
  const list = []
  const facing = (k) => (k > 0 ? Math.PI : 0)
  for (const k of [-1, 1]) {
    if (arena === 'beach') {
      for (const z of [-6.2, -1.4, 3.6, 7.6]) list.push({ x: k * 11.7, y: 0, z: z + k * 0.6, yaw: -k * Math.PI / 2 })
    } else for (const z of [-6.6, -3.1, 0.5, 3.9, 7.2]) list.push({ x: k * 10.98, y: 0.9, z: z + Math.sin(z * 7) * 0.4, yaw: -k * Math.PI / 2, sit: true })
    if (arena !== 'beach' || k > 0) for (const x of k > 0 ? [-8.6, -1.6, 8.8] : [8.6, 0.9, -3.2]) list.push({ x, y: 1.18, z: k * 10.25, yaw: facing(k), sit: true })
  }
  if (arena === 'gully')
    for (const k of [-1, 1]) {
      const heights = [7, 9, 5.6, 7, 4.8, 8.6, 6]
      heights.forEach((h, i) => {
        if (h < 5.2) return
        for (const dx of [-1.25, 0.95]) list.push({ x: (i - 3) * 4.9 + dx, y: 3.29, z: k * 13.9, yaw: facing(k) })
      })
    }
  // Children lean on the verandah parapet upstairs and gather below.
  if (arena === 'school') {
    for (const x of [-15.5, -12, -8.5, -5.2, 5.4, 8.8, 12.2, 15.6]) list.push({ x, y: 4.1, z: -14, yaw: 0 })
    for (const x of [-10.2, 7.6]) list.push({ x, y: 0.6, z: -14.4, yaw: 0 })
  }
  if (arena === 'office') for (const x of [-11, -7.4, -3.6, 2.2, 6, 10.2]) list.push({ x, y: 4.64, z: -14.3, yaw: 0 })
  if (arena === 'beach') {
    for (const x of [-7.2, -2.4, 4.8, 8.4]) list.push({ x, y: 0, z: -10.9, yaw: 0 })
    for (const x of [-4.2, 2.6, 6.2]) list.push({ x, y: 1.06, z: 11.5, yaw: Math.PI })
  }
  return list.map((p, i) => ({
    ...p,
    shirt: shirts[i % shirts.length],
    skin: skins[(i * 3) % skins.length],
    pants: pants[i % pants.length],
    seed: i * 1.731,
    scale: p.sit && Math.abs(p.z) > 10 ? 0.82 : 0.95 + ((i * 7) % 5) * 0.03,
  }))
}
function geometry() {
  const oval = (x,y,z,w,h,d) => new T.SphereGeometry(1,8,6).scale(w,h,d).translate(x,y,z)
  const torso = mergeGeometries([
    new T.CylinderGeometry(.194,.153,.49,10).scale(1,1,.72).translate(0,.23,0),
    oval(0,.47,0,.222,.104,.135),
    ...[-1,1].map(k=>oval(k*.197,.466,0,.072,.1,.089))
  ])
  const head = mergeGeometries([oval(0,0,0,.101,.137,.114),oval(0,-.015,.11,.019,.031,.024),
    new T.CylinderGeometry(.055,.068,.117,8).translate(0,-.115,0)])
  const hair = mergeGeometries([
    oval(0,.084,-.009,.112,.083,.127),oval(0,.036,-.064,.107,.104,.068),
    ...[-1,1].flatMap(k=>[oval(k*.039,.006,.105,.013,.008,.008),oval(k*.04,.025,.1,.028,.005,.009)])
  ])
  const arm = mergeGeometries([
    new T.CylinderGeometry(.051,.033,.514,8).translate(0,-.277,0),
    oval(0,-.535,0,.039,.073,.05)])
  const sit = mergeGeometries([-1,1].flatMap(k=>[
    oval(k*.093,0,.18,.09,.089,.284),
    new T.CylinderGeometry(.072,.045,.43,8).translate(k*.093,-.205,.38),
    oval(k*.093,-.425,.414,.065,.055,.119)
  ]))
  const stand = mergeGeometries([-1,1].flatMap(k=>[
    new T.CylinderGeometry(.086,.051,.825,8).translate(k*.09,.45,0),
    oval(k*.09,.057,.042,.073,.055,.128)
  ]))
  return { torso, head, hair, arm, sit, stand }
}
function Crowd({ arena }) {
  const people = useMemo(() => audience(arena), [arena])
  const geo = useMemo(geometry, [])
  const refs = useRef({})
  const temp = useMemo(() => new T.Object3D(), [])
  const sitting = people.filter((p) => p.sit).length
  useEffect(() => {
    const color = new T.Color()
    const paint = (mesh, pick) => {
      people.forEach((p, i) => mesh.setColorAt(i, color.set(pick(p))))
      mesh.instanceColor.needsUpdate = true
    }
    const m = refs.current
    paint(m.torso, (p) => p.shirt)
    paint(m.head, (p) => p.skin)
    paint(m.hair, () => '#1f1719')
    people.forEach((p, i) => {
      m.arm.setColorAt(i * 2, color.set(p.skin))
      m.arm.setColorAt(i * 2 + 1, color.set(p.skin))
    })
    m.arm.instanceColor.needsUpdate = true
    let a = 0,
      b = 0
    people.forEach((p) => {
      const mesh = p.sit ? m.sit : m.stand
      mesh.setColorAt(p.sit ? a++ : b++, color.set(p.pants))
    })
    m.sit.instanceColor.needsUpdate = m.stand.instanceColor.needsUpdate = true
    return () => Object.values(geo).forEach((g) => g.dispose())
  }, [people, geo])
  useFrame(({ clock }) => {
    const m = refs.current,
      t = clock.elapsedTime
    const cheer = r.cheer ? Math.max(0, 1 - (performance.now() - r.cheer) / 2400) : 0
    let a = 0,
      b = 0
    people.forEach((p, i) => {
      const own = Math.max(0, Math.sin(t * 0.37 + p.seed * 3) - 0.93) * 12
      const excite = Math.min(1, cheer * (0.75 + 0.25 * Math.sin(p.seed)) + own)
      const hop = excite * Math.abs(Math.sin(t * 9 + p.seed)) * (p.sit ? 0.1 : 0.22)
      const bob = Math.sin(t * 1.6 + p.seed) * 0.012
      const hip = (p.sit ? 0 : 0.86) * p.scale
      temp.rotation.set(0, p.yaw + Math.sin(t * 0.5 + p.seed) * 0.25, 0)
      temp.scale.setScalar(p.scale)
      temp.position.set(p.x, p.y + hop, p.z)
      temp.updateMatrix()
      ;(p.sit ? m.sit : m.stand).setMatrixAt(p.sit ? a++ : b++, temp.matrix)
      temp.position.y = p.y + hip + hop + bob
      temp.rotation.x = excite * -0.12
      temp.updateMatrix()
      m.torso.setMatrixAt(i, temp.matrix)
      const yaw = temp.rotation.y,
        top = p.y + hip + hop + bob + 0.56 * p.scale
      temp.position.y = top + 0.15 * p.scale
      const ball = r.state?.ball
      const bearing = ball ? Math.atan2(ball.x-p.x,ball.z-p.z)-yaw : 0
      const focus = T.MathUtils.clamp(Math.atan2(Math.sin(bearing),Math.cos(bearing)),-.72,.72)
      const tilt = ball ? Math.atan2(temp.position.y-ball.y,Math.hypot(ball.x-p.x,ball.z-p.z)) : 0
      temp.rotation.set(Math.min(.42,tilt)*.7 + Math.sin(t*.8+p.seed)*.065, yaw+focus*.8, 0)
      temp.updateMatrix()
      m.head.setMatrixAt(i, temp.matrix)
      m.hair.setMatrixAt(i, temp.matrix)
      for (const k of [-1, 1]) {
        const lift = excite * (2.5 + Math.sin(t * 10 + p.seed + k) * 0.35) + 0.12
        temp.rotation.set(0, yaw, 0)
        temp.position.set(p.x + Math.cos(yaw) * k * 0.21 * p.scale, top - 0.06, p.z - Math.sin(yaw) * k * 0.21 * p.scale)
        temp.rotateZ(k * lift)
        temp.updateMatrix()
        m.arm.setMatrixAt(i * 2 + (k > 0), temp.matrix)
      }
    })
    for (const mesh of Object.values(m)) mesh.instanceMatrix.needsUpdate = true
  })
  const mat = (
    <meshLambertMaterial />
  )
  const set = (key) => (el) => (refs.current[key] = el)
  return (
    <group>
      <instancedMesh ref={set('torso')} args={[geo.torso, null, people.length]} castShadow frustumCulled={false}>{mat}</instancedMesh>
      <instancedMesh ref={set('head')} args={[geo.head, null, people.length]} castShadow frustumCulled={false}>{mat}</instancedMesh>
      <instancedMesh ref={set('hair')} args={[geo.hair, null, people.length]} frustumCulled={false}>{mat}</instancedMesh>
      <instancedMesh ref={set('arm')} args={[geo.arm, null, people.length * 2]} frustumCulled={false}>{mat}</instancedMesh>
      <instancedMesh ref={set('sit')} args={[geo.sit, null, sitting]} frustumCulled={false}>{mat}</instancedMesh>
      <instancedMesh ref={set('stand')} args={[geo.stand, null, people.length - sitting]} frustumCulled={false}>{mat}</instancedMesh>
    </group>
  )
}

// Patang kites tugging on their strings above the rooftops.
const kiteColors = [
  ['#ff3d6e', '#ffd23a'],
  ['#28b6f6', '#ffffff'],
  ['#ffb300', '#e53935'],
  ['#7cb342', '#fff176'],
  ['#ab47bc', '#ffcc80'],
  ['#ff7043', '#26a69a'],
]
function kiteGeometry([a, b]) {
  const g = new T.BufferGeometry()
  const p = [0, 0.55, 0, -0.45, 0, 0, 0, -0.5, 0, 0, 0.55, 0, 0, -0.5, 0, 0.45, 0, 0, -0.14, -0.5, 0, 0.14, -0.5, 0, 0, -0.78, 0]
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const ca = new T.Color(a),
    cb = new T.Color(b),
    c = []
  for (let i = 0; i < 9; i++) (i < 3 ? ca : i < 6 ? cb : ca).toArray(c, i * 3)
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  return g
}
function Kites() {
  const kites = useMemo(
    () =>
      kiteColors.map((c, i) => {
        const a = (i / kiteColors.length) * Math.PI * 2 + 0.4
        return {
          geo: kiteGeometry(c),
          x: Math.cos(a) * (24 + (i % 3) * 5),
          z: Math.sin(a) * (22 + (i % 2) * 6),
          y: 15 + (i % 3) * 4,
          anchor: new T.Vector3(Math.cos(a) * 16, 7.5 + (i % 2) * 1.5, Math.sin(a) * 15),
          seed: i * 2.1,
          line: new T.BufferGeometry().setFromPoints(Array.from({ length: 10 }, () => new T.Vector3())),
        }
      }),
    [],
  )
  const refs = useRef([])
  const point = useMemo(() => new T.Vector3(), [])
  useEffect(() => () => kites.forEach((k) => (k.geo.dispose(), k.line.dispose())), [kites])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    kites.forEach((k, i) => {
      const m = refs.current[i]
      if (!m) return
      m.position.set(k.x + Math.sin(t * 0.4 + k.seed) * 1.6, k.y + Math.sin(t * 0.9 + k.seed) * 0.8, k.z + Math.cos(t * 0.33 + k.seed) * 1.2)
      m.lookAt(0, k.y - 4, 0)
      m.rotateZ(Math.sin(t * 1.7 + k.seed) * 0.35)
      const pos = k.line.attributes.position
      for (let j = 0; j < 10; j++) {
        const f = j / 9
        point.lerpVectors(k.anchor, m.position, f)
        point.y -= Math.sin(f * Math.PI) * 1.6
        pos.setXYZ(j, point.x, point.y, point.z)
      }
      pos.needsUpdate = true
    })
  })
  return kites.map((k, i) => (
    <group key={i}>
      <mesh ref={(el) => (refs.current[i] = el)} geometry={k.geo} scale={1.25}>
        <meshBasicMaterial vertexColors side={T.DoubleSide} fog={false} />
      </mesh>
      <line geometry={k.line}>
        <lineBasicMaterial color="#5d4b44" transparent opacity={0.55} />
      </line>
    </group>
  ))
}

// A small flock circling the court: pigeons, or gulls at the beach.
function Birds({ colors }) {
  const count = 11
  const body = useRef(),
    wings = useRef()
  const geo = useMemo(() => {
    const b = new T.SphereGeometry(0.12, 6, 4).scale(0.8, 0.7, 1.6)
    const w = new T.BufferGeometry()
    w.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.1, 0.42, 0.02, 0.02, 0, 0, 0.14], 3))
    w.computeVertexNormals()
    return { b, w }
  }, [])
  const temp = useMemo(() => new T.Object3D(), [])
  useEffect(() => () => (geo.b.dispose(), geo.w.dispose()), [geo])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const cx = Math.sin(t * 0.05) * 6,
      cz = Math.cos(t * 0.04) * 5
    for (let i = 0; i < count; i++) {
      const a = t * 0.42 + (i / count) * Math.PI * 2 * 0.35 + Math.sin(i * 3.1) * 0.2
      const rad = 9 + Math.sin(i * 1.7) * 2.2
      const x = cx + Math.cos(a) * rad,
        z = cz + Math.sin(a) * rad,
        y = 11.5 + Math.sin(t * 0.7 + i) * 0.9 + (i % 3) * 0.6
      temp.position.set(x, y, z)
      temp.rotation.set(0, -a, Math.sin(t + i) * 0.15)
      temp.scale.setScalar(1)
      temp.updateMatrix()
      body.current.setMatrixAt(i, temp.matrix)
      const flap = Math.sin(t * 13 + i * 1.3) * 0.75
      for (const k of [0, 1]) {
        temp.rotation.set(0, -a, Math.sin(t + i) * 0.15)
        if (k) temp.rotateY(Math.PI)
        temp.rotateZ(k ? -flap : flap)
        temp.updateMatrix()
        wings.current.setMatrixAt(i * 2 + k, temp.matrix)
      }
    }
    body.current.instanceMatrix.needsUpdate = wings.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={body} args={[geo.b, null, count]} frustumCulled={false}>
        <meshLambertMaterial color={colors[0]} />
      </instancedMesh>
      <instancedMesh ref={wings} args={[geo.w, null, count * 2]} frustumCulled={false}>
        <meshLambertMaterial color={colors[1]} side={T.DoubleSide} />
      </instancedMesh>
    </>
  )
}

// A cow grazing in the side lane and a street dog sitting by the wall.
function animals() {
  const cow = builder(),
    head = builder(),
    tail = builder(),
    dog = builder(),
    dogHead = builder()
  const white = '#efe6da',
    grey = '#c9bdb0',
    pink = '#d79a8f',
    horn = '#4b3a30',
    tan = '#b9803f'
  cow.add('round', white, 0, 1.05, 0, 0.75, 0.68, 1.55)
  cow.add('round', white, 0, 1.38, 0.42, 0.42, 0.42, 0.42)
  for (const [x, z] of [[-0.2, 0.55], [0.2, 0.55], [-0.2, -0.55], [0.2, -0.55]]) {
    cow.add('pole', white, x, 0.45, z, 0.13, 0.9, 0.13)
    cow.add('pole', '#3b2f2a', x, 0.04, z, 0.15, 0.08, 0.15)
  }
  cow.add('round', grey, 0, 0.82, 0.05, 0.42, 0.25, 0.9)
  head.add('round', white, 0, 0, 0.18, 0.3, 0.33, 0.52)
  head.add('round', pink, 0, -0.08, 0.43, 0.22, 0.18, 0.15)
  for (const k of [-1, 1]) {
    head.add('cone', horn, k * 0.12, 0.2, 0.08, 0.06, 0.22, 0.06, 0, 0, -k * 0.5)
    head.add('round', white, k * 0.2, 0.08, 0.05, 0.2, 0.08, 0.1)
    head.add('round', '#1d1715', k * 0.11, 0.04, 0.33, 0.04, 0.04, 0.04)
  }
  head.add('round', '#e8692e', 0, -0.16, 0.05, 0.3, 0.07, 0.3)
  tail.add('pole', white, 0, -0.35, 0, 0.04, 0.7, 0.04)
  tail.add('round', '#3b2f2a', 0, -0.72, 0, 0.09, 0.16, 0.09)
  dog.add('round', tan, 0, 0.32, 0, 0.32, 0.5, 0.36, -0.5)
  dog.add('round', tan, 0, 0.12, 0.14, 0.34, 0.2, 0.5)
  for (const k of [-1, 1]) dog.add('pole', tan, k * 0.08, 0.2, 0.16, 0.07, 0.38, 0.07)
  dog.add('pole', tan, 0.04, 0.06, -0.28, 0.05, 0.35, 0.05, 1.2)
  dogHead.add('round', tan, 0, 0, 0, 0.24, 0.22, 0.24)
  dogHead.add('round', '#d7a565', 0, -0.04, 0.14, 0.12, 0.1, 0.16)
  dogHead.add('round', '#1d1715', 0, -0.01, 0.22, 0.05, 0.04, 0.04)
  for (const k of [-1, 1]) {
    dogHead.add('cone', '#8a5a2b', k * 0.08, 0.13, -0.02, 0.08, 0.14, 0.05, 0, 0, -k * 0.3)
    dogHead.add('round', '#1d1715', k * 0.06, 0.04, 0.1, 0.03, 0.03, 0.03)
  }
  return { cow: cow.build(), head: head.build(), tail: tail.build(), dog: dog.build(), dogHead: dogHead.build() }
}
function Animals({ cow, dog }) {
  const geo = useMemo(animals, [])
  const head = useRef(),
    tail = useRef(),
    dogHead = useRef()
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // Graze for a while, look up, chew.
    const graze = (Math.sin(t * 0.23) + 1) / 2
    if (head.current) {
      head.current.rotation.x = 0.15 + graze * 0.85 + Math.sin(t * 6) * 0.03 * (1 - graze)
      head.current.rotation.y = Math.sin(t * 0.31) * 0.35 * (1 - graze)
      tail.current.rotation.z = Math.sin(t * 2.1) * 0.35
      tail.current.rotation.x = 0.25 + Math.sin(t * 1.3) * 0.1
    }
    if (!dogHead.current) return
    const alert = r.cheer ? Math.max(0, 1 - (performance.now() - r.cheer) / 2500) : 0
    dogHead.current.rotation.y = Math.sin(t * 0.4) * 0.6 * (1 - alert) + alert * 0.9
    dogHead.current.rotation.z = Math.sin(t * 0.9) * 0.1 + alert * Math.sin(t * 20) * 0.08
  })
  return (
    <>
      {cow && <group position={[cow[0], 0, cow[1]]} rotation-y={cow[2]}>
        <mesh geometry={geo.cow} castShadow receiveShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
        <group ref={head} position={[0, 1.42, 0.85]}>
          <mesh geometry={geo.head} castShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
        </group>
        <group ref={tail} position={[0, 1.28, -0.95]}>
          <mesh geometry={geo.tail}>
            <meshLambertMaterial vertexColors />
          </mesh>
        </group>
      </group>}
      {dog && <group position={[dog[0], 0, dog[1]]} rotation-y={dog[2]}>
        <mesh geometry={geo.dog} castShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
        <group ref={dogHead} position={[0, 0.66, 0.14]}>
          <mesh geometry={geo.dogHead} castShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
        </group>
      </group>}
    </>
  )
}

// Steam from a chai kettle, a coffee machine or a corn brazier.
function Steam({ sources }) {
  const each = 9,
    count = each * sources.length,
    ref = useRef()
  const temp = useMemo(() => new T.Object3D(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < count; i++) {
      const [x, y, z] = sources[Math.floor(i / each)]
      const f = (t * 0.45 + (i % each) / each) % 1
      temp.position.set(x + Math.sin(t + i) * 0.1 * f, y + f * 1.05, z + Math.cos(t * 0.7 + i) * 0.08 * f)
      temp.scale.setScalar(0.06 + f * 0.22 * (1 - f * 0.6))
      temp.updateMatrix()
      ref.current.setMatrixAt(i, temp.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[null, null, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.28} depthWrite={false} />
    </instancedMesh>
  )
}
// All the trees share a crown. Each leaf is two triangles, with different
// lengths and angles to break up the silhouette in the sun.
function canopy() {
  const positions = [],
    colors = []
  const tint = new T.Color()
  for (let i = 0; i < 1700; i++) {
    const k = i % 10,
      a = k * 2.4,
      b = i * 2.39996
    const y = Math.sin(i * 4.51),
      radius = Math.sqrt(1 - y * y)
    const x = 1.4 * Math.cos(a) + 1.34 * radius * Math.cos(b)
    const z = 1.4 * Math.sin(a) + 1.34 * radius * Math.sin(b)
    const h = 1.4 + (k % 3) * 0.76 + 1.21 * y
    const dx = 0.16 * Math.sin(b),
      dz = -0.16 * Math.cos(b),
      lift = Math.cos(i * 4.2) * 0.15
    positions.push(
      x + dx,
      h + lift,
      z + dz,
      x + dz * 0.47,
      h + 0.06,
      z - dx * 0.47,
      x - dx,
      h - lift,
      z - dz,
      x - dx,
      h - lift,
      z - dz,
      x - dz * 0.47,
      h - 0.06,
      z + dx * 0.47,
      x + dx,
      h + lift,
      z + dz,
    )
    tint.set(['#628738', '#83a838', '#437d36', '#91af40', '#b6be51'][i % 5]).multiplyScalar(0.93 + 0.3 * y)
    for (let j = 0; j < 6; j++) colors.push(tint.r, tint.g, tint.b)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

function TreeTops() {
  const mesh = useRef()
  const geo = useMemo(canopy, [])
  const temp = useMemo(() => new T.Object3D(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    trees.forEach(([x, z], i) => {
      temp.position.set(x, 4.1, z)
      temp.rotation.set(0.03 * Math.sin(t * 1.6 + z), 0, 0.05 * Math.sin(t * 1.22 + x))
      temp.updateMatrix()
      mesh.current.setMatrixAt(i, temp.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[geo, null, trees.length]} frustumCulled={false} castShadow receiveShadow>
      <meshLambertMaterial vertexColors side={T.DoubleSide} />
    </instancedMesh>
  )
}

export default function Life({ arena, theme }) {
  return (
    <>
      <Crowd arena={arena} />
      {arena === 'gully' && <TreeTops />}
      {theme.kites && <Kites />}
      <Birds colors={theme.birds} />
      {(theme.cow || theme.dog) && <Animals cow={theme.cow} dog={theme.dog} />}
      {theme.steam.length > 0 && <Steam sources={theme.steam} />}
    </>
  )
}

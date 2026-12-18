import * as T from 'three'
import { sculpt } from './character'
import { sheet, sphere, capsule } from './cloth'
import { group, mesh, surface, metal, cord } from './craft'

const PI = Math.PI

const fract = (x) => x - Math.floor(x)
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j
  const su = u * u * (3 - 2 * u),
    sv = v * v * (3 - 2 * v)
  const a = hash(i, j),
    b = hash(i + 1, j),
    c = hash(i, j + 1),
    d = hash(i + 1, j + 1)
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv
}
const fbm = (x, y) =>
  noise(x, y) * 0.5 +
  noise(x * 2.1 + 5, y * 2.1) * 0.25 +
  noise(x * 4.3, y * 4.3 + 3) * 0.125 +
  noise(x * 8.7 + 1, y * 8.7) * 0.0625

function canvas(w, h, paint, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(w, h)
  paint(img.data, w, h)
  ctx.putImageData(img, 0, 0)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

// Coarse wool: a soft twill of uneven yarn, felted into lumps, with stray
// fibres, turned into a tiling normal map.
function weave(threads = 48, size = 512) {
  const h = new Float32Array(size * size)
  const wrap = (f, x, y, p) => f(((x % p) + p) % p, ((y % p) + p) % p)
  const tile = (x, y, p) => {
    // Periodic value noise so the map tiles.
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j
    const su = u * u * (3 - 2 * u),
      sv = v * v * (3 - 2 * v)
    const g = (a, b) => wrap(hash, a, b, p)
    const a = g(i, j),
      b = g(i + 1, j),
      c = g(i, j + 1),
      d = g(i + 1, j + 1)
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x / size) * threads,
        v = (y / size) * threads
      const iu = Math.floor(u),
        iv = Math.floor(v),
        fu = u - iu,
        fv = v - iv
      // Twill: the over/under pattern steps one thread per row.
      const over = (((iu + iv) % 3) + 3) % 3 !== 0
      const slub = 0.75 + 0.5 * tile(iu * 0.37, v * 0.2, threads)
      const warp = Math.pow(Math.sin(PI * fu), 0.7) * slub
      const weft = Math.pow(Math.sin(PI * fv), 0.7) * (0.75 + 0.5 * tile(u * 0.2, iv * 0.41, threads))
      const yarn = over ? warp : weft
      const felt =
        tile((x / size) * 6, (y / size) * 6, 6) * 0.5 + tile((x / size) * 14, (y / size) * 14, 14) * 0.3
      const fibre = Math.pow(hash(Math.floor(x * 0.5), Math.floor(y * 0.13)), 30) * 0.8
      h[y * size + x] = yarn * 0.35 + felt * 1.1 + fibre
    }
  return canvas(
    size,
    size,
    (d) => {
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const l = h[y * size + ((x + size - 1) % size)],
            r = h[y * size + ((x + 1) % size)]
          const t = h[((y + size - 1) % size) * size + x],
            b = h[((y + 1) % size) * size + x]
          let nx = (l - r) * 2.2,
            ny = (b - t) * 2.2,
            nz = 1
          const k = 1 / Math.hypot(nx, ny, nz)
          const i = (y * size + x) * 4
          d[i] = (nx * k * 0.5 + 0.5) * 255
          d[i + 1] = (ny * k * 0.5 + 0.5) * 255
          d[i + 2] = (nz * k * 0.5 + 0.5) * 255
          d[i + 3] = 255
        }
    },
    false,
  )
}

// Travel-worn wool: mottled, dusty towards the hem, with a torn edge in alpha.
function worn(base, dust, { tear = 0.1, fringe = false, seed = 1 } = {}) {
  return canvas(256, 512, (d, w, h) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = x / w,
          v = y / h
        const n = fbm(u * 9 + seed, v * 14) - 0.5
        const streak = (noise(u * 90 + seed, v * 2.5) - 0.5) * 0.4
        const grime = Math.min(1, Math.max(0, (v - 0.55) * 2.2)) * (0.6 + 0.8 * fbm(u * 6, v * 9 + seed))
        const k = 1 + n * 0.35 + streak * 0.12
        const i = (y * w + x) * 4
        for (let c = 0; c < 3; c++)
          d[i + c] = Math.min(255, (base[c] * (1 - grime * 0.55) + dust[c] * grime * 0.55) * k)
        let edge =
          1 -
          tear +
          (fbm(u * 21 + seed, seed) - 0.5) * tear * 1.4 -
          Math.pow(noise(u * 55 + seed, 3.1), 6) * tear * 2.2
        if (fringe)
          edge = 1 - tear * (0.5 + 0.5 * Math.pow(Math.abs(Math.sin(u * 140 + noise(u * 30, 1) * 3)), 0.3))
        d[i + 3] = v < edge ? 255 : 0
      }
  })
}

function fabric(color, map, normal, { sheen = 0x6b5a4c, rough = 0.9, alpha = false, scale = [5, 9] } = {}) {
  const m = new T.MeshPhysicalMaterial({
    color,
    map,
    normalMap: normal,
    normalScale: new T.Vector2(0.4, 0.4),
    roughness: rough,
    sheen: 0.45,
    sheenRoughness: 0.6,
    sheenColor: new T.Color(sheen),
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
    alphaTest: alpha ? 0.5 : 0,
  })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      #ifdef USE_NORMALMAP
        vNormalMapUv = uv * vec2(${scale[0].toFixed(1)}, ${scale[1].toFixed(1)});
      #endif`,
    )
    // Inner faces see less of the sky.
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      `
      diffuseColor.rgb *= gl_FrontFacing ? 1.0 : 0.55;
      #include <lights_fragment_begin>`,
    )
  }
  m.customProgramCacheKey = () => 'fabric' + scale
  return m
}

function wrap(cx, cy, cz, rx, rz, tiltX, tiltZ, thick, seed) {
  return surface(96, 14, (u, v) => {
    const a = u * 2 * PI,
      b = v * 2 * PI
    const crease =
      1 +
      0.16 * Math.sin(a * 9 + seed) +
      0.08 * Math.sin(a * 23 + seed * 2) +
      0.12 * (fbm(a * 2 + seed, b) - 0.5)
    const w = thick * 0.75 * crease,
      h = thick * (1.05 + 0.2 * Math.sin(a * 5 + seed))
    const ca = Math.cos(a),
      sa = Math.sin(a)
    const x = cx + (rx + w * Math.cos(b)) * ca
    const z = cz + (rz + w * Math.cos(b)) * sa
    const y = cy + h * Math.sin(b) + tiltX * ca * rx + tiltZ * sa * rz
    return [x, y, z]
  })
}

function limb(parent, material, a, b, r0, r1) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b)
  const len = from.distanceTo(to)
  const geo = new T.CylinderGeometry(r1, r0, len, 18, 6)
  const m = mesh(parent, geo, material)
  m.position.copy(from).add(to).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize())
  mesh(parent, new T.SphereGeometry(r1, 16, 12), material, ...b)
  m.castShadow = m.receiveShadow = true
  return m
}

function body(root, mats) {
  const profile = [
    [1.445, 0.13, 0.1],
    [1.41, 0.165, 0.11],
    [1.32, 0.172, 0.112],
    [1.2, 0.158, 0.1],
    [1.07, 0.146, 0.092],
    [0.95, 0.163, 0.1],
    [0.86, 0.16, 0.1],
  ]
  const at = (v) => {
    const f = v * (profile.length - 1),
      i = Math.min(profile.length - 2, Math.floor(f)),
      t = f - i
    return profile[i].map((x, k) => x + (profile[i + 1][k] - x) * t)
  }
  const torso = mesh(
    root,
    surface(48, 30, (u, v) => {
      const [y, rx, rz] = at(v)
      const a = u * 2 * PI
      return [Math.sin(a) * rx, y, -0.035 + Math.cos(a) * rz * (Math.cos(a) > 0 ? 1.08 : 1)]
    }),
    mats.leather,
  )
  torso.castShadow = torso.receiveShadow = true
  // Ochre sash and belt.
  const sash = mesh(
    root,
    surface(48, 6, (u, v) => {
      const a = u * 2 * PI,
        y = 1.07 - v * 0.085 + 0.012 * Math.sin(a * 2)
      return [Math.sin(a) * 0.157, y, -0.035 + Math.cos(a) * 0.104]
    }),
    mats.sash,
  )
  sash.castShadow = true
  const tail = mesh(
    root,
    surface(4, 14, (u, v) => [0.06 + u * 0.07 + v * 0.02, 1.0 - v * 0.32, 0.072 + 0.01 * Math.sin(v * 5)]),
    mats.sash,
  )
  tail.castShadow = true
  for (const k of [-1, 1]) {
    limb(root, mats.cloth, [k * 0.095, 0.93, -0.03], [k * 0.105, 0.5, -0.01], 0.088, 0.064)
    limb(root, mats.cloth, [k * 0.105, 0.5, -0.01], [k * 0.122, 0.1, -0.03], 0.062, 0.046)
    const boot = mesh(root, new T.SphereGeometry(1, 20, 14), mats.boot, k * 0.125, 0.055, 0.035)
    boot.scale.set(0.058, 0.062, 0.135)
    boot.castShadow = true
    limb(root, mats.boot, [k * 0.122, 0.07, -0.03], [k * 0.122, 0.27, -0.025], 0.056, 0.05)
    limb(root, mats.leather, [k * 0.175, 1.39, -0.04], [k * 0.232, 1.11, -0.035], 0.062, 0.052)
    limb(root, mats.wrap, [k * 0.232, 1.11, -0.035], [k * 0.214, 0.88, 0.025], 0.048, 0.04)
    const fist = mesh(root, new T.SphereGeometry(1, 16, 12), mats.boot, k * 0.212, 0.84, 0.035)
    fist.scale.set(0.038, 0.05, 0.045)
  }
}

export async function hero(scene, { small }) {
  const root = group(scene)
  const windVector = { value: new T.Vector3() }
  const portrait = await sculpt(root, windVector, small)
  const weaveMap = weave(40),
    fineWeave = weave(64, 256)
  const mats = {
    leather: new T.MeshStandardMaterial({
      color: 0x2c231d,
      roughness: 0.62,
      normalMap: fineWeave,
      normalScale: new T.Vector2(0.2, 0.2),
    }),
    cloth: new T.MeshStandardMaterial({
      color: 0x1e1f22,
      roughness: 0.88,
      normalMap: weaveMap,
      normalScale: new T.Vector2(0.4, 0.4),
    }),
    boot: new T.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.55 }),
    wrap: fabric(0x8c7f69, null, fineWeave, { sheen: 0x9c8f7a, scale: [3, 8] }),
    sash: fabric(0xa67b26, null, fineWeave, { sheen: 0xd6a44c, rough: 0.75, scale: [8, 2] }),
  }
  const cloakMat = fabric(0xffffff, worn([60, 58, 54], [112, 104, 92], { tear: 0.09, seed: 3 }), weaveMap, {
    sheen: 0x463f3c,
    alpha: true,
    scale: [4, 6],
  })
  const scarfMat = fabric(
    0xffffff,
    worn([92, 22, 20], [120, 62, 48], { tear: 0.07, fringe: true, seed: 8 }),
    fineWeave,
    { sheen: 0x853f32, rough: 0.85, alpha: true, scale: [3, 14] },
  )
  const wrapMat = fabric(0x721e21, null, fineWeave, { sheen: 0x853f32, rough: 0.85, scale: [14, 3] })

  body(root, mats)
  const bust = group(root, 0, 1.56, 0)
  const gold = metal(0xf4ab57, 0.32, 0.74)
  for (const args of [
    [0, -0.073, -0.036, 0.094, 0.086, 0.084, -0.064, 0.026, 1],
    [0, -0.11, -0.038, 0.126, 0.115, -0.16, -0.085, 0.03, 2],
    [0, -0.139, -0.038, 0.156, 0.135, 0.1, -0.15, 0.032, 3],
  ]) {
    const loop = mesh(bust, wrap(...args), wrapMat)
    loop.castShadow = loop.receiveShadow = true
  }
  const lining = fabric(0x361e28, null, fineWeave, { sheen: 0x492e33, scale: [10, 1.5] })
  mesh(bust, wrap(0, -0.047, -0.04, 0.063, 0.065, -0.08, -0.21, 0.022, 4), lining)
  mesh(bust, wrap(0, -0.068, -0.04, 0.072, 0.076, 0.04, -0.05, 0.021, 5), lining)
  const clasp = group(bust, 0.082, -0.154, 0.117)
  clasp.rotation.set(-0.31, 0.53, 0.18)
  for (const r of [0.024, 0.017, 0.009]) {
    const ring = mesh(clasp, new T.TorusGeometry(r, 0.0015, 8, 48), gold)
    if (r === 0.009) ring.scale.y = 1.7
  }
  mesh(clasp, new T.OctahedronGeometry(0.007), metal(0x2e6264)).scale.y = 1.75
  for (const side of [-1, 1]) {
    const pauldron = mesh(bust, new T.SphereGeometry(1, 32, 24), mats.leather, side * 0.176, -0.193, -0.036)
    pauldron.scale.set(0.091, 0.103, 0.117)
    pauldron.rotation.z = side * 0.42
    for (let j = 0; j < 3; j++) {
      const x = 0.13 + j * 0.018
      cord(
        bust,
        j === 1 ? mats.leather : gold,
        [
          [side * 0.104, -0.111, 0.01],
          [side * x, -0.131, 0.083],
          [side * (x + 0.025), -0.19, 0.114],
          [side * (x + 0.068), -0.273, 0.084],
        ],
        j === 1 ? 0.015 : 0.002,
      )
    }
  }

  // Cloak: a sheet pinned at the collar and over the shoulders.
  const W = small ? 24 : 34,
    H = small ? 22 : 30,
    PINNED = 3
  const span = PI - 0.42
  const ring = (j, breath = 0) => {
    const rows = [
      [1.468, 0.118, 0.106],
      [1.46, 0.194, 0.128],
      [1.43, 0.226, 0.152],
    ]
    if (j < PINNED) return rows[j].map((x, k) => x + (k ? breath * 0.004 : breath * 0.003))
    const f = (j - PINNED + 1) / (H - PINNED)
    return [1.43 - f * 1.1, 0.236 + f * 0.13, 0.16 + f * 0.13]
  }
  const angle = (i) => -span + (2 * span * i) / (W - 1)
  const place = (i, j, breath) => {
    const [y, rx, rz] = ring(j, breath),
      b = angle(i)
    return [Math.sin(b) * rx, y, -0.03 - Math.cos(b) * rz]
  }
  const cloak = sheet(W, H, (i, j) => place(i, j, 0), { shear: 0.8, bend: 0.18 })
  const cs = cloak.soft
  cs.aero = 0.42
  cs.damping = 0.9
  const torsoCollider = { kind: 'ellipsoid', x: 0, y: 1.14, z: -0.035, rx: 0.2, ry: 0.36, rz: 0.135 }
  cs.colliders = [
    torsoCollider,
    { kind: 'ellipsoid', x: 0, y: 0.88, z: -0.03, rx: 0.21, ry: 0.17, rz: 0.15 },
    sphere(0.178, 1.385, -0.04, 0.09),
    sphere(-0.178, 1.385, -0.04, 0.09),
    capsule([0.18, 1.39, -0.04], [0.235, 1.11, -0.035], 0.072),
    capsule([-0.18, 1.39, -0.04], [-0.235, 1.11, -0.035], 0.072),
    capsule([0.235, 1.11, -0.035], [0.215, 0.86, 0.025], 0.064),
    capsule([-0.235, 1.11, -0.035], [-0.215, 0.86, 0.025], 0.064),
    capsule([0.095, 0.93, -0.03], [0.11, 0.48, -0.01], 0.1),
    capsule([-0.095, 0.93, -0.03], [-0.11, 0.48, -0.01], 0.1),
    capsule([0.11, 0.48, -0.01], [0.125, 0.08, -0.03], 0.075),
    capsule([-0.11, 0.48, -0.01], [-0.125, 0.08, -0.03], 0.075),
  ]
  cs.floor = 0.02
  // Outer faces front facing.
  const index = cloak.tris.slice()
  for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]]
  const cloakGeo = new T.BufferGeometry()
  cloakGeo.setAttribute('position', new T.BufferAttribute(cs.p, 3))
  cloakGeo.setAttribute(
    'uv',
    new T.Float32BufferAttribute(
      Array.from({ length: W * H }, (_, k) => [(k % W) / (W - 1), 1 - Math.floor(k / W) / (H - 1)]).flat(),
      2,
    ),
  )
  cloakGeo.setIndex(index)
  cloakGeo.computeVertexNormals()
  const cloakMesh = new T.Mesh(cloakGeo, cloakMat)
  cloakMesh.frustumCulled = false
  cloakMesh.castShadow = cloakMesh.receiveShadow = true
  scene.add(cloakMesh)

  // Two scarf tails, knotted behind the left side of the neck.
  const tails = [
    [0.15, 0.9, 18, 0.0],
    [0.12, 0.64, 14, 0.04],
  ].map(([width, length, rows, off]) => {
    const knot = [0.055 + off, 1.462 - off, -0.125]
    const t = sheet(
      4,
      rows,
      (i, j) => [knot[0] + (i / 3 - 0.5) * width, knot[1] - (j / (rows - 1)) * length, knot[2] - 0.01 * j],
      { shear: 0.8, bend: 0.3 },
    )
    t.soft.aero = 0.75
    t.soft.damping = 0.6
    t.soft.colliders = [
      torsoCollider,
      sphere(0, 1.47, -0.03, 0.135),
      sphere(0.178, 1.385, -0.04, 0.1),
      sphere(-0.178, 1.385, -0.04, 0.1),
    ]
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(t.soft.p, 3))
    geo.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        Array.from({ length: 4 * rows }, (_, k) => [(k % 4) / 3, 1 - Math.floor(k / 4) / (rows - 1)]).flat(),
        2,
      ),
    )
    geo.setIndex(t.tris)
    geo.computeVertexNormals()
    const m = new T.Mesh(geo, scarfMat)
    m.frustumCulled = false
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    return { ...t, knot, width, geo }
  })

  const pins = (breath) => {
    for (let j = 0; j < PINNED; j++)
      for (let i = 0; i < W; i++) {
        const [x, y, z] = place(i, j, breath)
        cs.pin(cloak.id(i, j), x, y + breath * 0.004, z)
      }
    for (const t of tails)
      for (let i = 0; i < 4; i++)
        t.soft.pin(t.id(i, 0), t.knot[0] + (i / 3 - 0.5) * t.width, t.knot[1] + breath * 0.004, t.knot[2])
  }
  function settle(wind, seconds) {
    pins(0)
    for (let t = 0; t < seconds; t += 1 / 60) {
      cs.advance(1 / 60, wind, 6)
      for (const tail of tails) tail.soft.advance(1 / 60, wind, 6)
    }
  }

  return {
    head: portrait.head,
    settle,
    update({ actor, strands, delta, wind, shot }) {
      // Breathing: a quicker inhale, a longer exhale.
      const phase = fract(actor / 4.9)
      const breath =
        phase < 0.4 ? Math.sin((phase / 0.4) * PI * 0.5) : Math.cos(((phase - 0.4) / 0.6) * PI * 0.5)
      root.scale.set(1 + breath * 0.008, 1, 1 + breath * 0.014)
      const tension = shot.shock * 1.7 - shot.pain * 0.76 + shot.anger * 1.21
      bust.position.y = 1.56 + (breath + tension) * 0.004
      torsoCollider.y = 1.14 + breath * 0.003
      windVector.value.set(
        0.3 * Math.sin(strands * 1.5) + 0.05 * shot.wind,
        0.18 * Math.cos(strands * 1.04),
        strands * 2.25,
      )
      portrait.update(actor, shot, breath)
      pins(breath + tension)
      cs.advance(delta.cloth, wind, small ? 5 : 7)
      for (const t of tails) t.soft.advance(delta.cloth, wind, 6)
      cloakGeo.attributes.position.needsUpdate = true
      cloakGeo.computeVertexNormals()
      for (const t of tails) {
        t.geo.attributes.position.needsUpdate = true
        t.geo.computeVertexNormals()
      }
    },
  }
}

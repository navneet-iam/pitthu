import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { random, surface } from './craft'

// Scanned rock (Poly Haven "Rock Face 03", CC0) projected along world axes, at
// two scales so large faces do not show tiling. Graded towards wet basalt.
export function rockMaterial(textures, { scale = 0.42, tint = 0x8a8f94, wet = 0 } = {}) {
  const m = new T.MeshStandardMaterial({ color: tint, roughness: 1, metalness: 0 })
  m.onBeforeCompile = (s) => {
    s.uniforms.rockColor = { value: textures.color }
    s.uniforms.rockNormal = { value: textures.normal }
    s.uniforms.rockRough = { value: textures.rough }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockPos;\nvarying vec3 vRockNormal;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vRockPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vRockNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      )
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRockPos;
        varying vec3 vRockNormal;
        uniform sampler2D rockColor, rockNormal, rockRough;
        vec3 triWeights(vec3 n) { vec3 w = pow(abs(n), vec3(6.0)); return w / (w.x + w.y + w.z); }
        vec4 tri(sampler2D tex, vec3 p, vec3 w) {
          return texture2D(tex, p.zy) * w.x + texture2D(tex, p.xz) * w.y + texture2D(tex, p.xy) * w.z;
        }
        float rockHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float rockNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rockHash(i), rockHash(i + vec2(1, 0)), f.x), mix(rockHash(i + vec2(0, 1)), rockHash(i + 1.0), f.x), f.y);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `
        vec3 rn = normalize(vRockNormal);
        vec3 rw = triWeights(rn);
        vec3 rp = vRockPos * ${scale.toFixed(3)};
        vec3 albedo = tri(rockColor, rp, rw).rgb * 0.6 + tri(rockColor, rp * 0.31 + 0.37, rw).rgb * 0.4;
        albedo = pow(albedo, vec3(2.2));
        float grey = dot(albedo, vec3(0.299, 0.587, 0.114));
        albedo = mix(vec3(grey), albedo, 0.42) * 0.62;
        // Strata, mineral staining and sun bleached tops.
        float band = rockNoise(vec2(vRockPos.y * 1.7, vRockPos.x * 0.05 + vRockPos.z * 0.05));
        albedo *= 0.82 + 0.3 * band;
        albedo *= mix(vec3(1.0), vec3(1.12, 0.98, 0.86), smoothstep(0.45, 0.8, rockNoise(vRockPos.xz * 0.11 + vRockPos.y * 0.04)));
        albedo = mix(albedo, albedo * 1.35 + 0.012, smoothstep(0.55, 0.95, rn.y) * 0.55);
        diffuseColor.rgb *= albedo;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
        float roughnessFactor = mix(0.55, 0.98, tri(rockRough, rp, rw).g) - ${wet.toFixed(2)} * (1.-smoothstep(-6.0, -2.0, vRockPos.y)) * 0.4;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        // Whiteout blend of three tangent space normal maps, in world space.
        vec3 tx = texture2D(rockNormal, rp.zy).xyz * 2.0 - 1.0;
        vec3 ty = texture2D(rockNormal, rp.xz).xyz * 2.0 - 1.0;
        vec3 tz = texture2D(rockNormal, rp.xy).xyz * 2.0 - 1.0;
        vec3 sn = sign(rn);
        tx = vec3(tx.xy + rn.zy, abs(tx.z) * rn.x);
        ty = vec3(ty.xy + rn.xz, abs(ty.z) * rn.y);
        tz = vec3(tz.xy + rn.xy, abs(tz.z) * rn.z);
        vec3 worldN = normalize(tx.zyx * rw.x + ty.xzy * rw.y + tz.xyz * rw.z);
        normal = normalize((viewMatrix * vec4(worldN, 0.0)).xyz);`,
      )
  }
  m.customProgramCacheKey = () => 'rock' + scale + wet
  return m
}

const fract = (x) => x - Math.floor(x)
function hash(x, y) {
  return fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
}
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j
  const a = hash(i, j),
    b = hash(i + 1, j),
    c = hash(i, j + 1),
    d = hash(i + 1, j + 1)
  const su = u * u * (3 - 2 * u),
    sv = v * v * (3 - 2 * v)
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv
}
const fbm = (x, y, o = 4) => {
  let f = 0,
    s = 0.5
  for (let i = 0; i < o; i++) {
    f += s * noise(x, y)
    x = x * 2.03 + 17.1
    y = y * 2.03 - 9.3
    s *= 0.5
  }
  return f
}

// A column of fractured basalt: faceted, stepped with ledges, leaning a little,
// with a broken crown.
export function spire(height, radius, seed, detail = 1) {
  const rng = random(seed)
  const sides = 6 + Math.floor(rng() * 4)
  const lean = [(rng() - 0.5) * 0.12, (rng() - 0.5) * 0.12]
  const ledges = Array.from({ length: 5 }, () => [rng(), 0.05 + rng() * 0.12])
  const flat = rng() < 0.6
  const crown = flat ? 0.955 + rng() * 0.02 : 0.82 + rng() * 0.1
  // Blocks shifted sideways where the column has fractured across.
  const breaks = Array.from({ length: 4 }, () => [
    rng(),
    (rng() - 0.5) * radius * 0.35,
    (rng() - 0.5) * radius * 0.35,
  ])
  const around = Math.round(48 * detail),
    up = Math.round(72 * detail)
  const geo = surface(around, up, (u, v) => {
    const a = u * Math.PI * 2
    const t = 1 - v
    const y = t * height
    const ca = Math.cos(a),
      sa = Math.sin(a)
    // Flat faces between edges, like cooled columns.
    const seg = (Math.PI * 2) / sides
    const local = ((a + seed) % seg) - seg / 2
    const facet = Math.cos(seg / 2) / Math.cos(local)
    let r = radius * (1 - 0.42 * Math.pow(t, 1.4)) * facet
    for (const [at, depth] of ledges)
      r *= 1 - depth * smooth(at - 0.02, at + 0.015, t) * (1 - smooth(at + 0.06, at + 0.16, t))
    r *= 0.72 + 0.56 * fbm(ca * 1.3 + seed, t * height * 0.11 + sa)
    // Vertical fissures.
    const n = noise(ca * 3.4 + seed * 3, sa * 3.4 + t * height * 0.025)
    r *= 1 - 0.16 * Math.pow(1 - Math.abs(2 * n - 1), 7)
    if (t > crown) {
      const k = (t - crown) / (1 - crown)
      // Flat crowns are rounded off; others break into shards.
      r *= flat
        ? Math.sqrt(Math.max(0, 1 - k * k))
        : Math.max(0.02, 1 - k * (0.55 + 0.7 * fbm(a * 1.7 + seed, k * 3)))
    }
    if (!flat && t > 0.97) r *= 1 - smooth(0.97, 1, t)
    let ox = (lean[0] * y * y) / height + (fbm(t * height * 0.05 + seed, 1.3) - 0.5) * radius * 0.7
    let oz = (lean[1] * y * y) / height + (fbm(t * height * 0.05 + seed, 7.7) - 0.5) * radius * 0.7
    for (const [at, dx, dz] of breaks) {
      const k = smooth(at - 0.004, at + 0.004, t)
      ox += dx * k
      oz += dz * k
    }
    return [sa * r + ox, y, ca * r + oz]
  })
  geo.userData.flat = flat
  return geo
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Displaced boulder with an optional flat top to stand on.
export function boulder(rx, ry, rz, seed, { flat = null, detail = 14 } = {}) {
  const raw = new T.IcosahedronGeometry(1, detail)
  raw.deleteAttribute('normal')
  raw.deleteAttribute('uv')
  const geo = mergeVertices(raw)
  raw.dispose()
  const p = geo.attributes.position
  const s = seed * 7.13
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const n = fbm(x * 1.6 + s, y * 1.6 + z * 1.3, 5) - 0.5
    const ridge = Math.abs(noise(x * 3.1 + z * 2.3 + s, y * 3.7) - 0.5)
    let k = 1 + n * 0.55 - ridge * 0.18
    let px = x * rx * k,
      py = y * ry * k,
      pz = z * rz * k
    if (flat !== null && py > flat) py = flat + (py - flat) * 0.06 + (fbm(px * 2 + s, pz * 2) - 0.5) * 0.05
    p.setXYZ(i, px, py, pz)
  }
  geo.computeVertexNormals()
  return geo
}

// Distant mountain silhouettes on a ring around the scene.
export function ridges(material) {
  const group = new T.Group()
  const rng = random(91)
  for (let r = 0; r < 3; r++) {
    const dist = 290 + r * 55
    const geo = surface(320, 6, (u, v) => {
      const a = u * Math.PI * 2
      const h =
        (2 +
          10 * fbm(u * 11 + r * 3.1, r) +
          26 * Math.pow(fbm(u * 3.3 + r * 7, 1.7 + r), 2.6) +
          rng() * 0.4) *
        (1 + r * 0.45)
      const y = (1 - v) * (h + 22) - 22
      const d = dist * (1 + 0.05 * Math.sin(a * 5 + r))
      return [Math.sin(a) * d, y, Math.cos(a) * d]
    })
    const m = new T.Mesh(geo, material)
    group.add(m)
  }
  return group
}

// Layout: the hero stands on an outcrop at the origin, facing +z towards the
// low sun. Columns rise from the fog sea around and ahead.
export const columns = [
  // ahead, against the sun
  [-8.6, 25, 20, 2.3],
  [6.4, 33, 29, 3.1],
  [-21, 47, 33, 3.9],
  [17, 58, 38, 4.6],
  [-3.5, 71, 26, 3.1],
  [29, 84, 47, 6],
  [-36, 79, 39, 5],
  [3, 112, 55, 7.5],
  [-57, 101, 45, 6.5],
  [52, 110, 50, 6],
  // flanks
  [-11.5, 7.5, 13, 1.7],
  [10.5, 11, 17, 2.1],
  [14, -4.5, 11, 1.5],
  [-15.5, -7, 16, 2],
  [24, 22, 24, 2.8],
  [-27, 20, 21, 2.6],
  // behind, along the opening camera path
  [-4.4, -17.5, 9.5, 1.15],
  [-14.8, -29, 12, 1.6],
  [3.8, -24, 13, 1.9],
  [-24, -14, 18, 2.5],
  [9.5, -40, 21, 2.7],
  [-19, -45, 24, 3.1],
]

// A small, dark conifer for the tops of the columns: tiers of drooping
// branches, roughened.
function conifer(seed) {
  return surface(9, 14, (u, v) => {
    const a = u * Math.PI * 2
    const t = 1 - v
    const tier = (t * 5) % 1
    const r =
      (1 - t) *
      0.34 *
      (0.55 + 0.45 * (1 - tier)) *
      (0.8 + 0.4 * noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2 + t * 6))
    return [Math.sin(a) * r, t - (1 - tier) * 0.05 * (1 - t), Math.cos(a) * r]
  })
}

function forest(scene, tops, small) {
  const geo = conifer(3)
  const material = new T.MeshStandardMaterial({ color: 0x1c241a, roughness: 1 })
  const rng = random(61)
  const spots = []
  for (const top of tops) {
    const n = 2 + Math.floor(rng() * (small ? 3 : 6))
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2,
        d = Math.sqrt(rng()) * top.radius * 0.75
      const h = (1.2 + rng() * 2.6) * (i === 0 ? 1.4 : 1)
      spots.push([
        top.x + Math.sin(a) * d,
        top.y - 0.15 - (d / top.radius) * 0.4,
        top.z + Math.cos(a) * d,
        h,
        rng(),
      ])
    }
  }
  const trees = new T.InstancedMesh(geo, material, spots.length)
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler()
  spots.forEach(([x, y, z, h, r], i) => {
    q.setFromEuler(e.set((r - 0.5) * 0.12, r * 6.28, (r - 0.5) * 0.1))
    m.compose(new T.Vector3(x, y, z), q, new T.Vector3(h * (0.5 + 0.2 * r), h, h * (0.5 + 0.2 * r)))
    trees.setMatrixAt(i, m)
  })
  trees.castShadow = false
  scene.add(trees)
}

export function landscape(scene, textures, small) {
  const rock = rockMaterial(textures, { scale: 0.34, wet: 1 })
  const near = rockMaterial(textures, { scale: 0.55, tint: 0x7c8085 })
  const far = new T.MeshStandardMaterial({ color: 0x2b3440, roughness: 1, side: T.DoubleSide })
  const rng = random(5)
  const meshes = [],
    tops = []
  const corner = new T.Vector3()
  columns.forEach(([x, z, h, r], i) => {
    const d = Math.hypot(x, z)
    const geo = spire(h + 14, r, 11 + i * 17, d > 70 || small ? 0.55 : 1)
    const m = new T.Mesh(geo, rock)
    m.position.set(x, -14, z)
    m.rotation.y = rng() * Math.PI * 2
    if (geo.userData.flat) {
      // Find the crown: average the highest ring of vertices.
      const p = geo.attributes.position
      let top = -Infinity
      for (let k = 0; k < p.count; k++) top = Math.max(top, p.getY(k))
      let cx = 0,
        cz = 0,
        n = 0,
        reach = 0
      for (let k = 0; k < p.count; k++)
        if (p.getY(k) > top - 0.8) {
          cx += p.getX(k)
          cz += p.getZ(k)
          n++
        }
      cx /= n
      cz /= n
      for (let k = 0; k < p.count; k++)
        if (p.getY(k) > top - 1.5) reach = Math.max(reach, Math.hypot(p.getX(k) - cx, p.getZ(k) - cz))
      m.updateMatrix()
      corner.set(cx, top, cz).applyMatrix4(m.matrix)
      tops.push({ x: corner.x, y: corner.y, z: corner.z, radius: reach })
    }
    m.castShadow = d < 18
    m.receiveShadow = true
    scene.add(m)
    meshes.push(m)
  })
  // The outcrop under the hero, and loose rock around it.
  const ground = new T.Mesh(boulder(2.6, 4.2, 2.3, 3, { flat: 3.95, detail: small ? 26 : 44 }), near)
  ground.position.set(0.1, -3.95, -0.25)
  ground.receiveShadow = ground.castShadow = true
  scene.add(ground)
  for (const [x, y, z, sx, sy, sz, seed] of [
    [2.3, -0.25, -0.9, 0.55, 0.42, 0.5, 21],
    [-2.05, -0.45, 1.1, 0.7, 0.55, 0.6, 22],
    [1.4, -0.6, 2.2, 0.9, 0.7, 0.8, 23],
    [-1.6, -0.2, -1.7, 0.45, 0.32, 0.4, 24],
    [3.4, -1.3, 1.6, 1.4, 1.5, 1.2, 25],
    [-3.7, -1.1, -0.4, 1.3, 1.4, 1.5, 26],
    [-7.4, -1.0, -12, 1.6, 2.2, 1.4, 27],
    [-4.6, -0.6, -22, 1.1, 1.6, 1.2, 28],
  ]) {
    const m = new T.Mesh(boulder(sx, sy, sz, seed, { detail: small ? 8 : 14 }), near)
    m.position.set(x, y, z)
    m.rotation.set(rng(), rng() * 6, rng() * 0.4)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  forest(scene, tops, small)
  scene.add(ridges(far))
  return { rock, near, far, meshes }
}

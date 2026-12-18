import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mesh, metal, path, cord, random, textile, surface, windMaterial } from './craft'

const PI = Math.PI
const spot = (x, y, a, b) => Math.exp(-((x / a) ** 2 + (y / b) ** 2))

// Ash, pores and shadow follow the surface through the expression morphs.
function complexion(map, dusk) {
  const m = new T.MeshPhysicalMaterial({ map, roughness: 0.54, vertexColors: true, specularIntensity: 0.49 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = dusk
    shader.vertexShader =
      'varying vec3 rest;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
     rest=position;`,
      )
    shader.fragmentShader =
      `
   varying vec3 rest;
   uniform float dusk;
   float grain(vec2 p){
     vec3 v=fract(p.xyx*.1031);
     v+=dot(v,v.yzx+33.33);
     return fract((v.x+v.y)*v.z);
   }
   float falloffAt(vec2 p,vec2 c,vec2 r){
     vec2 d=(p-c)/r;
     return exp(-dot(d,d));
   }
  ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
    vec2 p=rest.xy, q=vec2(abs(p.x),p.y);
    float pore=grain(floor(vMapUv*vec2(1450.,2680.)));
    float socket=falloffAt(q,vec2(.3,.018),vec2(.19,.114));
    float lips=falloffAt(q,vec2(0.,-.586),vec2(.21,.088));
    vec2 cell=p*75.;
    float ash=step(.79,grain(floor(cell)))*(1.-smoothstep(.07,.38,length(fract(cell)-.5)));
    float scatter=falloffAt(p,vec2(-.38,-.24),vec2(.17,.15)) + falloffAt(p,vec2(.37,.23),vec2(.22,.25));
    float temple=falloffAt(q,vec2(.58,.29),vec2(.108,.35));
    float shadow=falloffAt(q,vec2(.29,.075),vec2(.194,.067));
    diffuseColor.rgb*=1.+.16*(pore-.5)-.34*temple-.28*shadow;
    float innerMouth=(1.-smoothstep(.15,.193,q.x))*(1.-smoothstep(.179,.216,rest.z));
    diffuseColor.rgb*=1.-.96*innerMouth*falloffAt(q,vec2(.07,-.61),vec2(.25,.08));
    diffuseColor.rgb*=mix(1.,.69,smoothstep(.36,.55,p.y));
    diffuseColor.rgb*=1.-dusk*(socket*.52+lips*.37+scatter*ash*1.15);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.76,1.,1.07),dusk);`,
      )
  }
  return m
}
function eyes(root, face) {
  const rng = random(7)
  const iris = textile(512, 512, (c, w) => {
    const grad = c.createRadialGradient(256, 256, 0, 256, 256, 256)
    ;['#010307', '#181009', '#b07d39', '#716341', '#456169', '#152129', '#040c11'].forEach((col, i) =>
      grad.addColorStop([0, 0.32, 0.36, 0.49, 0.8, 0.93, 1][i], col),
    )
    c.fillStyle = grad
    c.fillRect(0, 0, w, w)
    c.translate(256, 256)
    for (let i = 0; i < 1500; i++) {
      c.rotate(rng() * 0.14)
      c.strokeStyle = rng() < 0.5 ? '#040a1840' : '#ffedb332'
      c.lineWidth = 1 + rng() * 2
      const r = 95 + 80 * rng()
      c.beginPath()
      c.moveTo(r, 0)
      c.lineTo(r + 15 + 56 * rng(), rng() * 9)
      c.stroke()
    }
  })
  const white = new T.MeshStandardMaterial({ color: 0x887e7a, roughness: 0.31 })
  const color = new T.MeshStandardMaterial({
    map: iris,
    side: T.DoubleSide,
    roughness: 0.25,
    emissiveMap: iris,
    emissive: 0x322114,
  })
  const glint = new T.MeshBasicMaterial({ color: 0xfff7de })
  const liner = metal(0x130f11, 0.69, 0)
  const browHair = textile(256, 64, (c, w, h) => {
    for (let i = 0; i < 1390; i++) {
      const u = rng(),
        v = rng()
      c.strokeStyle = 'rgba(27,15,14,' + (0.21 + rng() * 0.53) + ')'
      c.lineWidth = 1.3
      c.beginPath()
      c.moveTo(w * u - 8, h * v + 15)
      c.quadraticCurveTo(w * u - 6 + 14 * u, h * v, w * u + 6 + 21 * u, h * v - 9 + 16 * u)
      c.stroke()
    }
  })
  const browMat = new T.MeshStandardMaterial({
    map: browHair,
    transparent: true,
    side: T.DoubleSide,
    roughness: 1,
    depthWrite: false,
  })
  const eyes = [],
    lids = []
  const ray = new T.Raycaster()
  const down = new T.Vector3(0, 0, -1)
  function depth(x, y) {
    ray.set(new T.Vector3(x, y, 1), down)
    return ray.intersectObject(face, false)[0]?.point.z ?? 0.14
  }
  const profile = Array.from({ length: 29 }, (_, i) => {
    const t = i / 28,
      x = 0.123 + 0.364 * t
    const y = 0.146 + 0.065 * Math.sin(PI * t) - 0.052 * t + 0.006 * Math.cos(7 * t)
    const h = (0.027 + 0.046 * Math.sin(PI * t)) * (1 - t ** 2.6) * Math.min(1, 0.24 + 15 * t)
    return { x, y, h, z0: depth(x, y - h * 0.5), z1: depth(x, y + h * 0.5) }
  })
  for (const k of [-1, 1]) {
    const eye = group(root, k * 0.284, -0.006, -0.009)
    eyes.push(eye)
    mesh(eye, new T.SphereGeometry(0.163, 48, 32), white)
    const lens = surface(48, 10, (u, v) => {
      const a = u * 2 * PI,
        r = 0.062 * (1 - v)
      return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(0.163 ** 2 - r * r) + 0.001]
    })
    const uv = lens.attributes.uv,
      p = lens.attributes.position
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.124, 0.5 + p.getY(i) / 0.124)
    mesh(eye, lens, color)
    mesh(eye, new T.SphereGeometry(0.006, 10, 8), glint, -0.017, 0.009, 0.164)
    mesh(eye, new T.SphereGeometry(0.0024, 8, 6), glint, 0.024, 0.009, 0.164)
    // Follow the eyelid crease as the blink target closes.
    const lash = surface(36, 3, (t, v) => {
      const x = 0.161 + 0.26 * t,
        y = -0.025 + 0.026 * t + 0.045 * Math.sin(t * PI) + (0.002 + v * 0.014) * Math.sin(PI * t)
      return [k * x, y, Math.max(0.112, Math.sqrt(Math.max(0, 0.175 ** 2 - (x - 0.284) ** 2))) + 0.002]
    })
    const closed = lash.attributes.position.clone()
    for (let i = 0; i < closed.count; i++) {
      const x = Math.abs(closed.getX(i)),
        q = (x - 0.284) / 0.14
      closed.setY(i, -0.025 + 0.024 * q * q + 0.014 * q + 0.007 * lash.attributes.uv.getY(i))
    }
    lash.morphAttributes.position = [closed]
    lids.push(mesh(root, lash, liner))
    // Tapered swept brows sit on the surface of the sculpt.
    const brow = surface(28, 3, (t, v) => {
      const { x, y, h, z0, z1 } = profile[Math.round(t * 28)]
      return [k * x, y + (v - 0.5) * h, z0 + (z1 - z0) * v + 0.006]
    })
    const furrow = brow.attributes.position.clone()
    const raised = furrow.clone(),
      pinched = furrow.clone()
    for (let i = 0; i < furrow.count; i++) {
      const x = furrow.getX(i),
        y = furrow.getY(i),
        b = spot(Math.abs(x) - 0.21, y - 0.169, 0.175, 0.103)
      const side = (k > 0 ? 0.087 : -0.016) * spot(Math.abs(x) - 0.283, y - 0.172, 0.205, 0.093)
      const inner = spot(Math.abs(x) - 0.156, y - 0.16, 0.143, 0.108)
      raised.setXYZ(i, x, y + side, raised.getZ(i) + 0.004)
      pinched.setXYZ(i, x * (1 - 0.069 * inner), y + 0.091 * inner, pinched.getZ(i) + 0.016 * inner)
      furrow.setXYZ(
        i,
        x * (1 - 0.037 * b),
        y - 0.063 * b + 0.012 * spot(Math.abs(x) - 0.42, y - 0.155, 0.12, 0.08),
        furrow.getZ(i) + 0.014 * b,
      )
    }
    brow.morphAttributes.position = [furrow, raised, pinched]
    const m = mesh(root, brow, browMat)
    m.name = 'brow'
    lids.push(m)
  }
  const targets = face.morphTargetDictionary
  return (pose, t) => {
    const { look, resolve: emotion, smile, question, hurt, jaw, snarl, pain, anger } = pose
    const blink =
      pose.blink + (1 - pose.blink) * (0.01 + 0.076 * emotion + 0.071 * smile + 0.21 * pain + 0.072 * anger)
    const weights = face.morphTargetInfluences
    weights[targets.Blink] = blink
    weights[targets.Resolve] = emotion
    weights[targets.Smile] = smile
    weights[targets.Question] = question
    weights[targets.Hurt] = hurt
    weights[targets.Jaw] = jaw
    weights[targets.Snarl] = snarl
    color.emissive.setRGB(0.035 + 0.065 * emotion, 0.03 + 0.13 * emotion, 0.022 + 0.26 * emotion)
    color.color.setRGB(1 - 0.62 * emotion, 0.78 + 0.12 * emotion, 0.72 + 0.28 * emotion)
    for (const lid of lids) {
      const w = lid.morphTargetInfluences
      if (lid.name === 'brow') {
        w[0] = emotion
        w[1] = question
        w[2] = hurt
      } else w[0] = blink
    }
    eyes.forEach((eye, i) => {
      eye.rotation.set(
        look.pitch + 0.009 * Math.sin(t * 2),
        look.yaw + 0.016 * Math.tanh(Math.sin(0.83 * t) * 6) + (i ? -0.039 : 0.039),
        0,
      )
      eye.visible = blink < 0.97
    })
  }
}

function hair(root, wind, small) {
  const rng = random(431)
  const map = textile(512, 256, (c, w, h) => {
    c.fillStyle = '#251d21'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 1300; i++) {
      const a = rng()
      c.strokeStyle = a > 0.96 ? '#ba86604c' : a < 0.63 ? '#080712a9' : '#8352416e'
      c.lineWidth = rng() * 2
      const x = rng() * w
      c.beginPath()
      c.moveTo(x, 0)
      c.bezierCurveTo(x + 8, 105, x - 9, 171, x, 256)
      c.stroke()
    }
  })
  const mane = windMaterial(
    new T.MeshStandardMaterial({ map, roughness: 0.54, bumpMap: map, bumpScale: 0.023, side: T.DoubleSide }),
    wind,
    0.38,
  )
  const locks = [],
    wisps = []
  const widow = metal(0x160f13, 0.65, 0)
  const cap = mesh(root, new T.SphereGeometry(1, 48, 32), widow, 0, 0.15, -0.87)
  cap.scale.set(0.763, 1.026, 0.824)
  const sweep = (pts, width, flow = 1, thread = false) => {
    const spline = path(pts)
    const geo = surface(thread ? 1 : 12, small ? 22 : 36, (u, v) => {
      const point = spline.getPoint(v),
        tangent = spline.getTangent(v)
      const n = point
        .clone()
        .sub(new T.Vector3(0, 0.05, -0.76))
        .normalize()
      const side = new T.Vector3().crossVectors(tangent, n).normalize()
      const w = width * (0.66 + 0.46 * Math.sin(v * PI)) * (1 - v ** 4) + 0.00015
      return point
        .addScaledVector(side, (2 * u - 1) * w)
        .addScaledVector(n, w * 0.49 * Math.sin(u * PI))
        .toArray()
    })
    const attr = geo.attributes.uv
    const start = rng()
    for (let i = 0; i < attr.count; i++) {
      attr.setXY(i, start + attr.getX(i) * width * 2.5, (1 - attr.getY(i)) * flow)
    }
    ;(thread ? wisps : locks).push(geo)
  }
  for (const k of [-1, 1]) {
    // Crown locks radiate outward from the part and gather behind the ear.
    for (let i = 0; i < 29; i++) {
      const t = i / 28,
        f = rng() * 0.045,
        a = 0.66 + t * 1.48
      const start = [0.12 + 0.08 * t, 1.139 * Math.sin(a) + 0.055, 0.99 * Math.cos(a) - 0.68]
      const end = [k * (0.35 + 0.28 * t), -0.63 - rng() * 0.75, -1.38 - 0.24 * t]
      const pts = [
        start,
        [k * 0.382, 0.18 + 0.97 * Math.sin(a) + f, 0.974 * Math.cos(a) - 0.7 + f],
        [k * (0.64 + f), 0.31 + 0.59 * t, 0.064 - 0.99 * t + f],
        [k * (0.73 + f), 0.02 + 0.53 * t, -0.19 - 0.99 * t],
        [k * 0.676, -0.39 + t * 0.4, -0.77 - 0.63 * t],
        end,
      ]
      sweep(pts, 0.09 + rng() * 0.082, 0.18)
    }
    for (let i = 0; i < 31; i++) {
      const a = rng() * 1.48,
        d = rng() * 0.28
      sweep(
        [
          [k * 0.57, 0.66, -0.89],
          [k * (0.68 + d * 0.4), 0.25, -0.46 - a * 0.65],
          [k * (0.66 + d), -0.58, -0.34 - a * 0.72],
          [k * (0.72 + d) + 0.32, -1.21, -0.49 - a * 0.79],
          [k * 0.8 + 1.31, -2.13 + rng() * 0.66, -1.55 - a],
          [k * 0.87 + 2.2, -2.59 + rng() * 0.71, -2 - a],
        ],
        0.07 + rng() * 0.15,
        0.89,
      )
    }
    for (let j = 0; j < (small ? 44 : 88); j++) {
      const a = rng() * 0.22,
        d = rng() * 0.2
      sweep(
        [
          [0.14, 0.82, 0.062],
          [k * 0.42, 0.762 + a, 0.16 - a],
          [k * (0.53 + d), 0.41, 0.177 - d * 0.55],
          [k * (0.52 + d), 0.12, 0.165 - d],
          [k * (0.55 + d), -0.38, 0.12 - d],
          [k * (0.6 + d) + 0.16, -0.85 - a, -0.12 - d],
          [k * (0.62 + d) + 0.22, -1.43 + rng() * 0.6, -0.29 - d],
        ],
        j < 5 ? 0.01 + 0.021 * rng() : 0.001 + rng() * 0.0025,
        0.55 + 2 * d,
        j >= 5,
      )
    }
  }
  // Overlap the crown and the fringe at the parting.
  for (let j = 0; j < 11; j++) {
    const a = j / 10
    sweep(
      [
        [0.145, 0.87 + 0.1 * a, 0.018],
        [0.028, 0.784 + 0.16 * a, 0.179 - 0.104 * a],
        [-0.259, 0.647 + 0.142 * a, 0.21 - 0.074 * a],
        [-0.507, 0.492 + 0.126 * a, 0.14 - 0.04 * a],
        [-0.666, 0.23, 0.04],
        [-0.69, -0.38, -0.33],
      ],
      0.063,
      0.22,
    )
  }
  // Loose fringe swept across one temple.
  for (let i = 0; i < 63; i++) {
    const a = rng() * 0.135
    sweep(
      [
        [0.18, 0.81 + a, 0.03],
        [0.07, 0.686 + a, 0.216],
        [-0.32, 0.5 + a, 0.272],
        [-0.544, 0.301 + a, 0.157],
        [-0.645, -0.126 + a, 0.032],
        [-0.55, -0.6 + a, 0.016],
        [-0.56, -0.94 + rng() * 0.32, 0.04],
      ],
      i < 8 ? 0.045 : 0.0014,
      0.37 + a,
      i >= 8,
    )
  }
  for (let i = 0; i < (small ? 32 : 71); i++) {
    const delta = rng() * 0.103
    const s = i % 2 ? 1 : -1
    const a = 0.084 * rng()
    sweep(
      [
        [0.16, 0.82, 0.052],
        [0.07 + s * delta, 0.71 + a, 0.228],
        [-0.29, 0.44 + delta, 0.263],
        [-0.48 - a, 0.27 + delta, 0.213],
        [-0.55 - a, -0.1 + delta, 0.165],
        [-0.51 - a, -0.51 + delta, 0.14],
        [-0.5 - a, -0.71 + rng() * 0.25, 0.13],
      ],
      i < 8 ? 0.0042 : 0.001,
      0.84 + delta,
      true,
    )
  }
  for (const pieces of [locks, wisps]) {
    const m = mesh(root, mergeGeometries(pieces), mane)
    m.castShadow = pieces === locks
    m.receiveShadow = true
    pieces.forEach((g) => g.dispose())
  }
}

export async function sculpt(scene, wind, small) {
  const [model, map] = await Promise.all([
    new GLTFLoader().loadAsync('/navtron/asha.glb'),
    new T.TextureLoader().loadAsync('/navtron/skin.webp'),
  ])
  map.colorSpace = T.SRGBColorSpace
  map.flipY = false
  const root = group(scene, 0, 1.629, 0.057),
    head = group(root, 0, -0.81, -0.74),
    skull = group(head, 0, 0.81, 0.74)
  root.scale.setScalar(0.108)
  const face = model.scene.getObjectByName('Asha')
  face.morphTargetInfluences.fill(0)
  face.material.dispose()
  const dusk = { value: 0 }
  map.anisotropy = 8
  face.material = complexion(map, dusk)
  face.castShadow = face.receiveShadow = true
  const a = face.geometry.attributes.position
  const colors = new Float32Array(a.count * 3)
  for (let i = 0; i < a.count; i++) {
    const x = Math.abs(a.getX(i)),
      y = a.getY(i)
    const lip = spot(x, y + 0.587, 0.214, 0.091),
      cheek = spot(x - 0.38, y + 0.26, 0.22, 0.17)
    const occlusion =
      1 -
      0.32 * spot(x, y + 0.585, 0.19, 0.03) -
      0.43 * spot(x - 0.29, y - 0.028, 0.161, 0.088) -
      0.21 * spot(x, y + 0.41, 0.08, 0.08) -
      0.29 * spot(y + 1.03, x, 0.12, 0.51)
    colors.set(
      [
        1.02 * occlusion,
        (0.93 - 0.32 * lip - 0.085 * cheek) * occlusion,
        (0.87 - 0.22 * lip - 0.03 * cheek) * occlusion,
      ],
      3 * i,
    )
  }
  face.geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  const gaze = eyes(skull, face)
  skull.add(face)
  // The lip corners pull apart during the gasp. Keep the inner mouth
  // behind both corners, including at the camera's most oblique angle.
  const mouth = mesh(
    skull,
    new T.SphereGeometry(1, 32, 16),
    new T.MeshBasicMaterial({ color: 0x1a090e }),
    0,
    -0.609,
    0.083,
  )
  mouth.scale.set(0.314, 0.157, 0.094)
  const teeth = mesh(
    skull,
    surface(28, 4, (s, v) => {
      const u = 2 * s - 1
      return [u * 0.164, -0.532 - 0.079 * v - 0.009 * u * u, 0.211 - 0.071 * u * u]
    }),
    metal(0x795850, 0.84, 0),
  )
  teeth.receiveShadow = true
  hair(skull, wind, small)
  const gold = metal(0xffc475, 0.34, 0.62)
  const stone = metal(0x34a1a0, 0.25, 0.45)
  const earrings = []
  for (const k of [-1, 1]) {
    const chain = group(skull, k * 0.706, -0.365, -0.292)
    earrings.push(chain)
    mesh(chain, new T.TorusGeometry(0.081, 0.014, 8, 28), gold, 0, -0.065, 0).rotation.y = k * 1.12
    cord(
      chain,
      gold,
      [
        [0, -0.1, 0],
        [0, -0.27, 0.012],
        [0, -0.38, 0.01],
      ],
      0.009,
    )
    mesh(chain, new T.OctahedronGeometry(0.044), stone, 0, -0.34, 0.013).scale.y = 2.43
  }
  const jewel = mesh(skull, new T.OctahedronGeometry(0.038), gold, 0, 0.255, 0.273)
  jewel.scale.set(0.78, 1.84, 0.45)
  cord(
    skull,
    gold,
    [
      [0, 0.336, 0.257],
      [0, 0.472, 0.218],
      [0, 0.64, 0.157],
      [0, 0.77, 0.064],
      [0, 0.9, -0.11],
    ],
    0.007,
  )
  for (let i = 0; i < 4; i++)
    mesh(skull, new T.SphereGeometry(0.014 - i * 0.0018, 12, 8), gold, 0, 0.37 + i * 0.05, 0.251 - i * 0.018)
  return {
    head: skull,
    update(t, pose, breath) {
      const { turn, lift, cant } = pose
      head.rotation.set(
        lift + 0.016 * Math.sin(t * 0.92),
        turn + 0.028 * Math.sin(t * 0.6),
        cant + 0.013 * Math.cos(t * 0.8),
        'YXZ',
      )
      root.rotation.y = 0.008 * breath
      root.position.y = 1.629 + 0.003 * breath
      dusk.value = pose.night
      gaze(pose, t)
      earrings.forEach((e, i) => {
        e.rotation.z = 0.056 * Math.sin(t * 2 + i) + wind.value.x * 0.11
        e.rotation.x = -lift
      })
    },
  }
}

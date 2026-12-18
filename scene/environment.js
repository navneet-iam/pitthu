import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { radius, height } from '../shared/rules'

// A flat, slightly irregular river stone. Each of the seven has its own outline.
const greys = ['#7d6d63', '#9a8676', '#6f6560', '#8b7b6c', '#a39282', '#75685f', '#8f8173']
export function stone(i) {
  const r = radius(i),
    g = new T.CylinderGeometry(r * 0.92, r, height * 0.97, 12, 1)
  const pos = g.attributes.position,
    seed = i * 13.7 + 2
  const base = new T.Color(greys[i]),
    c = new T.Color(),
    colors = new Float32Array(pos.count * 3)
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k),
      y = pos.getY(k),
      z = pos.getZ(k),
      a = Math.atan2(z, x)
    const n = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 5 + seed * 2.3)
    if (Math.hypot(x, z) > 1e-4) {
      pos.setX(k, x * n)
      pos.setZ(k, z * n * 0.88)
    }
    pos.setY(k, y * (1 + 0.16 * Math.sin(a * 2 + seed)))
    c.copy(base).offsetHSL(0, 0, (Math.sin(a * 7 + seed) * 0.5 + (y > 0 ? 0.3 : -0.2)) * 0.06)
    c.toArray(colors, k * 3)
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

// Combine the static street into one vertex-coloured mesh. Primitive templates
// are shared during construction and need no individual materials or draw calls.
export function builder() {
  const shapes = {
    box: new T.BoxGeometry(),
    round: new T.DodecahedronGeometry(0.5),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    ring: new T.TorusGeometry(0.45, 0.05, 6, 20),
    cone: new T.ConeGeometry(0.5, 1, 7),
  }
  const pieces = []
  function add(type, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const src = shapes[type],
      g = src.index ? src.toNonIndexed() : src.clone()
    g.deleteAttribute('uv')
    g.scale(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const n = g.attributes.position.count,
      c = new T.Color(color)
    const colors = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(g)
  }
  function build() {
    const g = mergeGeometries(pieces)
    pieces.forEach((p) => p.dispose())
    Object.values(shapes).forEach((p) => p.dispose())
    return g
  }
  return { add, box: (...v) => add('box', ...v), build }
}
export const trees = [
    [-10, -13.8],
    [7, -13.8],
    [-14, 3],
    [14, -2],
    [14, 7],
    [-5, 13.8],
    [7, 13.8],
    [-14, -5],
  ]
export function street() {
  const { add, box, build } = builder()
  const dark = '#283448',
    white = '#fff1cb',
    rust = '#b75233'
  const paints = ['#e89853', '#78c8bf', '#eb8865', '#f4ce80', '#8caed6', '#e8a0a0']
  box('#d9985b', 0, -0.16, 0, 80, 0.28, 80)
  for (const side of [-1, 1]) {
    box('#eda76d', side * 10.95, 0.4, 0, 0.35, 0.8, 21)
    box(white, side * 10.95, 0.84, 0, 0.45, 0.1, 21)
    for (let j = 0; j < 6; j++) {
      let x = side * 16.9,
        z = j * 5 - 12.5
      const h = 5 + (j % 3) * 1.7
      box(paints[(j + (side > 0 ? 1 : 0)) % 6], x, h / 2, z, 5, h, 4.96)
      box(white, x, h, z, 5.4, 0.3, 5)
      for (let k = 0; k < h - 1; k += 3) {
        box(dark, side * 14.37, k + 1.5, z, 0.12, 1.9, 2)
        box(white, side * 14.28, k + 1.5, z, 0.12, 2, 0.1)
        box(rust, side * 14.07, k + 2.55, z, 0.95, 0.12, 2.6)
      }
    }
  }
  // Build both ends of the lane so a full orbit always has a backdrop.
  for (const sign of [-1, 1]) {
    box('#e99a62', 0, 0.53, sign * 10.2, 23, 1.06, 0.42)
    box(white, 0, 1.1, sign * 10.2, 23, 0.13, 0.55)
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 4.9,
        h = [7, 9, 5.6, 7, 4.8, 8.6, 6][i],
        color = paints[(i + sign + 1) % 6]
      box(color, x, h / 2, sign * 16.8, 4.86, h, 4.8)
      box(white, x, h, sign * 16.8, 5.1, 0.2, 5.2)
      box(color, x, h + 0.35, sign * 14.44, 4.86, 0.55, 0.2)
      add('pole', dark, x + 1, h + 0.71, sign * 16, 1.46, 1.42, 1.46)
      for (let y = 1.4; y < h - 1; y += 2.8) {
        for (const dx of [-1.16, 1.16]) {
          box(white, x + dx, y, sign * 14.37, 1.52, 2, 0.1)
          box('#254559', x + dx, y, sign * 14.3, 1.34, 1.78, 0.12)
          box('#519394', x + dx - 0.38, y, sign * 14.2, 0.55, 1.7, 0.1)
          for (let j = -1; j <= 1; j++) box(dark, x + dx + j * 0.28, y, sign * 14.12, 0.035, 1.78, 0.06)
        }
        box(white, x, y + 1.16, sign * 14.05, 4.6, 0.15, 0.94)
        if (y > 2) {
          box(white, x, y - 1, sign * 13.93, 4.8, 0.18, 1.2)
          box(dark, x, y - 0.18, sign * 13.4, 4.75, 0.06, 0.07)
          for (let j = -7; j <= 7; j++) box(dark, x + j * 0.32, y - 0.56, sign * 13.4, 0.04, 0.83, 0.05)
          add('pole', rust, x + 1.5, y - 0.66, sign * 13.75, 0.44, 0.54, 0.44)
          add('round', '#66a439', x + 1.5, y - 0.22, sign * 13.75, 0.84, 0.83, 0.73)
        }
      }
    }
  }
  // Black rooftop water tanks on the side buildings.
  for (const side of [-1, 1])
    for (let j = 0; j < 6; j += 2) {
      const h = 5 + (j % 3) * 1.7
      add('pole', '#1f2328', side * 17.6, h + 0.75, j * 5 - 12.5 + 1, 1.3, 1.3, 1.3)
      add('pole', '#2b3036', side * 17.6, h + 1.45, j * 5 - 12.5 + 1, 0.5, 0.12, 0.5)
    }
  // India Mark II hand pump in the side lane.
  {
    const x = 12.2,
      z = -6.6
    box('#9aa3a6', x, 0.06, z, 1.2, 0.12, 1.2)
    add('pole', '#2f6f4f', x, 0.62, z, 0.2, 1.1, 0.2)
    box('#2f6f4f', x, 1.18, z, 0.34, 0.24, 0.34)
    box('#2f6f4f', x - 0.55, 1.28, z, 1.0, 0.06, 0.06, 0, 0, -0.32)
    box('#2f6f4f', x + 0.18, 0.86, z, 0.3, 0.07, 0.07)
    box('#5a4a3a', x + 0.42, 0.14, z, 0.36, 0.2, 0.36)
  }
  for (const [x, z] of trees) {
    add('pole', '#725032', x, 2.05, z, 0.41, 4.1, 0.41)
    for(const k of [-1,1]) add('pole','#745033',x+k*.58,4.12,z,.22,2.6,.22,0,0,-k*.62)
    for (let j = 0; j < 10; j++) {
      const a = j * 2.4
      add(
        'round',
        ['#559345', '#86b535', '#437b47', '#adc638'][j % 4],
        x + 1.4 * Math.cos(a),
        5.5 + (j % 3) * 0.76,
        z + 1.4 * Math.sin(a),
        2.46,
        2.25,
        2.46,
      )
    }
    for (let j = 0; j < 6; j++)
      add('round', '#619538', x + Math.cos(j), 0.45, z + Math.sin(j), 1.24, 1.4, 1.2)
  }
  for (const x of [-2.2, 2.5, 8]) {
    const z = -9.4
    for (const dx of [-0.64, 0.64]) {
      add('ring', dark, x + dx, 0.34, z, 0.73, 0.73, 1.4)
      box('#647881', x + dx * 0.74, 0.68, z, 0.09, 0.87, 0.1, 0, 0, dx * 0.7)
    }
    if (x === 2.5) {
      box('#e34d32', x - 0.24, 0.66, z, 1.19, 0.48, 0.6)
      box(dark, x - 0.29, 0.95, z, 1.12, 0.17, 0.58)
      box('#e34d32', x + 0.55, 0.85, z, 0.24, 0.94, 0.45, 0, 0, 0.26)
      add('round', white, x + 0.56, 1.28, z, 0.32, 0.33, 0.33)
    } else {
      box(rust, x, 0.8, z, 0.96, 0.07, 0.09)
      for (const k of [-1, 1]) box(rust, x + 0.27 * k, 0.59, z, 0.08, 0.8, 0.09, 0, 0, k * 0.89)
      box(dark, x - 0.4, 1.08, z, 0.36, 0.1, 0.2)
    }
    box(dark, x + 0.44, 1.2, z, 0.1, 0.07, 0.52)
  }
  for (const x of [-13.7, 13.7]) add('pole', '#704440', x, 3, -8, 0.14, 6, 0.14)
  for (let i = 0; i < 32; i++) {
    const x = -13.38 + i * 0.864,
      y = 4.45 + x * x * 0.008
    box(dark, x, y, -8, 0.93, 0.032, 0.03, 0, 0, x * 0.032)
    add(
      'cone',
      ['#ff5638', '#19b5bb', '#ffc215', '#fff8d9'][i % 4],
      x,
      y - 0.25,
      -8,
      0.44,
      0.55,
      0.08,
      0,
      0,
      Math.PI,
    )
  }
  return build()
}

export function court() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  c.scale(45, 45)
  c.translate(11.38, 11.38)
  const sand = c.createRadialGradient(0, 0, 2, 0, 0, 14)
  sand.addColorStop(0, '#f4c589')
  sand.addColorStop(1, '#c47d4e')
  c.fillStyle = sand
  c.fillRect(-12, -12, 24, 24)
  for (let j = 0; j < 16000; j++) {
    c.fillStyle = j % 2 ? '#84482222' : '#fff1af40'
    c.fillRect(Math.random() * 23 - 11.5, Math.random() * 23 - 11.5, Math.random() * 0.1, 0.033)
  }
  c.fillStyle = '#90564644'
  for (let i = -10; i <= 10; i += 2) {
    c.beginPath()
    c.moveTo(i, -8)
    c.lineTo(i + 0.65, -8)
    c.lineTo(i + 1, -7.35)
    c.fill()
  }
  for (const x of [-11, 11])
    for (let i = 0; i < 80; i++) {
      c.beginPath()
      c.fillStyle = '#472e4515'
      c.arc(x + Math.random() * 3 - 1.5, Math.random() * 23 - 11, 0.3 + Math.random() * 0.84, 0, 7)
      c.fill()
    }
  c.strokeStyle = '#fff5d5'
  c.lineWidth = 0.056
  c.strokeRect(-10, -9, 20, 18)
  for (const r of [.77,.86,5.35]) {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.stroke()
  }
  c.setLineDash([0.45, 0.3])
  c.beginPath()
  c.moveTo(-10, 0)
  c.lineTo(10, 0)
  c.stroke()
  for(let i=0;i<3700;i++){
    const x=Math.random()*22-11,z=Math.random()*22-11
    c.fillStyle=i%2?'#f1d6a01a':'#9246220b'
    c.beginPath();c.ellipse(x,z,Math.random()*.31,Math.random()*.08,Math.random()*3,0,7);c.fill()
  }
  for(let i=0;i<14;i++){
    c.beginPath();c.arc(1,1,7+i*.043,.14,1.54)
    c.strokeStyle='#8c4e2519';c.lineWidth=.034;c.stroke()
  }
  // Chalk hopscotch (stapu) in one corner.
  c.save()
  c.translate(-7.7, -2.7)
  c.rotate(0.12)
  c.strokeStyle = '#fff8e8d0'
  c.lineWidth = 0.05
  const cells = [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]]
  c.font = '0.42px sans-serif'
  c.fillStyle = '#fff8e8c0'
  cells.forEach(([x, y], i) => {
    c.strokeRect(x - 0.5, -y * 0.75 - 0.75, 1, 0.75)
    c.fillText(String(i + 1), x - 0.12, -y * 0.75 - 0.22)
  })
  c.beginPath()
  c.arc(0, -6.4, 0.55, Math.PI, 0)
  c.stroke()
  c.restore()
  // Rangoli by the boundary, drawn with coloured powder.
  c.save()
  c.translate(8.1, 5.7)
  const powder = ['#e8344a', '#ffcc29', '#2bb673', '#2f7de1', '#ffffff', '#ff7a1a']
  for (let ring = 5; ring > 0; ring--) {
    c.fillStyle = powder[ring % powder.length]
    c.beginPath()
    for (let a = 0; a <= 64; a++) {
      const t = (a / 64) * Math.PI * 2,
        r = ring * 0.085 * (1 + 0.18 * Math.cos(t * 8))
      c.lineTo(Math.cos(t) * r, Math.sin(t) * r)
    }
    c.fill()
  }
  c.fillStyle = '#ffffff'
  for (let a = 0; a < 8; a++) {
    c.beginPath()
    c.arc(Math.cos((a * Math.PI) / 4) * 0.5, Math.sin((a * Math.PI) / 4) * 0.5, 0.05, 0, 7)
    c.fill()
  }
  c.restore()
  // Chalk score tally and a wicket drawn by the kids.
  c.save()
  c.translate(-8.2, 7.6)
  c.rotate(-0.12)
  c.font = 'bold 0.5px sans-serif'
  c.fillStyle = '#fff6e0b0'
  c.fillText('GOLD  ||||  |||', 0, 0)
  c.fillText('BLUE  ||||  ||', 0, 0.7)
  c.restore()
  // Tyre tracks and fallen leaves.
  c.strokeStyle = '#6b3d2214'
  c.lineWidth = 0.14
  for (const off of [0, 0.32]) {
    c.beginPath()
    c.moveTo(-11.5, 3.2 + off)
    c.bezierCurveTo(-4, 1.5 + off, 3, 4.5 + off, 11.5, 2.4 + off)
    c.stroke()
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 22 - 11,
      z = Math.random() * 22 - 11
    c.fillStyle = ['#7a8a2e70', '#a0642a70', '#c48c3a70'][i % 3]
    c.beginPath()
    c.ellipse(x, z, 0.08, 0.035, Math.random() * 3, 0, 7)
    c.fill()
  }
  const t = new T.CanvasTexture(canvas)
  t.anisotropy=4
  t.colorSpace = T.SRGBColorSpace
  return t
}

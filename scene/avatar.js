import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Each section describes an elliptical contour [height, half width, depth,
// forward offset]. Joining the contours gives the limbs a continuous taper.
function part() {
  const pieces = []
  function paint(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g.deleteAttribute('uv')
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const c = new T.Color(color),
      rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    pieces.push(g)
  }
  function contour(color, rows, x = 0) {
    const pos = [],
      idx = [],
      n = 16
    for (let j = 0; j < rows.length; j++) {
      const [y, w, d, z = 0] = rows[j]
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n
        pos.push(Math.sin(a) * w, y, Math.cos(a) * d + z)
        const k = j * n + i,
          l = j * n + ((i + 1) % n)
        if (j) idx.push(k - n, l - n, k, k, l - n, l)
      }
    }
    const last = (rows.length - 1) * n
    for (let i = 1; i < n - 1; i++) idx.push(0, i + 1, i, last, last + i, last + i + 1)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    paint(g, color, x)
  }
  function oval(c, x, y, z, w, h, d, rx, ry, rz) {
    paint(new T.SphereGeometry(1, 12, 8).scale(w, h, d), c, x, y, z, rx, ry, rz)
  }
  function stripe(c, x, y, z, w, h, d, rx, ry, rz) {
    paint(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)
  }
  function build() {
    const g = mergeGeometries(pieces)
    pieces.forEach((piece) => piece.dispose())
    return g
  }
  return { contour, oval, stripe, build }
}

export function kit(team, index) {
  const jersey = team ? '#1272df' : '#ffb007',
    trim = team ? '#70f5ff' : '#ff6822',
    navy = '#172139'
  const skin = ['#b96339', '#94502f', '#d48a54', '#a55933'][index % 4],
    hair = '#241b23',
    white = '#fff7e9'
  const band = team ? '#32ddfb' : '#e02717'
  const head = part(),
    top = part()
  top.contour(jersey, [
    [-0.055, 0.197, 0.141],
    [0.01, 0.207, 0.149],
    [0.052, 0.192, 0.137],
    [0.11, 0.194, 0.135],
    [0.24, 0.182, 0.125],
    [0.395, 0.225, 0.15, 0.012],
    [0.493, 0.243, 0.132],
    [0.536, 0.209, 0.114],
    [0.575, 0.097, 0.091],
  ])
  top.contour(navy, [
    [0.542, 0.147, 0.11],
    [0.572, 0.112, 0.099],
    [0.586, 0.103, 0.092],
  ])
  top.contour(skin, [
    [0.57, 0.088, 0.083],
    [0.713, 0.085, 0.081],
  ])
  top.contour(trim, [
    [-0.05, 0.2, 0.145],
    [-0.025, 0.205, 0.148],
  ])
  top.oval(navy, 0.115, 0.407, 0.143, 0.036, 0.04, 0.009, 0, 0.32)
  top.oval(white, 0.115, 0.408, 0.15, 0.019, 0.022, 0.006, 0, 0.32)
  head.contour(skin, [
    [-0.147, 0.057, 0.068, 0.055],
    [-0.118, 0.102, 0.102, 0.033],
    [-0.05, 0.134, 0.137, 0.014],
    [0.036, 0.142, 0.151],
    [0.13, 0.128, 0.132],
    [0.17, 0.086, 0.09],
  ])
  head.oval(skin, 0, -0.03, 0.15, 0.027, 0.036, 0.028)
  head.oval('#72352a', 0, -0.085, 0.14, 0.043, 0.007, 0.006)
  for (const k of [-1, 1]) {
    head.oval(skin, k * 0.139, -0.024, -0.008, 0.024, 0.045, 0.027)
    head.oval(white, k * 0.059, 0.004, 0.14, 0.031, 0.015, 0.008, 0, k * 0.34)
    head.oval(hair, k * 0.056, 0.005, 0.147, 0.013, 0.014, 0.007)
    head.oval(hair, k * 0.061, 0.034, 0.142, 0.041, 0.009, 0.008, 0, k * 0.35, k * 0.16)
    head.oval(hair, k * 0.129, 0.038, -0.026, 0.024, 0.065, 0.088)
    top.oval(navy, k * 0.198, 0.203, -0.006, 0.013, 0.195, 0.047, 0, 0, -k * 0.09)
    top.stripe(navy, k * 0.171, 0.554, 0, 0.135, 0.014, 0.084, 0, 0, -k * 0.31)
    top.stripe(trim, k * 0.171, 0.562, 0, 0.13, 0.009, 0.026, 0, 0, -k * 0.31)
  }
  head.oval(hair, 0, 0.034, -0.078, 0.153, 0.153, 0.112)
  head.oval(hair, 0, 0.136, 0.003, 0.166, 0.113, 0.178)
  const style = index % 4
  if (style === 2) {
    head.oval(hair, 0, 0.181, -0.172, 0.116, 0.11, 0.105)
    head.oval(band, 0, 0.171, -0.129, 0.103, 0.094, 0.051)
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6
    const volume = [0.074, 0.033, 0.051, 0.098][style]
    head.oval(
      j % 3 ? '#291e27' : '#352630',
      0.115 * Math.cos(a),
      0.16 + volume * 0.39 * Math.cos(a * 3 + index),
      0.124 * Math.sin(a),
      0.068,
      volume,
      0.081,
      0.38,
      0,
      -0.42,
    )
  }
  head.contour(band, [
    [0.055, 0.155, 0.174, -0.01],
    [0.084, 0.161, 0.181, -0.008],
    [0.102, 0.159, 0.18, -0.008],
  ])
  head.oval(band, 0.075, 0.066, -0.166, 0.048, 0.04, 0.046)
  for (const k of [-1, 1])
    head.stripe(band, 0.08 + k * 0.043, 0.003, -0.247, 0.045, 0.018, 0.236, -0.73, -k * 0.38)
  const pelvis = part()
  pelvis.contour(navy, [
    [-0.123, 0.165, 0.106],
    [-0.07, 0.198, 0.143],
    [0.043, 0.189, 0.135],
  ])
  const limbs = [-1, 1].map((k) => {
    const upper = part(),
      lower = part(),
      thigh = part(),
      calf = part(),
      shoe = part()
    upper.contour(skin, [
      [-0.331, 0.054, 0.054],
      [-0.205, 0.077, 0.074],
      [-0.088, 0.074, 0.077],
    ])
    upper.contour(jersey, [
      [-0.167, 0.086, 0.089],
      [-0.041, 0.092, 0.104],
      [0.042, 0.082, 0.09],
      [0.079, 0.049, 0.052],
    ])
    upper.contour(navy, [
      [-0.181, 0.087, 0.09],
      [-0.148, 0.09, 0.094],
    ])
    upper.contour(trim, [
      [-0.17, 0.089, 0.093],
      [-0.159, 0.09, 0.095],
    ])
    lower.oval(skin, 0, 0, 0, 0.058, 0.062, 0.059)
    lower.contour(skin, [
      [-0.26, 0.039, 0.038],
      [-0.18, 0.047, 0.048],
      [-0.076, 0.066, 0.067],
      [0.005, 0.054, 0.054],
    ])
    lower.contour(k === 1 ? navy : band, [
      [-0.248, 0.047, 0.048],
      [-0.197, 0.052, 0.052],
    ])
    lower.oval(skin, 0, -0.306, 0.008, 0.049, 0.084, 0.054)
    lower.oval(skin, -k * 0.032, -0.29, 0.041, 0.025, 0.05, 0.025)
    thigh.contour(skin, [
      [-0.44, 0.077, 0.079],
      [-0.23, 0.093, 0.106],
      [-0.08, 0.103, 0.104],
    ])
    thigh.contour(navy, [
      [-0.335, 0.111, 0.12],
      [-0.188, 0.114, 0.125],
      [-0.059, 0.119, 0.132],
      [0.03, 0.091, 0.094],
    ])
    thigh.stripe(jersey, k * 0.113, -0.191, 0, 0.011, 0.28, 0.033, 0, 0, -k * 0.025)
    thigh.contour(trim, [
      [-0.334, 0.112, 0.121],
      [-0.315, 0.113, 0.122],
    ])
    calf.oval(skin, 0, 0, 0, 0.077, 0.078, 0.082)
    calf.contour(skin, [
      [-0.39, 0.045, 0.048],
      [-0.255, 0.056, 0.061, -0.012],
      [-0.15, 0.081, 0.084, -0.022],
      [-0.046, 0.073, 0.069],
      [0, 0.065, 0.065],
    ])
    calf.contour(white, [
      [-0.416, 0.052, 0.057],
      [-0.305, 0.06, 0.065, -0.007],
      [-0.233, 0.069, 0.076, -0.014],
    ])
    calf.contour(navy, [
      [-0.268, 0.065, 0.072, -0.011],
      [-0.245, 0.069, 0.075, -0.013],
    ])
    shoe.contour(white, [
      [-0.082, 0.074, 0.145, 0.064],
      [-0.063, 0.082, 0.165, 0.067],
      [-0.033, 0.081, 0.162, 0.067],
    ])
    shoe.contour(navy, [
      [-0.032, 0.08, 0.163, 0.066],
      [0.011, 0.077, 0.152, 0.059],
      [0.052, 0.071, 0.101, 0.004],
      [0.071, 0.062, 0.081, -0.012],
    ])
    shoe.oval(band, 0, 0.011, -0.082, 0.071, 0.048, 0.022)
    for (let i = 0; i < 3; i++)
      shoe.stripe(white, 0, 0.051 - i * 0.008, 0.083 + i * 0.024, 0.087, 0.012, 0.011, -0.29)
    return [upper.build(), lower.build(), thigh.build(), calf.build(), shoe.build()]
  })
  return { head: head.build(), top: top.build(), pelvis: pelvis.build(), limbs }
}

export function printNumber(team, index) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  ctx.textAlign = 'center'
  ctx.fillStyle = team ? '#fff9da' : '#172139'
  ctx.font = '900 42px sans-serif'
  ctx.fillText('GULLY', 128, 49, 227)
  ctx.font = '900 245px sans-serif'
  ctx.fillText(String(index + 7).padStart(2, '0'), 128, 257, 232)
  ctx.fillRect(80, 283, 96, 8)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

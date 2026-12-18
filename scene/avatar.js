import { complexion } from './anatomy'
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
  return { contour, oval, stripe, build, append: (g) => pieces.push(g) }
}

export function kit(team, index, parts) {
  const jersey = team ? '#1272df' : '#ffb007',
    trim = team ? '#70f5ff' : '#ff6822',
    navy = '#172139'
  const skin = ['#be7952', '#995a3c', '#d3986e', '#ac6745'][index % 4],
    hair = '#201c1c',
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
    [0.555, 0.084, 0.081],
    [0.602, 0.065, 0.068],
    [0.693, 0.057, 0.059],
  ])
  top.contour(trim, [
    [-0.05, 0.2, 0.145],
    [-0.025, 0.205, 0.148],
  ])
  top.oval(navy, 0.115, 0.407, 0.143, 0.036, 0.04, 0.009, 0, 0.32)
  top.oval(white, 0.115, 0.408, 0.15, 0.019, 0.022, 0.006, 0, 0.32)
  const style = index % 4
  head.append(complexion(parts.head, skin, 0, style))
  for (const k of [-1, 1]) {
    head.oval('#d5c8b4', k * 0.0376, 0.0145, 0.087, 0.026, 0.024, 0.026)
    head.oval('#39251c', k * 0.0376, 0.0145, 0.112, 0.008, 0.008, 0.003)
    head.oval('#141317', k * 0.0376, 0.0145, 0.114, 0.004, 0.005, 0.002)
    head.oval(hair, k * 0.039, 0.037, 0.114, 0.031, 0.004, 0.004, 0, k * 0.24, k * 0.09)
    top.oval(navy, k * 0.195, 0.199, -0.008, 0.012, 0.192, 0.043, 0, 0, -k * 0.09)
    top.stripe(navy, k * 0.17, 0.552, 0, 0.134, 0.015, 0.076, 0, 0, -k * 0.31)
    top.stripe(trim, k * 0.17, 0.56, 0, 0.13, 0.009, 0.022, 0, 0, -k * 0.31)
  }
  // Close-cropped sides and a swept crown. The curls and hairline differ
  // by player, while the two team ribbons stay visible from behind.
  head.oval(hair, 0, 0.031, -0.05, 0.097, 0.129, 0.078)
  head.oval(hair, 0, 0.101, 0.001, 0.1, 0.07, 0.121)
  for (let j = 0; j < 44; j++) {
    const a = j * 2.4,
      t = Math.sqrt((j + 0.5) / 44),
      x = Math.cos(a) * t,
      z = Math.sin(a) * t
    const h = [0.05, 0.022, 0.029, 0.048][style]
    head.oval(
      j % 3 === 0 ? '#29211e' : hair,
      x * 0.09,
      0.104 + (1 - t) * 0.063 + 0.009 * Math.sin(5 * a),
      z * 0.105,
      0.02 + h * 0.26,
      h,
      0.034,
      -0.28,
      0.26,
      -0.51,
    )
  }
  if (style === 2) head.oval(hair, 0, 0.126, -0.116, 0.062, 0.06, 0.063)
  head.contour(band, [
    [0.051, 0.103, 0.126],
    [0.064, 0.105, 0.128],
    [0.078, 0.104, 0.126],
  ])
  head.oval(band, 0.035, 0.055, -0.123, 0.029, 0.021, 0.028)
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
      [-0.282, 0.054, 0.055],
      [-0.226, 0.064, 0.068],
      [-0.185, 0.066, 0.072],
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
      [-0.183, 0.042, 0.041],
      [-0.133, 0.055, 0.055],
      [-0.073, 0.061, 0.059],
      [0.005, 0.054, 0.054],
    ])
    lower.contour(k === 1 ? navy : band, [
      [-0.248, 0.047, 0.048],
      [-0.197, 0.052, 0.052],
    ])
    lower.append(complexion(parts.hand, skin, k))
    thigh.contour(skin, [
      [-0.44, 0.077, 0.079],
      [-0.23, 0.093, 0.106],
      [-0.08, 0.103, 0.104],
    ])
    thigh.contour(navy, [
      [-0.294, 0.111, 0.12],
      [-0.188, 0.114, 0.125],
      [-0.059, 0.119, 0.132],
      [0.03, 0.091, 0.094],
    ])
    thigh.stripe(jersey, k * 0.113, -0.17, 0, 0.011, 0.24, 0.033, 0, 0, -k * 0.025)
    thigh.contour(trim, [
      [-0.298, 0.112, 0.121],
      [-0.279, 0.113, 0.122],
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

export function printNumber(team, index, name) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  ctx.textAlign = 'center'
  ctx.fillStyle = team ? '#fff9da' : '#172139'
  ctx.font = '900 42px sans-serif'
  ctx.fillText((name || 'GULLY').toUpperCase().slice(0, 11), 128, 49, 225)
  ctx.font = '900 245px sans-serif'
  ctx.fillText(String(index + 7).padStart(2, '0'), 128, 257, 232)
  ctx.fillRect(80, 283, 96, 8)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

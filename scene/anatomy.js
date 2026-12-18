import * as T from 'three'

// Two indexed surfaces, each prefixed by its vertex and index count.
// Coordinates are signed integers, quantized at 0.02 mm in joint-local space.
export function anatomy(buffer) {
  const words = new Uint16Array(buffer)
  let offset = 0
  function read() {
    const n = words[offset++],
      count = words[offset++]
    const points = new Int16Array(buffer, offset * 2, n * 3)
    offset += n * 3
    const indices = words.slice(offset, offset + count)
    offset += count
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.BufferAttribute(
        Float32Array.from(points, (x) => x / 50000),
        3,
      ),
    )
    g.setIndex(new T.BufferAttribute(indices, 1))
    return g
  }
  return { head: read(), hand: read() }
}

// Sculpt the exposed skin into the kit. Vertex tint adds occlusion around
// the eyes, ears, nail beds and lips without requiring a large skin atlas.
export function complexion(base, skin, handSide = 0, variant = 0) {
  const g = base.clone()
  const p = g.attributes.position,
    count = p.count
  const tint = new T.Color(skin),
    col = new Float32Array(count * 3)
  const spot = (x, y, w, h) => Math.exp(-((x / w) ** 2 + (y / h) ** 2))
  for (let i = 0; i < count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    let value = 1,
      red = 0
    if (handSide) {
      const taper = T.MathUtils.clamp((-y - 0.215) / 0.057, 0, 1)
      p.setXYZ(i, x * handSide, y, z * (0.72 + taper * 0.28))
      red = 0.08 * spot(y + 0.345, x, 0.035, 0.02)
      value = 0.95 + 0.13 * spot(z, y, 0.04, 0.16)
    } else {
      const u = Math.abs(x)
      value = 0.97 - 0.32 * spot(y + 0.13, x, 0.057, 0.16) - 0.25 * spot(y - 0.066, x, 0.033, 0.2)
      if (z > 0.045) {
        const lip = spot(x, y + 0.062, 0.029, 0.009)
        value -= 0.45 * spot(u - 0.038, y - 0.014, 0.026, 0.019) + 0.19 * lip
        red = 0.13 * spot(u - 0.055, y + 0.015, 0.027, 0.022) + lip * 0.41
      }
      // Slight jaw and cheek variation across team members.
      p.setX(i, x * (1 + 0.02 * variant * spot(x, y + 0.054, 0.12, 0.058)))
    }
    col[i * 3] = tint.r * value * (1 + red * 0.54)
    col[i * 3 + 1] = tint.g * value * (1 - red)
    col[i * 3 + 2] = tint.b * value * (1 - red * 0.45)
  }
  if (handSide < 0) {
    const ids = g.index.array
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i]
      ids[i] = ids[i + 1]
      ids[i + 1] = a
    }
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export class PlayerParts extends T.FileLoader {
  constructor(manager) {
    super(manager)
    this.setResponseType('arraybuffer')
  }
}

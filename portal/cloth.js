// Position-based soft bodies: cloth sheets, ropes and hair strands.
// Verlet integration with a time-corrected step, so slow motion (tiny steps)
// and real time share one solver. Sheets get a per-triangle aerodynamic force,
// strands get drag towards the local wind.

const tmp = new Float32Array(3)

export class Soft {
  constructor(count) {
    this.n = count
    this.p = new Float32Array(count * 3)
    this.o = new Float32Array(count * 3)
    this.a = new Float32Array(count * 3)
    this.w = new Float32Array(count).fill(1)
    this.pending = []
    this.gravity = -9.81
    this.damping = 0.9
    this.aero = 0
    this.drag = 0
    this.last = 0
    this.colliders = []
    this.floor = -Infinity
  }

  place(i, x, y, z) {
    const k = i * 3
    this.p[k] = this.o[k] = x
    this.p[k + 1] = this.o[k + 1] = y
    this.p[k + 2] = this.o[k + 2] = z
  }

  // Move a pinned particle. Free particles are left to the solver.
  pin(i, x, y, z) {
    const k = i * 3
    this.w[i] = 0
    this.o[k] = this.p[k]
    this.o[k + 1] = this.p[k + 1]
    this.o[k + 2] = this.p[k + 2]
    this.p[k] = x
    this.p[k + 1] = y
    this.p[k + 2] = z
  }

  link(a, b, stiffness = 1, scale = 1) {
    const p = this.p
    const dx = p[b * 3] - p[a * 3],
      dy = p[b * 3 + 1] - p[a * 3 + 1],
      dz = p[b * 3 + 2] - p[a * 3 + 2]
    this.pending.push(a, b, Math.hypot(dx, dy, dz) * scale, stiffness)
  }

  // Pack links into typed arrays. Triangles, when given, receive wind pressure.
  build(triangles) {
    const n = this.pending.length / 4
    this.ab = new Uint32Array(n * 2)
    this.rest = new Float32Array(n)
    this.k = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      this.ab[i * 2] = this.pending[i * 4]
      this.ab[i * 2 + 1] = this.pending[i * 4 + 1]
      this.rest[i] = this.pending[i * 4 + 2]
      this.k[i] = this.pending[i * 4 + 3]
    }
    this.pending = null
    if (triangles) {
      this.tris = Uint32Array.from(triangles)
      this.share = new Float32Array(this.n)
      for (const v of this.tris) this.share[v]++
      for (let i = 0; i < this.n; i++) this.share[i] = this.share[i] ? 1 / this.share[i] : 0
    }
    return this
  }

  forces(dt, wind) {
    const { p, o, a, n, tris } = this
    const inv = 1 / Math.max(dt, 1e-5)
    a.fill(0)
    if (tris && this.aero) {
      const c = this.aero
      for (let t = 0; t < tris.length; t += 3) {
        const i = tris[t] * 3,
          j = tris[t + 1] * 3,
          k = tris[t + 2] * 3
        const ex = p[j] - p[i],
          ey = p[j + 1] - p[i + 1],
          ez = p[j + 2] - p[i + 2]
        const fx = p[k] - p[i],
          fy = p[k + 1] - p[i + 1],
          fz = p[k + 2] - p[i + 2]
        let nx = ey * fz - ez * fy,
          ny = ez * fx - ex * fz,
          nz = ex * fy - ey * fx
        const len = Math.hypot(nx, ny, nz)
        if (len < 1e-9) continue
        nx /= len
        ny /= len
        nz /= len
        const cx = (p[i] + p[j] + p[k]) / 3,
          cy = (p[i + 1] + p[j + 1] + p[k + 1]) / 3,
          cz = (p[i + 2] + p[j + 2] + p[k + 2]) / 3
        wind(cx, cy, cz, tmp)
        const rx = tmp[0] - ((p[i] - o[i] + p[j] - o[j] + p[k] - o[k]) * inv) / 3
        const ry = tmp[1] - ((p[i + 1] - o[i + 1] + p[j + 1] - o[j + 1] + p[k + 1] - o[k + 1]) * inv) / 3
        const rz = tmp[2] - ((p[i + 2] - o[i + 2] + p[j + 2] - o[j + 2] + p[k + 2] - o[k + 2]) * inv) / 3
        const vn = nx * rx + ny * ry + nz * rz
        const f = c * vn * Math.hypot(rx, ry, rz)
        const gx = nx * f,
          gy = ny * f,
          gz = nz * f
        a[i] += gx
        a[i + 1] += gy
        a[i + 2] += gz
        a[j] += gx
        a[j + 1] += gy
        a[j + 2] += gz
        a[k] += gx
        a[k + 1] += gy
        a[k + 2] += gz
      }
      for (let i = 0; i < n; i++) {
        const s = this.share[i]
        a[i * 3] *= s
        a[i * 3 + 1] *= s
        a[i * 3 + 2] *= s
      }
    }
    if (this.drag) {
      const d = this.drag
      for (let i = 0; i < n; i++) {
        const k = i * 3
        wind(p[k], p[k + 1], p[k + 2], tmp)
        a[k] += d * (tmp[0] - (p[k] - o[k]) * inv)
        a[k + 1] += d * (tmp[1] - (p[k + 1] - o[k + 1]) * inv)
        a[k + 2] += d * (tmp[2] - (p[k + 2] - o[k + 2]) * inv)
      }
    }
  }

  step(dt, wind, iterations = 6) {
    if (dt <= 0) return
    const { p, o, a, w, n } = this
    this.forces(this.last || dt, wind)
    const ratio = this.last ? dt / this.last : 1
    const keep = Math.exp(-this.damping * dt)
    const g = this.gravity * dt * dt
    for (let i = 0; i < n; i++) {
      if (!w[i]) continue
      const k = i * 3
      for (let c = 0; c < 3; c++) {
        const x = p[k + c]
        p[k + c] += (x - o[k + c]) * ratio * keep + a[k + c] * dt * dt + (c === 1 ? g : 0)
        o[k + c] = x
      }
    }
    this.last = dt
    const { ab, rest, k } = this
    const links = rest.length
    for (let it = 0; it < iterations; it++) {
      for (let l = 0; l < links; l++) {
        const i = ab[l * 2],
          j = ab[l * 2 + 1]
        const wi = w[i],
          wj = w[j],
          sum = wi + wj
        if (!sum) continue
        const pi = i * 3,
          pj = j * 3
        const dx = p[pj] - p[pi],
          dy = p[pj + 1] - p[pi + 1],
          dz = p[pj + 2] - p[pi + 2]
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9
        const s = (((len - rest[l]) / len) * k[l]) / sum
        p[pi] += dx * s * wi
        p[pi + 1] += dy * s * wi
        p[pi + 2] += dz * s * wi
        p[pj] -= dx * s * wj
        p[pj + 1] -= dy * s * wj
        p[pj + 2] -= dz * s * wj
      }
      this.collide()
    }
  }

  collide() {
    const { p, w, n, colliders, floor } = this
    for (let i = 0; i < n; i++) {
      if (!w[i]) continue
      const k = i * 3
      let x = p[k],
        y = p[k + 1],
        z = p[k + 2]
      for (const c of colliders) {
        if (c.kind === 'ellipsoid') {
          const qx = (x - c.x) / c.rx,
            qy = (y - c.y) / c.ry,
            qz = (z - c.z) / c.rz
          const d = Math.sqrt(qx * qx + qy * qy + qz * qz)
          if (d < 1 && d > 1e-6) {
            x = c.x + (qx / d) * c.rx
            y = c.y + (qy / d) * c.ry
            z = c.z + (qz / d) * c.rz
          }
          continue
        }
        // Sphere when a equals b, otherwise a capsule.
        const abx = c.bx - c.ax,
          aby = c.by - c.ay,
          abz = c.bz - c.az
        const span = abx * abx + aby * aby + abz * abz
        const t = span
          ? Math.max(0, Math.min(1, ((x - c.ax) * abx + (y - c.ay) * aby + (z - c.az) * abz) / span))
          : 0
        const cx = c.ax + abx * t,
          cy = c.ay + aby * t,
          cz = c.az + abz * t
        const dx = x - cx,
          dy = y - cy,
          dz = z - cz
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 < c.r * c.r) {
          const d = Math.sqrt(d2) || 1e-6
          x = cx + (dx / d) * c.r
          y = cy + (dy / d) * c.r
          z = cz + (dz / d) * c.r
        }
      }
      if (y < floor) y = floor
      p[k] = x
      p[k + 1] = y
      p[k + 2] = z
    }
  }

  // Integrate a span of time in steps no longer than `max`.
  advance(span, wind, iterations, max = 1 / 90) {
    if (span <= 0) return
    const steps = Math.min(6, Math.ceil(span / max))
    for (let s = 0; s < steps; s++) this.step(span / steps, wind, iterations)
  }
}

export const sphere = (x, y, z, r) => ({ ax: x, ay: y, az: z, bx: x, by: y, bz: z, r })
export const capsule = (a, b, r) => ({ ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2], r })

// A grid sheet. Returns the solver and a triangle index list in grid order.
export function sheet(columns, rows, at, { closed = false, shear = 0.7, bend = 0.25 } = {}) {
  const soft = new Soft(columns * rows)
  const id = (i, j) => j * columns + (i % columns)
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) soft.place(id(i, j), ...at(i, j))
  const across = closed ? columns : columns - 1
  const tris = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < across; i++) soft.link(id(i, j), id(i + 1, j), 1)
    if (j < rows - 1) for (let i = 0; i < columns; i++) soft.link(id(i, j), id(i, j + 1), 1)
  }
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < across; i++) {
      soft.link(id(i, j), id(i + 1, j + 1), shear)
      soft.link(id(i + 1, j), id(i, j + 1), shear)
      tris.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1))
    }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < (closed ? columns : columns - 2); i++) soft.link(id(i, j), id(i + 2, j), bend)
  for (let j = 0; j < rows - 2; j++) for (let i = 0; i < columns; i++) soft.link(id(i, j), id(i, j + 2), bend)
  soft.build(tris)
  return { soft, tris, id }
}

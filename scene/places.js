import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { builder } from './environment'

// Static surroundings for the school, tech park and beach arenas. Like the
// gully street, each one merges into a single vertex-coloured mesh. Signs,
// the flag and the sea are separate because they are textured or animated.

const rand = (() => {
  let seed = 7
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
})()
const pick = (list, i) => list[i % list.length]
const leaves = ['#559345', '#86b535', '#437b47', '#6da83a']

function tree(add, x, z, h = 4.2, size = 1) {
  add('pole', '#7a4e30', x, h / 2, z, 0.42 * size, h, 0.42 * size)
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4
    add('round', pick(leaves, j), x + 1.3 * size * Math.cos(a), h + 0.9 + (j % 3) * 0.7 * size, z + 1.3 * size * Math.sin(a), 2.8 * size, 2.5 * size, 2.8 * size)
  }
}
// Coconut palm: a leaning, segmented trunk with drooping fronds.
function palm(add, box, x, z, h = 6.5, lean = 0.4, turn = 0) {
  const dx = Math.cos(turn),
    dz = Math.sin(turn)
  let px = x,
    pz = z
  const steps = 9
  for (let i = 0; i < steps; i++) {
    const f = i / steps,
      bend = lean * f * f
    const nx = x + dx * bend * h * 0.35,
      nz = z + dz * bend * h * 0.35
    add('pole', i % 2 ? '#8b6a48' : '#7a5b3d', (px + nx) / 2, (i + 0.5) * (h / steps), (pz + nz) / 2, 0.36 - f * 0.1, h / steps + 0.04, 0.36 - f * 0.1)
    px = nx
    pz = nz
  }
  for (let k = 0; k < 4; k++) add('round', '#5b4a22', px + Math.cos(k * 1.6) * 0.18, h - 0.25, pz + Math.sin(k * 1.6) * 0.18, 0.24, 0.26, 0.24)
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + turn
    const c = pick(['#3f8f3a', '#56a43c', '#2f7a35'], k)
    for (let s = 0; s < 3; s++) {
      const r = 0.55 + s * 0.9
      // Long along local z: droop about x first, then turn to face outwards.
      box(c, px + Math.cos(a) * r, h + 0.1 - s * s * 0.28, pz + Math.sin(a) * r, 0.42 - s * 0.08, 0.06, 1.05, 0.15 + s * 0.35, Math.PI / 2 - a)
    }
  }
}
export function car(add, box, x, z, color, along = 'x') {
  const L = 3.6,
    Wd = 1.7,
    rot = along === 'x' ? 0 : Math.PI / 2
  const at = (u, v) => (along === 'x' ? [x + u, z + v] : [x + v, z + u])
  const piece = (c, u, y, v, l, h, w) => {
    const [px, pz] = at(u, v)
    box(c, px, y, pz, ...(along === 'x' ? [l, h, w] : [w, h, l]))
  }
  piece(color, 0, 0.62, 0, L, 0.6, Wd)
  piece(color, -0.15, 1.12, 0, 2, 0.5, Wd - 0.12)
  piece('#20303d', -0.15, 1.13, 0, 2.04, 0.36, Wd - 0.08)
  piece('#20303d', 0.88, 1.08, 0, 0.06, 0.36, Wd - 0.2)
  piece('#fff6c8', L / 2 - 0.02, 0.72, 0.55, 0.05, 0.14, 0.3)
  piece('#fff6c8', L / 2 - 0.02, 0.72, -0.55, 0.05, 0.14, 0.3)
  piece('#c4241c', -L / 2 + 0.02, 0.74, 0.6, 0.05, 0.12, 0.28)
  piece('#c4241c', -L / 2 + 0.02, 0.74, -0.6, 0.05, 0.12, 0.28)
  piece('#2a2d31', 0, 0.36, 0, L + 0.04, 0.12, Wd + 0.02)
  for (const u of [-1.15, 1.15])
    for (const v of [-0.78, 0.78]) {
      const [px, pz] = at(u, v)
      add('pole', '#1c1e21', px, 0.33, pz, 0.62, 0.22, 0.62, Math.PI / 2, rot)
      add('pole', '#b9bec4', px, 0.33, pz + (along === 'x' ? Math.sign(v) * 0.06 : 0), 0.3, 0.23, 0.3, Math.PI / 2, rot)
    }
}
function lamp(add, box, x, z, base = 0, arm = 1) {
  add('pole', '#3b4047', x, base + 2.6, z, 0.12, 5.2, 0.12)
  box('#3b4047', x + arm * 0.45, base + 5.15, z, 0.9, 0.08, 0.1)
  box('#fff4c4', x + arm * 0.85, base + 5.05, z, 0.42, 0.08, 0.2)
}
// Thatched roof built from two tilted slabs.
function roof(box, x, y, z, w, d, color) {
  for (const k of [-1, 1]) box(color, x, y, z + (k * d) / 4, w, 0.14, d / 2 + 0.25, k * 0.45)
}

// ---- School ground --------------------------------------------------------
export function schoolScene() {
  const { add, box, build } = builder()
  const cream = '#f1d98f',
    maroon = '#9b3b2e',
    white = '#fbf6ea',
    green = '#2f7a55',
    glass = '#2a4656',
    dark = '#2b3440'
  box('#9c8a52', 0, -0.16, 0, 80, 0.28, 80)
  // Whitewashed boundary walls with a tricolour band. Children sit on them.
  for (const side of [-1, 1]) {
    box(white, side * 10.95, 0.4, 0, 0.35, 0.8, 21)
    box('#ff9933', side * 10.95, 0.64, 0, 0.36, 0.07, 21)
    box('#138808', side * 10.95, 0.5, 0, 0.36, 0.07, 21)
    box(maroon, side * 10.95, 0.84, 0, 0.45, 0.1, 21)
    box(white, 0, 0.53, side * 10.2, 23, 1.06, 0.42)
    box(maroon, 0, 1.1, side * 10.2, 23, 0.13, 0.55)
  }
  // Two-storey school block with a verandah along the far end.
  box('#c9b89a', 0, 0.3, -15.7, 38, 0.6, 5.4)
  box('#d8c9ab', 0, 0.1, -12.75, 8, 0.2, 0.5)
  box('#d8c9ab', 0, 0.3, -13.05, 8, 0.2, 0.3)
  for (const [y0, h] of [
    [0.6, 3.2],
    [4.1, 3.2],
  ]) {
    box(cream, 0, y0 + h / 2, -18.1, 38, h, 0.4)
    for (let x = -16.5; x <= 16.5; x += 5.5) {
      if (Math.abs(x) < 4) continue
      box(green, x - 1, y0 + 1.15, -17.88, 1.1, 2.2, 0.06)
      box(glass, x + 1.05, y0 + 1.55, -17.88, 1.3, 1.2, 0.05)
      for (let j = -2; j <= 2; j++) box(dark, x + 1.05 + j * 0.26, y0 + 1.55, -17.84, 0.03, 1.2, 0.04)
      box(white, x + 1.05, y0 + 0.92, -17.84, 1.4, 0.08, 0.12)
    }
    for (let x = -18; x <= 18; x += 3) box(cream, x, y0 + h / 2, -13.4, 0.45, h, 0.45)
    box(maroon, 0, y0 + h - 0.25, -13.4, 38.2, 0.5, 0.55)
  }
  box(white, 0, 3.95, -15.7, 38.4, 0.3, 5.2)
  box(cream, 0, 4.45, -13.3, 38, 0.7, 0.18)
  box(maroon, 0, 4.85, -13.3, 38.1, 0.08, 0.26)
  box(white, 0, 7.45, -15.7, 38.6, 0.3, 5.4)
  box(maroon, 0, 7.82, -13.05, 38.6, 0.45, 0.2)
  // Entrance block with the clock and the name board above the roof line.
  box(cream, 0, 4.9, -12.9, 7.2, 9.6, 1.1)
  box('#3b2b22', 0, 1.9, -12.33, 2.2, 2.6, 0.05)
  box(maroon, 0, 3.4, -12.32, 2.7, 0.35, 0.06)
  add('pole', white, 0, 6.3, -12.33, 1, 0.06, 1, Math.PI / 2)
  add('ring', maroon, 0, 6.3, -12.3, 1.15, 1.15, 0.6)
  box(dark, 0, 6.45, -12.28, 0.05, 0.36, 0.03)
  box(dark, 0.12, 6.3, -12.28, 0.28, 0.05, 0.03, 0, 0, 0.3)
  box(maroon, 0, 9.85, -12.9, 7.4, 0.3, 1.2)
  // Brass bell hanging by the verandah, rung with a hammer between periods.
  add('pole', '#c9a33a', -4.8, 2.6, -13.15, 0.55, 0.05, 0.55, Math.PI / 2)
  box(dark, -4.8, 3, -13.15, 0.03, 0.55, 0.03)
  // Flag pole on a three-tier platform.
  for (let i = 0; i < 3; i++) box('#ddd5c4', -12.6, 0.12 + i * 0.24, -11.6, 2.2 - i * 0.6, 0.24, 2.2 - i * 0.6)
  add('pole', white, -12.6, 4.9, -11.6, 0.1, 9, 0.1)
  add('round', '#c9a33a', -12.6, 9.45, -11.6, 0.18, 0.18, 0.18)
  // Single-storey wing along one side.
  box('#c9b89a', 16.2, 0.3, 0, 6, 0.6, 24)
  box(cream, 18.8, 2.2, 0, 0.4, 3.2, 24)
  for (let z = -12; z <= 12; z += 3) box(cream, 13.6, 2.2, z, 0.45, 3.2, 0.45)
  box(maroon, 13.6, 3.55, 0, 0.55, 0.5, 24.2)
  box(white, 16.2, 3.95, 0, 6.2, 0.3, 24.4)
  for (let z = -9; z <= 9; z += 4.5) {
    box(green, 18.58, 1.7, z, 0.06, 2.2, 1.1)
    box(glass, 18.58, 2.1, z + 1.6, 0.05, 1.2, 1.3)
  }
  // Water tank on concrete stilts behind the gate wall.
  for (const [dx, dz] of [
    [-1.3, -1.3],
    [1.3, -1.3],
    [-1.3, 1.3],
    [1.3, 1.3],
  ])
    add('pole', '#cfc8ba', 8 + dx, 3, 17 + dz, 0.35, 6, 0.35)
  add('pole', '#e1dbcf', 8, 7.2, 17, 3.8, 2.4, 3.8)
  add('pole', '#9b3b2e', 8, 8.45, 17, 3.9, 0.12, 3.9)
  // Swings and a slide on the open side.
  for (const z of [-4.5, -2]) {
    for (const k of [-1, 1]) {
      box('#c4302b', -14.6 + k * 0.7, 1.25, z - 1, 0.09, 2.6, 0.09, 0, 0, k * 0.28)
      box('#c4302b', -14.6 + k * 0.7, 1.25, z + 1, 0.09, 2.6, 0.09, 0, 0, k * 0.28)
    }
    box('#c4302b', -14.6, 2.5, z, 0.1, 0.1, 2.3)
    for (const k of [-0.5, 0.5]) {
      for (const m of [-0.22, 0.22]) box('#9aa1a8', -14.6, 1.6, z + k + m, 0.02, 1.8, 0.02)
      box('#f2b51d', -14.6, 0.68, z + k, 0.3, 0.05, 0.55)
    }
  }
  box('#2a7fd4', -14.8, 1.1, 4.2, 0.9, 0.06, 3.2, 0.62)
  for (const k of [-1, 1]) box('#f2b51d', -14.8 + k * 0.45, 0.9, 4.2, 0.05, 0.16, 3.2, 0.62)
  for (let i = 0; i < 6; i++) box('#9aa1a8', -14.8, 0.3 + i * 0.36, 6, 0.9, 0.05, 0.05)
  for (const k of [-1, 1]) box('#9aa1a8', -14.8 + k * 0.45, 1.1, 6, 0.06, 2.2, 0.06)
  for (const [x, z, h, s] of [
    [-14, -9, 4.4, 1.1],
    [14.2, -9.6, 4, 1],
    [-18.5, 1, 5, 1.2],
    [-13.6, 9.6, 4.2, 1],
    [13.2, 9.8, 4.6, 1.05],
    [3, 16, 5, 1.2],
    [-6, 15.5, 4.6, 1.1],
    [-24, -10, 5.4, 1.3],
    [24, 8, 5.2, 1.2],
  ])
    tree(add, x, z, h, s)
  // A gate in the near wall and a row of houses beyond it.
  for (const k of [-1, 1]) box(cream, -6 + k * 1.3, 1.2, 10.25, 0.6, 2.4, 0.6)
  for (let i = -4; i <= 4; i++) box('#2f5f4a', -6 + i * 0.25, 0.95, 10.45, 0.04, 1.7, 0.04)
  box('#2f5f4a', -6, 1.75, 10.45, 2.1, 0.06, 0.06)
  box('#2f5f4a', -6, 0.2, 10.45, 2.1, 0.06, 0.06)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 5.4,
      h = 4 + (i % 3) * 1.6
    box(pick(['#e8a0a0', '#8caed6', '#f4ce80', '#78c8bf'], i), x, h / 2, 23, 5.2, h, 5)
    box(white, x, h, 23, 5.5, 0.25, 5.3)
  }
  return build()
}

// ---- Tech park -------------------------------------------------------------
export function officeScene() {
  const { add, box, build } = builder()
  const granite = '#8c8f94',
    cap = '#cfd2d6',
    hedge = '#3f7d3a',
    steel = '#cfd6de',
    band = '#e9edf2'
  box('#6b6f76', 0, -0.16, 0, 80, 0.28, 80)
  box('#b9bcc0', 0, -0.015, 0, 32, 0.01, 30)
  for (const side of [-1, 1]) {
    box(granite, side * 10.95, 0.4, 0, 0.35, 0.8, 21)
    box(cap, side * 10.95, 0.84, 0, 0.45, 0.1, 21)
    box(hedge, side * 11.5, 0.5, 0, 0.6, 1, 21)
    for (let z = -9.5; z <= 9.5; z += 1.1) add('round', pick(['#3f7d3a', '#4b8b3f', '#356f33'], Math.round(z * 3)), side * 11.5, 1.02, z, 0.7, 0.5, 1.2)
    box(granite, 0, 0.53, side * 10.2, 23, 1.06, 0.42)
    box(cap, 0, 1.1, side * 10.2, 23, 0.13, 0.55)
  }
  // Main glass tower: lobby, a mezzanine terrace and banded floors above.
  box('#d2d6db', 0, 0.15, -15.4, 30, 0.3, 4)
  box('#2d4f6e', 0, 2.3, -15.6, 26, 4, 0.2)
  for (let x = -12.75; x <= 12.75; x += 1.5) box(steel, x, 2.3, -15.45, 0.08, 4, 0.12)
  box('#fff2c4', 0, 1.6, -15.7, 24, 1.2, 0.05)
  box('#dfe3e8', 0, 4.55, -14.6, 26, 0.18, 2.2)
  box('#a9d3ea', 0, 5.05, -13.55, 26, 0.8, 0.05)
  box(steel, 0, 5.47, -13.55, 26, 0.05, 0.08)
  box('#3d6c94', 0, 14.6, -20, 24, 20, 9)
  for (let y = 5.2; y < 24.5; y += 3.3) box(band, 0, y, -15.47, 24.1, 0.45, 0.1)
  for (let x = -11; x <= 11; x += 2) box(steel, x, 14.6, -15.42, 0.12, 19.6, 0.24)
  box('#e9edf2', 0, 24.8, -20, 24.4, 0.5, 9.4)
  for (const k of [-1, 1]) add('pole', steel, k * 3, 2.3, -13.7, 0.25, 4.6, 0.25)
  box('#dfe3e8', 0, 4.65, -12.9, 8, 0.2, 1.6)
  // Green glass tower to one side and a parking deck behind the near end.
  box('#4f8f8a', 21, 8, -2, 8, 16, 16)
  for (let y = 1.8; y < 16; y += 3.2) box(band, 16.98, y, -2, 0.1, 0.4, 16.2)
  box('#9da1a6', 0, 4.5, 24, 36, 9, 8)
  for (const y of [1.6, 4.6, 7.6]) box('#2d3238', 0, y, 19.97, 35.6, 1.3, 0.06)
  // Parked cars with painted bays.
  const colours = ['#e8e8ea', '#c8102e', '#1f3a68', '#7d8288', '#f2f2f2', '#2b2f33', '#b5651d', '#3c7d6e']
  for (let i = 0; i < 9; i++) {
    const x = -14 + i * 3.5
    for (const k of [-1, 1]) box('#f4f4f0', x + k * 1.75, -0.008, 15.2, 0.1, 0.01, 4.6)
    if (i !== 4) car(add, box, x, 15.2, pick(colours, i), 'z')
  }
  // Café kiosks with umbrella tables on one side.
  for (const [z, c] of [
    [-5.5, '#d9534f'],
    [0, '#2a7fd4'],
    [5.5, '#f2b51d'],
  ]) {
    box(c, -15.2, 1.4, z, 2.4, 2.8, 3.6)
    box('#3a3f45', -13.98, 1.1, z, 0.08, 1.4, 2.6)
    box('#f7f2e6', -13.8, 1.05, z, 0.5, 0.08, 3.2)
    for (let i = 0; i < 8; i++) box(i % 2 ? '#ffffff' : c, -13.6, 2.75, z + (i - 3.5) * 0.45, 0.9, 0.08, 0.45, 0, 0, -0.3)
  }
  for (const z of [-7.5, -2.7, 2.7, 7.5]) {
    add('pole', '#d9d9d9', -12.6, 1.2, z, 0.06, 2.4, 0.06)
    add('cone', pick(['#ffffff', '#2a7fd4', '#d9534f', '#3c7d6e'], Math.abs(Math.round(z))), -12.6, 2.35, z, 2, 0.45, 2)
    add('pole', '#f4f4f0', -12.6, 0.72, z, 0.8, 0.05, 0.8)
    for (const k of [-1, 1]) add('pole', '#9aa1a8', -12.6 + k * 0.6, 0.4, z, 0.32, 0.06, 0.32)
  }
  // Palms in round planters and slim street lamps.
  for (const z of [-8, -2.5, 3, 8.5]) {
    add('pole', '#b9bcc0', 13.1, 0.3, z, 1.3, 0.6, 1.3)
    palm(add, box, 13.1, z, 5.6 + (Math.abs(z) % 2), 0.25, z)
  }
  for (const z of [-9, 9]) palm(add, box, -17.6, z, 6.2, 0.3, 1.2)
  for (const x of [-9, 0, 9]) lamp(add, box, x, 12.4, 0, 1)
  for (const z of [-11, 11]) lamp(add, box, 12.3, z, 0, -1)
  // EV chargers beside the side lawn.
  for (const z of [-5.2, 5.2]) {
    box('#f4f4f0', 12.25, 0.75, z, 0.3, 1.5, 0.45)
    box('#2bb673', 12.09, 1.15, z, 0.04, 0.25, 0.3)
  }
  return build()
}

// ---- Beach -----------------------------------------------------------------
export function boatHull(add, box, x, y, z, a, b, len = 4.2, axis = 'x') {
  const at = (u) => (axis === 'x' ? [x + u, z] : [x, z + u])
  const part = (c, u, py, l, h, w, tilt = 0) => {
    const [px, pz] = at(u)
    if (axis === 'x') box(c, px, py, pz, l, h, w, 0, 0, -tilt)
    else box(c, px, py, pz, w, h, l, tilt)
  }
  part(a, 0, y + 0.35, len * 0.72, 0.5, 1.2)
  part(b, 0, y + 0.62, len * 0.74, 0.08, 1.24)
  part('#f4efe2', 0, y + 0.47, len * 0.73, 0.06, 1.23)
  for (const k of [-1, 1]) {
    part(a, k * len * 0.43, y + 0.52, len * 0.22, 0.42, 0.7, -k * 0.5)
    part(b, k * len * 0.47, y + 0.76, len * 0.12, 0.1, 0.4, -k * 0.7)
  }
  part('#6b4a2e', 0, y + 0.64, 0.12, 0.06, 1.1)
}
export function beachScene() {
  const { add, box, build } = builder()
  const sand = '#e3c58f',
    stone = '#a39a8c',
    path = '#cfc6b4',
    bamboo = '#b48a4a',
    thatch = '#9b7a45'
  box(sand, 0, -0.16, 0, 80, 0.28, 80)
  box('#cfae7d', 0, -0.012, -12.4, 80, 0.01, 2.4)
  // Sea wall and promenade along the near end, a road and the city beyond.
  box(stone, 0, 0.53, 10.2, 23, 1.06, 0.42)
  box('#c7bfae', 0, 1.1, 10.2, 23, 0.13, 0.55)
  for (const k of [-1, 1]) add('pole', '#8a6a45', k * 2.55, 2.1, 10.78, 0.1, 2.1, 0.1)
  box(stone, 0, 0.53, 13, 80, 1.06, 5.2)
  box(path, 0, 1.07, 13.2, 80, 0.02, 4.6)
  for (let x = -38; x <= 38; x += 1.6) box('#b5ad9c', x, 1.08, 13.2, 0.04, 0.02, 4.6)
  box('#55585d', 0, 1.06, 19, 80, 0.04, 7)
  for (let x = -36; x <= 36; x += 6) box('#f4f4f0', x, 1.09, 19, 2.4, 0.01, 0.15)
  for (let x = -28; x <= 28; x += 8) lamp(add, box, x, 15.3, 1.06, -1)
  for (let i = 0; i < 12; i++) {
    const x = -33 + i * 6 + rand() * 2,
      h = 9 + rand() * 20,
      z = 30 + rand() * 10
    const c = pick(['#c9b8a6', '#a9b4c2', '#d8c3a5', '#b7a7b8', '#9fb0b5'], i)
    box(c, x, h / 2, z, 4.5 + rand() * 2, h, 5)
    for (let y = 2; y < h - 1; y += 2.4) box('#5d6770', x, y, z - 2.52, 4, 0.5, 0.05)
  }
  // Rope boundary on wooden stakes along both sides and the water's edge.
  for (const side of [-1, 1]) {
    for (let z = -10; z <= 10; z += 2) add('pole', '#8a6a45', side * 10.95, 0.35, z, 0.08, 0.7, 0.08)
    box('#efe2c2', side * 10.95, 0.6, 0, 0.03, 0.03, 20.2)
  }
  for (let x = -10; x <= 10; x += 2) add('pole', '#8a6a45', x, 0.35, -10.2, 0.08, 0.7, 0.08)
  box('#efe2c2', 0, 0.6, -10.2, 20.2, 0.03, 0.03)
  // Bamboo shacks with thatched roofs on one side.
  for (const [z, c] of [
    [-6, '#e8442e'],
    [1, '#2a7fd4'],
    [8, '#f2b51d'],
  ]) {
    box('#a98a5c', -15.6, 0.25, z, 4, 0.5, 4.4)
    for (const k of [-1, 1]) for (const m of [-1, 1]) add('pole', bamboo, -15.6 + k * 1.8, 1.6, z + m * 2, 0.14, 3.2, 0.14)
    roof(box, -15.6, 3.35, z, 4.6, 5, thatch)
    box(c, -13.7, 2.85, z, 0.06, 0.55, 4)
    box('#7a5b3d', -14, 1.05, z, 0.6, 0.08, 3.6)
    for (let i = 0; i < 6; i++) add('round', pick(['#ff5e38', '#ffd23a', '#2bb673', '#ffffff'], i), -13.75, 3.2, z - 1.8 + i * 0.72, 0.18, 0.22, 0.18)
  }
  // Umbrellas with loungers, palms, a lifeguard tower and beached boats.
  for (const [x, z, c] of [
    [-12.8, -8, '#e8442e'],
    [-12.9, 4.6, '#2a7fd4'],
    [13.2, 1.4, '#f2b51d'],
    [12.9, 7.5, '#d9579a'],
  ]) {
    add('pole', '#f4f4f0', x, 1.1, z, 0.06, 2.2, 0.06)
    add('cone', c, x, 2.25, z, 2.3, 0.5, 2.3)
    box('#ffffff', x + 0.8, 0.28, z + 0.2, 1.7, 0.08, 0.6, 0, 0, 0.08)
    box(c, x + 0.15, 0.45, z + 0.2, 0.5, 0.08, 0.6, 0, 0, 0.9)
  }
  for (const [x, z, h, lean, turn] of [
    [12.6, -9.2, 6.8, 0.5, 0.4],
    [15.4, -2.6, 7.4, 0.35, -0.6],
    [16.6, 5.2, 6.6, 0.45, 2.6],
    [-13.2, -10.8, 7, 0.55, 2.8],
    [-19.6, -2.4, 7.6, 0.3, 3.4],
    [-19, 6.4, 6.9, 0.4, 2],
    [-12.4, 10.9, 6.2, 0.5, -2.2],
    [19.5, 10.5, 7.2, 0.35, 1],
    [-24, 12, 7.8, 0.3, 0.2],
    [24, -8, 7.4, 0.4, 2.2],
  ])
    palm(add, box, x, z, h, lean, turn)
  {
    const x = 14.6,
      z = -9.8
    for (const k of [-1, 1]) for (const m of [-1, 1]) box('#f4f4f0', x + k * 0.8, 1.2, z + m * 0.8, 0.12, 2.4, 0.12)
    box('#d9534f', x, 2.9, z, 2.2, 1.2, 2)
    box('#f4f4f0', x, 2.45, z, 2.26, 0.12, 2.06)
    box('#2b3440', x - 1.11, 3.05, z, 0.04, 0.5, 1.3)
    box('#f2b51d', x, 3.65, z, 2.6, 0.18, 2.4)
    for (let i = 0; i < 6; i++) box('#c9b48a', x - 1.25, 0.25 + i * 0.38, z, 0.05, 0.05, 0.55)
    add('pole', '#ffffff', x + 0.9, 4.6, z + 0.9, 0.05, 1.8, 0.05)
    box('#e8442e', x + 1.2, 5.2, z + 0.9, 0.6, 0.4, 0.02)
  }
  boatHull(add, box, 15.6, 0, -3.8, '#1f6fb2', '#f2b51d', 4.6, 'z')
  boatHull(add, box, 16.4, 0, 2.6, '#e8442e', '#ffffff', 4.2, 'z')
  // A sandcastle somebody spent all afternoon on.
  add('pole', '#d9b77a', 12.3, 0.25, 9, 1.2, 0.5, 1.2)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    add('pole', '#d9b77a', 12.3 + Math.cos(a) * 0.55, 0.45, 9 + Math.sin(a) * 0.55, 0.32, 0.9, 0.32)
    add('cone', '#cfa868', 12.3 + Math.cos(a) * 0.55, 1.05, 9 + Math.sin(a) * 0.55, 0.36, 0.3, 0.36)
  }
  add('pole', '#d9b77a', 12.3, 0.75, 9, 0.5, 1.5, 0.5)
  add('cone', '#cfa868', 12.3, 1.65, 9, 0.56, 0.36, 0.56)
  return build()
}

// ---- Ground textures --------------------------------------------------------
function canvas2d() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  c.scale(45, 45)
  c.translate(11.38, 11.38)
  return [canvas, c]
}
function lines(c, color, width = 0.056) {
  c.save()
  c.strokeStyle = color
  c.lineWidth = width
  c.strokeRect(-10, -9, 20, 18)
  for (const r of [0.77, 0.86, 5.35]) {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.stroke()
  }
  c.setLineDash([0.45, 0.3])
  c.beginPath()
  c.moveTo(-10, 0)
  c.lineTo(10, 0)
  c.stroke()
  c.restore()
}
function texture(canvas) {
  const t = new T.CanvasTexture(canvas)
  t.anisotropy = 4
  t.colorSpace = T.SRGBColorSpace
  return t
}
export function schoolGround() {
  const [canvas, c] = canvas2d()
  const g = c.createRadialGradient(0, 0, 2, 0, 0, 15)
  g.addColorStop(0, '#cf9466')
  g.addColorStop(1, '#a8673f')
  c.fillStyle = g
  c.fillRect(-12, -12, 24, 24)
  for (let j = 0; j < 14000; j++) {
    c.fillStyle = j % 2 ? '#6b3a1f22' : '#f3c99a38'
    c.fillRect(Math.random() * 23 - 11.5, Math.random() * 23 - 11.5, Math.random() * 0.1, 0.035)
  }
  // Grass patches where few feet land: corners and along the walls.
  for (let i = 0; i < 260; i++) {
    let x = Math.random() * 23 - 11.5,
      z = Math.random() * 23 - 11.5
    if (Math.abs(x) < 9 && Math.abs(z) < 8 && Math.random() < 0.85) continue
    c.fillStyle = pick(['#7a8a3a55', '#5f7d3255', '#8e9a4466'], i)
    c.beginPath()
    c.ellipse(x, z, 0.2 + Math.random() * 0.7, 0.15 + Math.random() * 0.4, Math.random() * 3, 0, 7)
    c.fill()
  }
  // Lime-powder lines, laid twice by hand so they wobble a little.
  lines(c, '#fffdf2c0', 0.1)
  c.save()
  c.translate(0.03, 0.02)
  lines(c, '#fffdf260', 0.06)
  c.restore()
  // Running-track lane chalked along one side and a kho-kho centre lane.
  c.strokeStyle = '#fffdf280'
  c.lineWidth = 0.05
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.moveTo(-10.9 + i * 0.45, -9)
    c.lineTo(-10.9 + i * 0.45, 9)
    c.stroke()
  }
  c.font = 'bold 0.6px sans-serif'
  c.fillStyle = '#fffdf2a0'
  c.save()
  c.translate(7.2, -7.6)
  c.rotate(0.06)
  c.fillText('SPORTS DAY', 0, 0)
  c.restore()
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 20 - 10,
      z = Math.random() * 18 - 9
    c.fillStyle = '#5a2e1622'
    c.beginPath()
    c.ellipse(x, z, 0.09, 0.05, Math.random() * 3, 0, 7)
    c.fill()
  }
  return texture(canvas)
}
export function officeGround() {
  const [canvas, c] = canvas2d()
  // Grey interlocking pavers outside, a green acrylic sports court inside.
  for (let row = 0; row < 116; row++) {
    const z = -11.5 + row * 0.2
    for (let col = -1; col < 59; col++) {
      const x = -11.5 + col * 0.4 + (row % 2) * 0.2
      c.fillStyle = (row * 7 + col * 3) % 11 === 0 ? '#a77d6d' : pick(['#9a9ea4', '#8f9399', '#a5a8ad', '#969a9f'], row * 3 + col)
      c.fillRect(x + 0.01, z + 0.01, 0.38, 0.18)
    }
  }
  c.fillStyle = '#3e7f6f'
  c.fillRect(-10.4, -9.4, 20.8, 18.8)
  c.fillStyle = '#4c9482'
  c.beginPath()
  c.arc(0, 0, 5.35, 0, Math.PI * 2)
  c.fill()
  for (let j = 0; j < 9000; j++) {
    c.fillStyle = j % 2 ? '#ffffff08' : '#00000008'
    c.fillRect(Math.random() * 21 - 10.5, Math.random() * 19 - 9.5, 0.05, 0.05)
  }
  lines(c, '#f7f7f2', 0.07)
  c.strokeStyle = '#f2c84b'
  c.lineWidth = 0.08
  c.strokeRect(-10.4, -9.4, 20.8, 18.8)
  c.font = 'bold 0.7px sans-serif'
  c.fillStyle = '#ffffffb0'
  c.textAlign = 'center'
  c.fillText('NOVA PLAY ZONE', 0, 8.3)
  // Drain grates along the paving edge.
  c.fillStyle = '#4a4e54'
  for (let z = -9; z <= 9; z += 3) {
    c.fillRect(10.7, z - 0.4, 0.3, 0.8)
    c.fillRect(-11, z - 0.4, 0.3, 0.8)
  }
  return texture(canvas)
}
export function beachGround() {
  const [canvas, c] = canvas2d()
  const g = c.createLinearGradient(0, -11.5, 0, 11.5)
  g.addColorStop(0, '#cdb07f')
  g.addColorStop(0.18, '#e2c590')
  g.addColorStop(1, '#efd7a4')
  c.fillStyle = g
  c.fillRect(-12, -12, 24, 24)
  // Wind ripples.
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 23 - 11.5,
      z = Math.random() * 23 - 11.5,
      len = 0.6 + Math.random() * 1.4
    c.strokeStyle = i % 2 ? '#b9965f30' : '#fff4d040'
    c.lineWidth = 0.035
    c.beginPath()
    for (let k = 0; k <= 8; k++) c.lineTo(x + (k / 8) * len, z + Math.sin(k * 0.9 + x) * 0.05)
    c.stroke()
  }
  for (let j = 0; j < 12000; j++) {
    c.fillStyle = j % 3 ? '#a2804c22' : '#ffffff2a'
    c.fillRect(Math.random() * 23 - 11.5, Math.random() * 23 - 11.5, 0.03, 0.03)
  }
  // Footprints wandering across the sand.
  for (let walk = 0; walk < 9; walk++) {
    let x = Math.random() * 20 - 10,
      z = Math.random() * 18 - 9,
      a = Math.random() * 6.28
    for (let s = 0; s < 22; s++) {
      a += (Math.random() - 0.5) * 0.4
      x += Math.cos(a) * 0.38
      z += Math.sin(a) * 0.38
      const side = s % 2 ? 1 : -1
      c.fillStyle = '#a07a4a40'
      c.beginPath()
      c.ellipse(x - Math.sin(a) * 0.08 * side, z + Math.cos(a) * 0.08 * side, 0.1, 0.045, a, 0, 7)
      c.fill()
    }
  }
  // Shells and seaweed.
  for (let i = 0; i < 80; i++) {
    c.fillStyle = pick(['#fff6ee', '#f6c9c0', '#e9dcc8', '#556b2f99'], i)
    c.beginPath()
    c.ellipse(Math.random() * 23 - 11.5, Math.random() * 23 - 11.5, 0.06, 0.04, Math.random() * 3, 0, 7)
    c.fill()
  }
  // Court lines scratched into the sand with a stick.
  lines(c, '#a8834f', 0.09)
  c.save()
  c.translate(0.035, 0.035)
  lines(c, '#fff3d460', 0.04)
  c.restore()
  return texture(canvas)
}

// ---- Signs, flag and sea ------------------------------------------------------
function sign(title, sub, bg, ink, w = 1024, h = 220) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  c.fillStyle = bg
  c.fillRect(0, 0, w, h)
  c.fillStyle = ink
  c.textAlign = 'center'
  c.font = `900 ${Math.round(h * 0.42)}px sans-serif`
  c.fillText(title, w / 2, h * 0.52, w - 40)
  c.font = `700 ${Math.round(h * 0.2)}px sans-serif`
  c.fillText(sub, w / 2, h * 0.86, w - 40)
  for (let j = 0; j < 1500; j++) {
    c.fillStyle = j % 2 ? '#ffffff14' : '#00000014'
    c.fillRect(Math.random() * w, Math.random() * h, Math.random() * 4, 2)
  }
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function Signs({ list }) {
  const maps = useMemo(() => list.map((s) => sign(...s.text)), [list])
  useEffect(() => () => maps.forEach((m) => m.dispose()), [maps])
  return list.map((s, i) => (
    <mesh key={i} position={s.at} rotation-y={s.turn || 0}>
      <planeGeometry args={s.size} />
      <meshBasicMaterial map={maps[i]} toneMapped={false} />
    </mesh>
  ))
}
const schoolSigns = [
  { text: ['राजकीय उच्चतर माध्यमिक विद्यालय', 'GOVT. MODEL SR. SEC. SCHOOL  •  EST. 1972', '#9b3b2e', '#fff3c4'], at: [0, 8.5, -12.33], size: [7, 1.5] },
  { text: ['शिक्षा ही शक्ति है', 'Education is strength', '#1f5f8b', '#ffffff'], at: [4.5, 0.55, 9.98], size: [2.8, 0.62], turn: Math.PI },
  { text: ['खेलो और पढ़ो', 'Play and learn', '#2f7a55', '#fff3c4'], at: [-5.5, 0.55, -9.98], size: [2.8, 0.62] },
]
const officeSigns = [
  { text: ['NOVA TECH PARK', 'Tower A  •  Innovation Campus', '#0d2a45', '#ffffff'], at: [0, 23.2, -15.24], size: [12, 2.4] },
  { text: ['CHAI & CODE', 'Café • Open 8 am – 9 pm', '#2a7fd4', '#ffffff'], at: [-13.96, 2.4, 0], size: [2.6, 0.55], turn: Math.PI / 2 },
  { text: ['VISITOR PARKING', 'Bays 1–40', '#24303c', '#f2c84b'], at: [0, 2.6, 19.9], size: [4, 0.8], turn: Math.PI },
]
const beachSigns = [
  { text: ['SAGAR BEACH', 'Swim only between the flags', '#0f6c8c', '#ffffff'], at: [0, 2.6, 10.7], size: [5, 1], turn: Math.PI },
  { text: ['BHEL HOUSE', 'Bhel • Pani puri • Bhutta', '#e8442e', '#fff3c4'], at: [-13.68, 2.85, -6], size: [3.6, 0.5], turn: Math.PI / 2 },
  { text: ['NARIYAL PAANI', 'Fresh coconut water ₹40', '#2a7fd4', '#ffffff'], at: [-13.68, 2.85, 1], size: [3.6, 0.5], turn: Math.PI / 2 },
  { text: ['GOLA & KULFI', 'Ice cold • Rose • Kala khatta', '#f2b51d', '#2b3440'], at: [-13.68, 2.85, 8], size: [3.6, 0.5], turn: Math.PI / 2 },
]
// The tricolour on the school flag pole, rippling in the breeze.
function Flag() {
  const ref = useRef()
  const geo = useMemo(() => new T.PlaneGeometry(1.5, 1, 16, 4), [])
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 300
    canvas.height = 200
    const c = canvas.getContext('2d')
    ;['#ff9933', '#ffffff', '#138808'].forEach((col, i) => {
      c.fillStyle = col
      c.fillRect(0, (i * 200) / 3, 300, 200 / 3 + 1)
    })
    c.strokeStyle = '#000080'
    c.lineWidth = 3
    c.beginPath()
    c.arc(150, 100, 27, 0, 7)
    c.stroke()
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      c.beginPath()
      c.moveTo(150, 100)
      c.lineTo(150 + Math.cos(a) * 27, 100 + Math.sin(a) * 27)
      c.lineWidth = 1.2
      c.stroke()
    }
    const t = new T.CanvasTexture(canvas)
    t.colorSpace = T.SRGBColorSpace
    return t
  }, [])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo])
  useEffect(() => () => (geo.dispose(), map.dispose()), [geo, map])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime,
      pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] + 0.75
      pos.setZ(i, Math.sin(x * 4 - t * 5) * 0.08 * x)
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  })
  return (
    <mesh ref={ref} geometry={geo} position={[-11.85, 8.9, -11.6]}>
      <meshLambertMaterial map={map} side={T.DoubleSide} />
    </mesh>
  )
}
const seaVertex = `
varying vec3 w; uniform float time;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  float d=max(0.,-12.2-p.z);
  p.y+=(sin(p.x*.35+time*1.3)*.07+sin(p.z*.55-time*1.6)*.06)*smoothstep(0.,5.,d);
  w=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const seaFragment = `
varying vec3 w; uniform float time; uniform vec3 sunPos,fogColor;
void main(){
  float d=-12.2-w.z;
  float surge=sin(time*.5)*.55+sin(time*.23)*.25;
  float edge=d-surge*.6;
  if(edge<-.6) discard;
  vec3 shallow=vec3(.36,.74,.72),deep=vec3(.08,.27,.45);
  vec3 col=mix(shallow,deep,smoothstep(1.,38.,d));
  vec3 n=normalize(vec3(sin(w.x*2.7+time*1.9)*.09+sin(w.x*.8-time)*.05,1.,cos(w.z*2.3-time*1.5)*.09));
  vec3 v=normalize(cameraPosition-w);
  float spec=pow(max(dot(reflect(-v,n),normalize(sunPos)),0.),90.);
  col+=vec3(1.,.72,.42)*spec*1.6;
  col=mix(col,vec3(.95,.72,.6),pow(1.-max(v.y,0.),5.)*.35);
  // Foam where the waves break and on two rolling crests.
  float wave=fract(time*.09);
  float crest=exp(-pow((d-(1.+wave*9.))*1.6,2.))*(1.-wave)*.55;
  float shore=exp(-pow(edge*2.4,2.));
  float lace=.55+.45*sin(w.x*3.1+time*.8)*sin(w.x*1.3-time*.5);
  col=mix(col,vec3(.97,.97,.94),clamp((shore*.95+crest)*lace,0.,1.));
  float alpha=smoothstep(-.6,.05,edge);
  float far=smoothstep(26.,92.,length(w-cameraPosition));
  col=mix(col,fogColor,far);
  gl_FragColor=vec4(col,alpha);
  #include <colorspace_fragment>
}`
function Sea({ theme }) {
  const uniforms = useMemo(
    () => ({
      time: { value: 0 },
      sunPos: { value: new T.Vector3(...theme.sun.position) },
      fogColor: { value: new T.Color(theme.fog[0]) },
    }),
    [theme],
  )
  const boats = useRef()
  const hulls = useMemo(() => {
    const { add, box, build } = builder()
    boatHull(add, box, 0, 0, 0, '#1f6fb2', '#f2b51d', 4.4, 'x')
    add('pole', '#6b4a2e', 0.4, 1.8, 0, 0.08, 2.6, 0.08)
    box('#f4efe2', 0.9, 2, 0, 1, 1.6, 0.03)
    return build()
  }, [])
  useEffect(() => () => hulls.dispose(), [hulls])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    uniforms.time.value = t
    boats.current?.children.forEach((b, i) => {
      b.position.y = -0.25 + Math.sin(t * 1.1 + i * 2) * 0.12
      b.rotation.z = Math.sin(t * 0.9 + i) * 0.06
      b.rotation.x = Math.sin(t * 0.7 + i * 1.7) * 0.04
    })
  })
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, -56]}>
        <planeGeometry args={[220, 88, 110, 44]} />
        <shaderMaterial vertexShader={seaVertex} fragmentShader={seaFragment} uniforms={uniforms} transparent fog={false} />
      </mesh>
      <group ref={boats}>
        {[
          [-14, -30, 0.4],
          [9, -42, -0.3],
          [26, -24, 1.2],
        ].map(([x, z, turn], i) => (
          <mesh key={i} geometry={hulls} position={[x, 0, z]} rotation-y={turn} castShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
        ))}
      </group>
    </>
  )
}
export const scenes = { school: schoolScene, office: officeScene, beach: beachScene }
export const grounds = { school: schoolGround, office: officeGround, beach: beachGround }
export function Extras({ arena, theme }) {
  if (arena === 'school')
    return (
      <>
        <Signs list={schoolSigns} />
        <Flag />
      </>
    )
  if (arena === 'office') return <Signs list={officeSigns} />
  if (arena === 'beach')
    return (
      <>
        <Signs list={beachSigns} />
        <Sea theme={theme} />
      </>
    )
  return null
}

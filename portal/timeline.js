// Seconds 0–9 follow the cloak from the valley, 9–11 arc around the face.
// Her eyes open in sunlight before the slow push into the night portrait.
export const EYES_OPEN = 11.21
export const TRANSFORMATION = 29.7
const hold = EYES_OPEN + TRANSFORMATION
export const DURATION = hold + 3.4
export const REVEAL = hold + 1.64
export const PERIOD = 26

const TAU = Math.PI * 2
const clamp = (x) => Math.min(1, Math.max(0, x))
export function ease(a, b, t) {
  const f = clamp((t - a) / (b - a))
  return clamp(f * f * f * (f * (f * 6 - 15) + 10))
}
const mix = (a, b, t) => a + (b - a) * t

// Camera on the loop. Every term is a whole harmonic of PERIOD, so the end of
// one cycle is the start of the next in position, direction and velocity.
export function orbit(tau) {
  const a = (TAU * tau) / PERIOD
  const angle = -0.095 + 0.118 * Math.sin(a) + 0.025 * Math.cos(a * 3)
  const range = 0.866 + 0.057 * Math.cos(a + 0.9) + 0.023 * Math.sin(3 * a)
  return {
    pos: [
      range * Math.sin(angle) + 0.002 * Math.cos(5 * a),
      1.624 + 0.026 * Math.sin(2 * a) + 0.003 * Math.cos(7 * a),
      0.057 + range * Math.cos(angle),
    ],
    look: [0.005 * Math.sin(2 * a), 1.578 + 0.006 * Math.sin(3 * a), 0.045],
    fov: 30.5 + 0.9 * Math.sin(2 * a + 1),
    roll: 0.012 * Math.sin(2 * a) + 0.004 * Math.cos(5 * a),
    focus: 0.012 * Math.sin(3 * a + 0.5),
  }
}

const loopStart = orbit(0),
  loopNext = orbit(0.01)
const loopVelocity = (k) =>
  loopNext[k].map
    ? loopNext[k].map((v, i) => (v - loopStart[k][i]) / 0.01)
    : (loopNext[k] - loopStart[k]) / 0.01

// [time, position, look-at, vertical fov, roll]
const keys = [
  [0, [-15.5, 2.7, -36], [-1.6, 0.4, 0], 40, 0],
  [2.6, [-8.8, 1.4, -21.5], [-0.8, 0.85, 0], 37, -0.012],
  [5.0, [-3.4, 1.52, -8.8], [0, 1.32, 0], 34, -0.006],
  [7.2, [-1.95, 1.6, -2.9], [0, 1.55, 0], 31, 0],
  [9.1, [-1.18, 1.65, -0.13], [0, 1.6, 0.015], 30, 0.008],
  [10.4, [-0.61, 1.568, 0.58], [0, 1.601, 0.026], 28, 0.019],
  // A low three-quarter portrait as she looks past the camera. Let the
  // lens drift up to eye level, then look down as she meets it.
  [11.7, [-0.46, 1.533, 0.71], [0, 1.605, 0.048], 27, 0.02],
  [15.3, [-0.384, 1.546, 0.707], [0, 1.61, 0.049], 26.8, 0.014],
  [20.8, [-0.294, 1.588, 0.674], [0, 1.614, 0.053], 26.5, 0.006],
  [25.7, [-0.19, 1.626, 0.645], [0, 1.61, 0.056], 26.2, -0.008],
  [30.4, [-0.087, 1.668, 0.601], [0, 1.611, 0.061], 26, -0.015],
  [34.1, [-0.012, 1.685, 0.587], [0, 1.608, 0.058], 25.9, -0.014],
  [38.4, [0.066, 1.704, 0.611], [0, 1.602, 0.056], 26, -0.008],
  [hold, [0.081, 1.697, 0.641], [0, 1.597, 0.056], 26.5, -0.005],
  [DURATION, loopStart.pos, loopStart.look, loopStart.fov, loopStart.roll],
]

// Hermite through the keys with tangents from neighbours, scaled by time, so
// speed is continuous even where keys are unevenly spaced.
function tangent(i, k) {
  if (i === keys.length - 1) {
    const v = loopVelocity(k === 1 ? 'pos' : k === 2 ? 'look' : k === 3 ? 'fov' : 'roll')
    return v
  }
  const a = keys[Math.max(0, i - 1)],
    b = keys[Math.min(keys.length - 1, i + 1)]
  const dt = b[0] - a[0]
  const scale = i === 0 ? 0.5 : 1
  return Array.isArray(a[k]) ? a[k].map((v, j) => ((b[k][j] - v) / dt) * scale) : ((b[k] - a[k]) / dt) * scale
}
function hermite(p0, m0, p1, m1, s, dt) {
  const s2 = s * s,
    s3 = s2 * s
  return (
    (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * dt * m0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * dt * m1
  )
}
function track(t, k) {
  let i = 0
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++
  const a = keys[i],
    b = keys[i + 1],
    dt = b[0] - a[0]
  const s = clamp((t - a[0]) / dt)
  const ma = tangent(i, k),
    mb = tangent(i + 1, k)
  return Array.isArray(a[k])
    ? a[k].map((v, j) => hermite(v, ma[j], b[k][j], mb[j], s, dt))
    : hermite(a[k], ma, b[k], mb, s, dt)
}

const beat = (start, peak, release, end, t) => ease(start, peak, t) * (1 - ease(release, end, t))

function eyelids(t) {
  if (t < EYES_OPEN) return 1 - ease(10.36, EYES_OPEN, t)
  if (t < DURATION) {
    // A startled blink, a slow wince, then one last blink before the stare.
    return (
      beat(16.55, 16.7, 16.76, 17.03, t) +
      beat(25.68, 25.94, 26.04, 26.46, t) +
      beat(30.24, 30.38, 30.44, 30.73, t)
    )
  }
  const phase = (t - DURATION) % 19.3
  for (const start of [2.65, 7.24, 7.68, 13.78, 17.5]) {
    const age = phase - start
    if (age >= 0 && age <= 0.255) return beat(0, 0.094, 0.11, 0.255, age)
  }
  return 0
}

// Independent muscle groups overlap. The smile disappears before the brows
// draw together, and the jaw tightens before the chin comes down.
function performanceAt(t, camera, settle, drift) {
  const smile = beat(9, 11.65, 13.15, 16.9, t)
  const question = beat(13.46, 16.96, 17.7, 21.33, t)
  const shock = beat(17.58, 20.65, 21.55, 24.87, t)
  const pain = beat(20.9, 25.42, 26.6, 32.44, t)
  const anger = beat(28.6, 33.75, 35.08, 39.65, t)
  const change = ease(24.5, 37.85, t)
  const resolve =
    0.015 +
    0.15 * question +
    0.09 * shock +
    0.13 * pain +
    0.96 * ease(27, 34.82, t) -
    0.097 * settle +
    0.06 * drift
  const flinch = beat(21.2, 21.98, 22.14, 23.82, t)
  const lift =
    -0.116 * ease(7.2, 11.24, t) +
    0.088 * ease(13.7, 22, t) -
    0.044 * flinch +
    0.134 * ease(21.6, 27.4, t) -
    0.058 * ease(27.6, 31.32, t) +
    0.104 * ease(31.72, 39.9, t) -
    0.098 * settle
  const turn =
    -0.159 * ease(7.45, 11.2, t) +
    0.073 * ease(14, 21, t) -
    0.047 * pain +
    0.082 * change +
    settle * (-0.116 + 0.045 * Math.sin(0.41 * t))
  const cant =
    -0.119 * ease(7.8, 11.8, t) - 0.059 * question + 0.09 * ease(17.5, 23, t) + 0.088 * pain + 0.02 * change
  const gazeLock = ease(28, 32, t)
  const yaw = Math.atan2(camera.pos[0], camera.pos[2] - 0.073) - turn
  const pitch = Math.atan2(1.63 - camera.pos[1], camera.pos[2] - 0.073) - lift
  const search =
    0.067 -
    0.171 * ease(15.3, 16.48, t) +
    0.136 * ease(18, 18.55, t) -
    0.187 * ease(20.22, 21.27, t) +
    0.11 * pain
  return {
    turn,
    lift,
    cant,
    resolve,
    blink: eyelids(t),
    smile,
    question,
    shock,
    pain,
    anger,
    hurt: 0.64 * shock + 0.6 * pain,
    jaw: 0.94 * shock + 0.06 * pain + 0.17 * anger,
    snarl: 0.72 * anger + 0.27 * change - 0.12 * settle,
    look: {
      yaw: mix(search, yaw * 0.67, gazeLock),
      pitch: mix(-0.068 + 0.07 * question + 0.045 * shock + 0.177 * pain, pitch * 0.42, gazeLock),
    },
  }
}

function lightning(t) {
  // Widely separated single strikes with a short attack and diffuse afterglow.
  for (const [index, [at, power, side]] of [
    [21.86, 0.65, -1],
    [29.32, 0.82, 1],
    [37.9, 1, -1],
  ].entries()) {
    const age = t - at
    if (age >= 0 && age < 0.89)
      return {
        power: power * beat(0, 0.108, 0.115, 0.89, age) * Math.exp(-2.95 * Math.max(0, age - 0.115)),
        side,
        index,
      }
  }
  return { power: 0, side: 0 }
}

export function direct(t) {
  const idle = t >= DURATION
  const settle = ease(hold, DURATION, t)
  const camera = idle
    ? orbit(t - DURATION)
    : {
        pos: track(t, 1),
        look: track(t, 2),
        fov: track(t, 3),
        roll: track(t, 4),
        focus: settle * orbit(t - DURATION).focus,
      }
  const slow = ease(9.45, 10.6, t) * (1 - ease(hold - 0.75, hold + 1.45, t))
  const night = 0.48 * ease(12.7, 26.4, t) + 0.52 * ease(22, 39.6, t)
  const pulse = Math.exp(-(((t - hold) / 0.62) ** 2))
  const drift = settle * (0.52 * Math.sin(t * 0.91) + 0.48 * Math.cos(t * 0.38))
  const gust = beat(9, 11.4, 13.6, 21, t) + 0.58 * beat(25, 32, 35, 39, t) + pulse
  return {
    ...performanceAt(t, camera, settle, drift),
    t,
    idle,
    camera,
    night,
    settle,
    gust,
    frameRight: 0.154 * ease(8.8, 11.8, t) * (1 - ease(12, 36, t)),
    lightning: lightning(t),
    shadow: ease(14, 28, t) * (1 - settle),
    scale: {
      actor: 1 - 0.72 * slow,
      cloth: 1 - 0.62 * slow,
      strands: 1 - 0.82 * slow,
      particles: 1 - 0.93 * slow,
      fog: 1 - 0.86 * slow,
      sky: 1 - 0.79 * slow,
    },
    wind: 4.6 + 4 * gust + 5 * pulse + 1.1 * drift,
    impulse: pulse,
    sun: mix(0.89, 0.013, night),
    breakthrough: 0.58 * (1 - night),
    warmth: 0.89 * (1 - night),
    rays: 0.63 * (1 - night),
    exposure: (0.58 + 0.42 * ease(0, 1.64, t)) * mix(0.96, 0.89, night),
    temperature: mix(0.38, -0.86, night),
    saturation: mix(0.91, 0.75, night),
    bloom: 0.065 + 0.024 * pulse,
    aberration: 0.032 + 0.07 * pulse,
    blur: 0.36 * ease(6, 8, t) * (1 - ease(9.8, 11.2, t)) + 0.19 * pulse,
    flare: 0.32 * (1 - night),
    bars: 1 - ease(hold - 0.75, DURATION, t),
    ambient: mix(0.32, 0.086, night),
    fogLight: mix(0.93, 0.182, night),
    contrast: 1.011,
    key: ease(5, 8.2, t) * mix(1.31, 2.36, night) * (1 + 0.039 * drift),
    keyWarm: 1 - night,
    focus: camera.focus + 7 * (1 - ease(3.4, 5.85, t)),
    aperture: 0.004 + 0.005 * ease(4, 8, t) + 0.004 * slow,
  }
}

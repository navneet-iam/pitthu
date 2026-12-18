// Every sound is synthesised in the browser. No audio files are downloaded.
let ctx, master, sfx, noiseBuffer, ambience
const listener = { x: 0, z: 0, yaw: 0 }
const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export function unlock() {
  if (typeof AudioContext === 'undefined') return
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' })
    master = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 6
    master.connect(limiter).connect(ctx.destination)
    sfx = ctx.createGain()
    sfx.connect(master)
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    volume(localStorage.sound !== 'off')
    // Render the music loop in the background so it is ready by kick-off.
    setTimeout(() => (rendered ??= render().catch(() => (rendered = null))), 400)
  }
  if (ctx.state !== 'running') ctx.resume()
}
export function volume(on) {
  localStorage.sound = on ? 'on' : 'off'
  if (master) master.gain.value = on ? 0.42 : 0
}
const live = () => ctx && !document.hidden && master.gain.value > 0 && ctx.state === 'running'
export function setListener(x, z, yaw) {
  listener.x = x
  listener.z = z
  listener.yaw = yaw
}
// Quieter with distance and panned by where the sound is relative to the camera.
function spot(at, boost = 1) {
  if (!at) return sfx
  const dx = at.x - listener.x,
    dz = at.z - listener.z,
    d = Math.hypot(dx, dz)
  const gain = ctx.createGain(),
    pan = ctx.createStereoPanner()
  gain.gain.value = boost / (1 + d * 0.085)
  pan.pan.value = d < 0.5 ? 0 : clamp(((dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw)) / d) * 0.75, -1, 1)
  gain.connect(pan).connect(sfx)
  return gain
}
function tone(f, end, duration, delay = 0, wave = 'sine', gain = 0.48, output = sfx, attack = 0.012) {
  const osc = ctx.createOscillator(),
    env = ctx.createGain(),
    start = ctx.currentTime + delay
  osc.type = wave
  osc.frequency.setValueAtTime(f, start)
  if (end !== f) osc.frequency.exponentialRampToValueAtTime(end, start + duration)
  env.gain.setValueAtTime(0.0001, start)
  env.gain.linearRampToValueAtTime(gain, start + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(env).connect(output)
  osc.start(start)
  osc.stop(start + duration + 0.02)
  return osc
}
function noise(duration, delay = 0, type = 'bandpass', f = 1000, q = 1, gain = 0.4, output = sfx, f2 = f, attack = 0.004) {
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    env = ctx.createGain(),
    start = ctx.currentTime + delay
  src.buffer = noiseBuffer
  // Loop so bursts longer than the two-second buffer don't cut off early.
  src.loop = true
  filter.type = type
  filter.Q.value = q
  filter.frequency.setValueAtTime(f, start)
  if (f2 !== f) filter.frequency.exponentialRampToValueAtTime(f2, start + duration)
  env.gain.setValueAtTime(0.0001, start)
  env.gain.linearRampToValueAtTime(gain, start + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  src.connect(filter).connect(env).connect(output)
  src.start(start, Math.random() * 1.5)
  src.stop(start + duration + 0.02)
}
function clack(delay, out, gain = 0.5) {
  const f = 1700 + Math.random() * 2300
  noise(0.05 + Math.random() * 0.03, delay, 'bandpass', f, 9, gain, out)
  tone(f * 0.62, f * 0.55, 0.045, delay, 'sine', gain * 0.5, out, 0.002)
}
function whistle(delay, length) {
  const osc = ctx.createOscillator(),
    lfo = ctx.createOscillator(),
    depth = ctx.createGain(),
    env = ctx.createGain(),
    t = ctx.currentTime + delay
  osc.frequency.value = 2850
  lfo.frequency.value = 31
  depth.gain.value = 140
  lfo.connect(depth).connect(osc.frequency)
  env.gain.setValueAtTime(0.0001, t)
  env.gain.linearRampToValueAtTime(0.16, t + 0.02)
  env.gain.setValueAtTime(0.16, t + length - 0.04)
  env.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(env).connect(sfx)
  osc.start(t)
  lfo.start(t)
  osc.stop(t + length + 0.02)
  lfo.stop(t + length + 0.02)
  noise(length, delay, 'bandpass', 2900, 4, 0.05)
}
// A short reedy shehnai phrase for wins and losses.
function shehnai(notes, step = 0.16) {
  notes.forEach((n, i) => {
    const t = ctx.currentTime + i * step,
      f = 293.66 * 2 ** (n / 12),
      osc = ctx.createOscillator(),
      vib = ctx.createOscillator(),
      depth = ctx.createGain(),
      band = ctx.createBiquadFilter(),
      env = ctx.createGain()
    const length = i === notes.length - 1 ? step * 4 : step * 1.1
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(f * 0.97, t)
    osc.frequency.linearRampToValueAtTime(f, t + 0.04)
    vib.frequency.value = 6
    depth.gain.value = f * 0.012
    vib.connect(depth).connect(osc.frequency)
    band.type = 'bandpass'
    band.frequency.value = 1300
    band.Q.value = 1.4
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(0.22, t + 0.025)
    env.gain.setValueAtTime(0.2, t + length * 0.7)
    env.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(band).connect(env).connect(sfx)
    for (const o of [osc, vib]) {
      o.start(t)
      o.stop(t + length + 0.03)
    }
  })
}
export function sound(type, at, index = 0) {
  if (!live()) return
  const out = spot(at)
  switch (type) {
    case 'tap':
      return tone(900, 620, 0.05, 0, 'triangle', 0.18)
    case 'tick':
      return tone(880, 880, 0.12, 0, 'triangle', 0.25)
    case 'stretch':
      noise(0.55, 0, 'bandpass', 260, 7, 0.13, sfx, 1100, 0.25)
      return tone(95, 160, 0.5, 0, 'sawtooth', 0.025, sfx, 0.3)
    case 'throw':
      noise(0.3, 0, 'bandpass', 500, 2.2, 0.55, out, 2600, 0.05)
      return say([{ v: 'u', d: 0.08, p: 1.25, h: 1 }], index, at, 0.5)
    case 'bounce':
      tone(150, 52, 0.13, 0, 'sine', 0.7, out, 0.003)
      return noise(0.05, 0, 'lowpass', 900, 0.7, 0.35, out)
    case 'catch':
      noise(0.05, 0, 'highpass', 1500, 0.7, 0.4, out)
      return tone(320, 180, 0.08, 0, 'sine', 0.4, out, 0.003)
    case 'pickup':
      clack(0, out, 0.35)
      tone(660, 660, 0.18, 0.03, 'sine', 0.22, sfx)
      return tone(990, 990, 0.26, 0.11, 'sine', 0.2, sfx)
    case 'place':
      clack(0, out, 0.6)
      clack(0.05, out, 0.3)
      ;[660, 880, 1175].forEach((f, i) => tone(f, f, 0.3, 0.06 + i * 0.07, 'sine', 0.18, sfx))
      return
    case 'smash':
      tone(120, 45, 0.3, 0, 'sine', 0.8, out, 0.003)
      for (let i = 0; i < 11; i++) clack(Math.random() * 0.5 + i * 0.012, out, 0.55 - i * 0.03)
      return
    case 'hit':
      tone(110, 40, 0.26, 0, 'sine', 0.9, out, 0.002)
      return noise(0.09, 0, 'bandpass', 1300, 1, 0.6, out)
    case 'miss':
      tone(392, 330, 0.25, 0, 'triangle', 0.3)
      return tone(330, 247, 0.5, 0.22, 'triangle', 0.3)
    case 'start':
      whistle(0, 0.24)
      return whistle(0.3, 0.62)
    case 'jump':
      noise(0.16, 0, 'bandpass', 700, 1.5, 0.15, out, 1800)
      return say([{ v: 'u', d: 0.07, p: 1.3, h: 1 }], index, at, 0.35)
    case 'land':
      tone(95, 50, 0.14, 0, 'sine', 0.6, out, 0.003)
      return noise(0.12, 0, 'lowpass', 600, 0.8, 0.4, out)
    case 'win':
      shehnai([0, 4, 7, 9, 7, 12, 11, 12])
      return
    case 'lost':
      shehnai([7, 5, 4, 2, 0, -1, 0], 0.2)
      return
    case 'bird':
      tone(1900, 2550, 0.14, 0, 'sine', 0.05)
      return tone(2500, 1800, 0.16, 0.17, 'sine', 0.04)
  }
}

// Formant voice. A buzzing source passes through three vowel resonances, so
// every player can shout in their own pitch with no recordings.
const VOWELS = { a: [730, 1090, 2440], e: [530, 1840, 2480], i: [300, 2250, 3000], o: [570, 840, 2410], u: [320, 870, 2240] }
const PITCH = [150, 118, 196, 136, 172, 212, 126, 162]
function say(parts, index, at, loud = 1) {
  if (!live()) return
  const base = PITCH[(index < 0 ? 0 : index) % 8],
    t0 = ctx.currentTime + 0.01
  const src = ctx.createOscillator(),
    vib = ctx.createOscillator(),
    depth = ctx.createGain(),
    env = ctx.createGain(),
    out = spot(at, loud)
  src.type = 'sawtooth'
  vib.frequency.value = 5.5
  depth.gain.value = base * 0.025
  vib.connect(depth).connect(src.frequency)
  const filters = [1, 0.55, 0.28].map((g) => {
    const f = ctx.createBiquadFilter(),
      level = ctx.createGain()
    f.type = 'bandpass'
    f.Q.value = 7
    level.gain.value = g * 2.4
    src.connect(f).connect(level).connect(env)
    return f
  })
  env.connect(out)
  env.gain.setValueAtTime(0.0001, t0)
  let t = t0
  for (const part of parts) {
    const [f1, f2, f3] = VOWELS[part.v],
      d = part.d,
      p = part.p || 1
    if (part.h) noise(0.05, t - ctx.currentTime, 'bandpass', part.h === 2 ? 3600 : 1500, 1, 0.12 * loud, out)
    t += part.h ? 0.035 : 0
    src.frequency.setValueAtTime(base * p, t)
    src.frequency.linearRampToValueAtTime(base * (part.to || p), t + d)
    filters.forEach((f, k) => f.frequency.setValueAtTime([f1, f2, f3][k], t))
    if (part.next) filters.forEach((f, k) => f.frequency.linearRampToValueAtTime(VOWELS[part.next][k], t + d))
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(0.3, t + 0.025)
    env.gain.setValueAtTime(0.27, t + d - 0.03)
    env.gain.linearRampToValueAtTime(0.0001, t + d)
    t += d + (part.gap || 0)
  }
  src.start(t0)
  vib.start(t0)
  src.stop(t + 0.05)
  vib.stop(t + 0.05)
}
function claps(n, delay = 0) {
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) noise(0.06 + k * 0.02, delay + i * 0.24 + k * 0.009, 'bandpass', 1250, 0.9, 0.42 - k * 0.1)
}
export function voice(type, index, at) {
  if (!live()) return
  switch (type) {
    case 'shout':
      return say([{ v: 'o', d: 0.15, p: 1.05, to: 1.3, next: 'e' }, { v: 'e', d: 0.3, p: 1.32, to: 1.0, next: 'i' }], index, at, 1.3)
    case 'wave':
      return say([{ v: 'e', d: 0.13, p: 1.15, h: 1 }, { v: 'u', d: 0.08, p: 1.2, next: 'o' }, { v: 'o', d: 0.28, p: 1.28, to: 0.98 }], index, at)
    case 'dance':
      for (let i = 0; i < 8; i++) {
        tone(i % 2 ? 180 : 72, i % 2 ? 140 : 52, 0.2, i * 0.19, 'sine', i % 2 ? 0.35 : 0.8, spot(at), 0.003)
        noise(0.04, i * 0.19 + 0.095, 'bandpass', 2400, 3, 0.12, spot(at))
      }
      return say(
        [{ v: 'a', d: 0.13, p: 1.15, gap: 0.02 }, { v: 'e', d: 0.17, p: 1.3, gap: 0.08 }, { v: 'a', d: 0.13, p: 1.2, gap: 0.02 }, { v: 'e', d: 0.36, p: 1.4, to: 1.1 }],
        index,
        at,
        1.1,
      )
    case 'taunt':
      return say(
        [{ v: 'a', d: 0.12, p: 1.35, to: 1.2, h: 1, gap: 0.06 }, { v: 'a', d: 0.12, p: 1.3, to: 1.15, h: 1, gap: 0.06 }, { v: 'a', d: 0.2, p: 1.25, to: 1.0, h: 1 }],
        index,
        at,
      )
    case 'clap':
      claps(4)
      return say([{ v: 'a', d: 0.1, p: 1.15, h: 2 }, { v: 'a', d: 0.3, p: 1.3, to: 1.05, h: 1 }], index, at, 0.9)
    case 'namaste':
      ;[1180, 3010, 4950].forEach((f, i) => tone(f, f, 1.6 - i * 0.4, 0, 'sine', 0.12 - i * 0.03, spot(at), 0.002))
      return say([{ v: 'a', d: 0.12, p: 1.05 }, { v: 'a', d: 0.13, p: 1.1, gap: 0.02 }, { v: 'e', d: 0.28, p: 1.15, to: 0.95, h: 2 }], index, at, 0.8)
    case 'ouch':
      return say([{ v: 'a', d: 0.42, p: 1.6, to: 0.85, next: 'o' }], index, at, 1.2)
  }
}
// Spectator roar: two bands of noise that swell and fade, plus a few whoops.
export function crowd(level = 1) {
  if (!live()) return
  noise(1.6, 0, 'bandpass', 850, 0.8, 0.22 * level, sfx, 1100, 0.22)
  noise(1.3, 0.05, 'bandpass', 2300, 1.4, 0.09 * level, sfx, 2600, 0.18)
  for (let i = 0; i < 3 * level; i++) {
    const f = 520 + Math.random() * 380,
      d = 0.1 + Math.random() * 0.35
    tone(f, f * 1.5, 0.45, d, 'triangle', 0.035 * level, sfx, 0.08)
  }
}

// A bed of filtered noise plus occasional sounds that place the arena: the
// lane's traffic, a school bell, an office campus, or waves and gulls.
function bell(at, strikes = 6) {
  for (let i = 0; i < strikes; i++)
    [880, 1320, 2290, 3110].forEach((f, k) => tone(f, f * 0.998, 1.1, i * 0.42, 'sine', 0.05 / (k + 1), at, 0.002))
}
function gull(at) {
  for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
    tone(1650, 980, 0.32, i * 0.38, 'sawtooth', 0.022, at, 0.02)
    tone(2300, 1500, 0.3, i * 0.38, 'triangle', 0.02, at, 0.02)
  }
}
const scapes = {
  gully: {
    bed: [['lowpass', 220, 0.11]],
    events: [
      () => {
        const far = spot({ x: (Math.random() - 0.5) * 50, z: Math.random() < 0.5 ? -26 : 26 }, 0.6)
        for (const d of [0, 0.22]) {
          tone(415, 415, 0.17, d, 'square', 0.06, far)
          tone(470, 470, 0.17, d, 'square', 0.04, far)
        }
      },
      () => {
        const far = spot({ x: 20, z: (Math.random() - 0.5) * 30 }, 0.7)
        for (const d of [0, 0.3]) [2100, 2690, 5350].forEach((f, i) => tone(f, f, 0.5, d, 'sine', 0.05 - i * 0.012, far, 0.002))
      },
      () => {
        const far = spot({ x: (Math.random() - 0.5) * 30, z: -20 }, 0.8)
        for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
          tone(560, 430, 0.24, i * 0.36, 'sawtooth', 0.035, far, 0.02)
          noise(0.2, i * 0.36, 'bandpass', 1500, 3, 0.05, far)
        }
      },
      () => sound('bird'),
    ],
  },
  school: {
    // Distant chatter from the classrooms and a little traffic.
    bed: [
      ['bandpass', 900, 0.035, 1.4],
      ['lowpass', 180, 0.05],
    ],
    events: [
      () => bell(spot({ x: -4.8, z: -14 }, 0.9), 5 + Math.floor(Math.random() * 4)),
      () => {
        const far = spot({ x: 18, z: (Math.random() - 0.5) * 20 }, 0.7)
        for (const d of [0, 0.3]) [2100, 2690, 5350].forEach((f, i) => tone(f, f, 0.5, d, 'sine', 0.05 - i * 0.012, far, 0.002))
      },
      () => crowd(0.35),
      () => sound('bird'),
      () => sound('bird'),
    ],
  },
  office: {
    // Air handling hum, a soft car horn in the car park, a lift chime.
    bed: [
      ['lowpass', 140, 0.08],
      ['bandpass', 2400, 0.012, 0.8],
    ],
    events: [
      () => {
        const far = spot({ x: (Math.random() - 0.5) * 30, z: 18 }, 0.7)
        tone(392, 392, 0.22, 0, 'square', 0.035, far)
        tone(494, 494, 0.22, 0, 'square', 0.025, far)
      },
      () => {
        const far = spot({ x: 0, z: -16 }, 0.8)
        tone(1318, 1318, 0.9, 0, 'sine', 0.05, far, 0.004)
        tone(1046, 1046, 1.1, 0.28, 'sine', 0.05, far, 0.004)
      },
      () => {
        const far = spot({ x: -14, z: (Math.random() - 0.5) * 12 }, 0.8)
        for (let i = 0; i < 3; i++) noise(0.05, i * 0.11, 'bandpass', 3200, 6, 0.06, far)
      },
      () => sound('bird'),
    ],
  },
  beach: {
    // Surf: low noise that swells and falls with the waves.
    bed: [
      ['lowpass', 520, 0.09, 0.7, 0.085],
      ['highpass', 3800, 0.012],
    ],
    events: [
      () => gull(spot({ x: (Math.random() - 0.5) * 30, z: -14 - Math.random() * 10 }, 0.9)),
      () => gull(spot({ x: (Math.random() - 0.5) * 30, z: -8 }, 0.9)),
      () => noise(2.6, 0, 'lowpass', 1500, 0.7, 0.14, spot({ x: (Math.random() - 0.5) * 20, z: -14 }, 1), 280, 0.7),
      () => {
        const far = spot({ x: -14, z: (Math.random() - 0.5) * 14 }, 0.8)
        for (let i = 0; i < 6; i++) tone(2637, 2637, 0.12, i * 0.09, 'sine', 0.03, far, 0.002)
      },
    ],
  },
}
export function ambient(active, arena = 'gully') {
  if (ambience) {
    clearTimeout(ambience.timer)
    ambience.stop()
    ambience = null
  }
  if (!active || !ctx) return
  const scape = scapes[arena] || scapes.gully
  const sources = scape.bed.map(([type, f, level, q = 1, swell = 0]) => {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = noiseBuffer
    src.loop = true
    filter.type = type
    filter.frequency.value = f
    filter.Q.value = q
    gain.gain.value = level
    src.connect(filter).connect(gain).connect(sfx)
    src.start()
    let lfo
    if (swell) {
      lfo = ctx.createOscillator()
      const depth = ctx.createGain()
      lfo.frequency.value = 0.11
      depth.gain.value = swell
      lfo.connect(depth).connect(gain.gain)
      lfo.start()
    }
    return () => {
      src.stop()
      lfo?.stop()
    }
  })
  const next = () => {
    if (live()) scape.events[Math.floor(Math.random() * scape.events.length)]()
    ambience.timer = setTimeout(next, 4500 + Math.random() * 7000)
  }
  ambience = { stop: () => sources.forEach((stop) => stop()), timer: setTimeout(next, 2500) }
}

// ---- Background music --------------------------------------------------
// The loop is rendered once in an OfflineAudioContext: tanpura drone,
// dholak keherwa, ghungroo, plucked sitar melody, then a bansuri answer.
const SA = 293.66,
  BPM = 98
const S = 0, R = 2, G = 4, M = 5, P = 7, D = 9, N = 10, S2 = 12, R2 = 14, G2 = 16
const sitar = [
  [[G, 1], [M, 1], [P, 2], [P, 1], [D, 1], [P, 1], [M, 1]],
  [[G, 1], [R, 1], [G, 2], [R, 1], [S, 1], [R, 2]],
  [[G, 1], [M, 1], [P, 2], [D, 1], [N, 1], [D, 1], [P, 1]],
  [[M, 1], [G, 1], [R, 1], [G, 1], [S, 4]],
  [[G, 1], [M, 1], [P, 2], [P, 1], [D, 1], [P, 1], [M, 1]],
  [[G, 1], [R, 1], [G, 2], [M, 1], [P, 1], [D, 2]],
  [[S2, 1], [N, 1], [D, 1], [P, 1], [M, 1], [G, 1], [R, 1], [G, 1]],
  [[M, 1], [G, 1], [R, 1], [N - 12, 1], [S, 4]],
]
const flute = [
  [[S2, 3], [N, 1], [D, 2], [P, 2]],
  [[D, 1], [N, 1], [S2, 2], [R2, 2], [S2, 2]],
  [[G2, 2], [R2, 1], [S2, 1], [N, 2], [D, 2]],
  [[P, 1], [D, 1], [N, 1], [D, 1], [P, 4]],
  [[S2, 3], [N, 1], [D, 2], [P, 2]],
  [[D, 1], [N, 1], [S2, 2], [R2, 2], [G2, 2]],
  [[G2, 2], [R2, 2], [S2, 2], [N, 1], [D, 1]],
  [[P, 2], [M, 1], [G, 1], [S, 4]],
]
function karplus(rate, f, seconds, damp, bright, buzz = 0) {
  const n = Math.floor(rate * seconds),
    out = new Float32Array(n),
    size = Math.max(2, Math.round(rate / f)),
    line = new Float32Array(size)
  let last = 0
  for (let i = 0; i < size; i++) {
    last += (Math.random() * 2 - 1 - last) * bright
    line[i] = last
  }
  for (let i = 0, j = 0; i < n; i++) {
    const a = line[j],
      b = line[(j + 1) % size]
    line[j] = (a + b) * 0.5 * damp
    // A touch of asymmetric clipping imitates the sitar bridge buzz.
    out[i] = a + buzz * (a > 0 ? a * a : 0)
    j = (j + 1) % size
  }
  for (let i = 0; i < 64; i++) out[i] *= i / 64
  return out
}
async function render() {
  const rate = 32000,
    beat = 60 / BPM,
    eighth = beat / 2,
    bars = 16,
    length = bars * 4 * beat
  const off = new OfflineAudioContext(2, Math.ceil(rate * length), rate)
  const mix = off.createGain()
  mix.gain.value = 0.85
  mix.connect(off.destination)
  // Small room reverb from decaying noise.
  const verb = off.createConvolver(),
    ir = off.createBuffer(2, rate * 1.6, rate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2
  }
  verb.buffer = ir
  const wet = off.createGain()
  wet.gain.value = 0.22
  verb.connect(wet).connect(mix)
  const white = off.createBuffer(1, rate, rate)
  white.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))
  const cache = new Map()
  function pluck(f, t, gain, pan = 0, opts = [0.996, 0.6, 0.35], seconds = 1.8, send = 0.5) {
    const key = f.toFixed(2) + opts.join()
    if (!cache.has(key)) {
      const b = off.createBuffer(1, Math.floor(rate * seconds), rate)
      b.copyToChannel(karplus(rate, f, seconds, ...opts), 0)
      cache.set(key, b)
    }
    const src = off.createBufferSource(),
      g = off.createGain(),
      p = off.createStereoPanner()
    src.buffer = cache.get(key)
    g.gain.value = gain
    p.pan.value = pan
    src.connect(g).connect(p).connect(mix)
    if (send) {
      const s = off.createGain()
      s.gain.value = send
      g.connect(s).connect(verb)
    }
    src.start(t)
  }
  function drum(t, f, to, decay, gain, pan = 0, wave = 'sine') {
    const o = off.createOscillator(),
      g = off.createGain(),
      p = off.createStereoPanner()
    o.type = wave
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(to, t + decay)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    p.pan.value = pan
    o.connect(g).connect(p).connect(mix)
    o.start(t)
    o.stop(t + decay + 0.02)
  }
  function hiss(t, decay, f, gain, pan = 0, type = 'highpass', q = 0.7) {
    const s = off.createBufferSource(),
      fl = off.createBiquadFilter(),
      g = off.createGain(),
      p = off.createStereoPanner()
    s.buffer = white
    fl.type = type
    fl.frequency.value = f
    fl.Q.value = q
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    p.pan.value = pan
    s.connect(fl).connect(g).connect(p).connect(mix)
    s.start(t, Math.random() * 0.5)
    s.stop(t + decay + 0.02)
  }
  // Tabla-like strokes: na/ti on the treble head, ge with the bass glide.
  const na = (t, g = 0.3) => {
    drum(t, 560, 545, 0.22, g, 0.25)
    drum(t, 1130, 1100, 0.09, g * 0.4, 0.25)
    hiss(t, 0.02, 3000, g * 0.3, 0.25)
  }
  const ti = (t) => drum(t, 760, 720, 0.07, 0.16, 0.3)
  const ge = (t, g = 0.55) => drum(t, 92, 128, 0.42, g, -0.2)
  const ka = (t) => hiss(t, 0.05, 900, 0.2, -0.2, 'bandpass', 1.2)
  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * 4 * beat,
      second = bar >= 8
    // Keherwa: dha ge na ti | na ka dhi na
    const strokes = [
      (t) => (ge(t), na(t, 0.34)),
      (t) => ge(t, 0.35),
      (t) => na(t),
      ti,
      (t) => na(t, 0.26),
      ka,
      (t) => (ge(t, 0.45), na(t, 0.3)),
      (t) => na(t, 0.24),
    ]
    strokes.forEach((stroke, i) => stroke(t0 + i * eighth))
    if (second || bar % 4 === 3) {
      // Dhol accents lift the second half.
      drum(t0, 66, 48, 0.32, 0.6)
      drum(t0 + 3 * eighth, 66, 48, 0.28, 0.45)
      hiss(t0 + 4 * eighth, 0.07, 1400, 0.16, 0.1, 'bandpass', 0.9)
    }
    for (let i = 0; i < 16; i++) hiss(t0 + (i * beat) / 4, i % 4 ? 0.03 : 0.06, 7000, i % 4 ? 0.05 : 0.09, 0.45)
    if (second) for (const b of [1, 3]) for (let k = 0; k < 3; k++) hiss(t0 + b * beat + k * 0.008, 0.07, 1300, 0.12 - k * 0.03, -0.35, 'bandpass', 0.8)
    // Tanpura: Pa, Sa, Sa, low Sa.
    ;[P - 12, S, S, S - 12].forEach((n, i) =>
      pluck(SA * 0.5 * 2 ** (n / 12), t0 + i * beat, 0.11, i % 2 ? -0.5 : 0.5, [0.9985, 0.35, 0.6], 3, 0.4),
    )
    // Bass on the root.
    pluck(SA * 0.25 * 2 ** ((bar % 4 === 2 ? P - 12 : 0) / 12), t0, 0.3, 0, [0.993, 0.3, 0], 1.2, 0)
    pluck(SA * 0.25 * 2 ** ((bar % 4 === 2 ? P - 12 : 0) / 12), t0 + 2.5 * beat, 0.22, 0, [0.993, 0.3, 0], 1.2, 0)
    let t = t0
    for (const [n, len] of (second ? flute : sitar)[bar % 8]) {
      const f = SA * 2 ** (n / 12)
      if (second) bansuri(off, verb, mix, t, f, len * eighth)
      else {
        pluck(f, t, 0.36, -0.15, [0.9965, 0.75, 0.5], 1.8, 0.6)
        if (len > 1) pluck(f, t + eighth, 0.14, -0.15, [0.9965, 0.75, 0.5], 1.8, 0.6)
      }
      t += len * eighth
    }
  }
  return off.startRendering()
}
function bansuri(off, verb, mix, t, f, length) {
  const o = off.createOscillator(),
    o2 = off.createOscillator(),
    vib = off.createOscillator(),
    depth = off.createGain(),
    g = off.createGain(),
    g2 = off.createGain(),
    send = off.createGain()
  o.frequency.setValueAtTime(f * 0.985, t)
  o.frequency.linearRampToValueAtTime(f, t + 0.06)
  o2.frequency.value = f * 2
  g2.gain.value = 0.12
  vib.frequency.value = 5.2
  depth.gain.setValueAtTime(0, t)
  depth.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.4, length))
  vib.connect(depth)
  depth.connect(o.frequency)
  depth.connect(o2.frequency)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.17, t + 0.05)
  g.gain.setValueAtTime(0.15, t + length * 0.8)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.12)
  o.connect(g)
  o2.connect(g2).connect(g)
  g.connect(mix)
  send.gain.value = 0.8
  g.connect(send).connect(verb)
  for (const n of [o, o2, vib]) {
    n.start(t)
    n.stop(t + length + 0.15)
  }
}
let rendered
export function playMusic() {
  if (!ctx) return () => {}
  let stopped = false,
    source,
    gain
  rendered ??= render().catch(() => (rendered = null))
  rendered.then((buffer) => {
    if (stopped || !buffer || !ctx) return
    source = ctx.createBufferSource()
    gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.42, ctx.currentTime + 1.2)
    source.connect(gain).connect(master)
    source.start()
  })
  return () => {
    stopped = true
    if (!source) return
    const t = ctx.currentTime
    gain.gain.cancelScheduledValues(t)
    gain.gain.setValueAtTime(gain.gain.value, t)
    gain.gain.linearRampToValueAtTime(0.0001, t + 0.35)
    source.stop(t + 0.4)
  }
}

// Shoe impact, sole scuff and substrate resonance share a single spatial bus.
// The stereo listener is already updated from the chase camera.
export function footstep(kind, at, strength, side) {
  if (!live() || strength < 0.05) return
  const gain = strength * (0.88 + Math.random() * 0.21)
  const pitch = (side ? 1.04 : 0.97) * (0.95 + Math.random() * 0.1)
  const out = spot(at, gain)
  const sand = kind === 'sand',
    hard = kind === 'tile',
    metal = kind === 'metal',
    wood = kind === 'wood'
  tone((hard ? 154 : 115) * pitch, 48, 0.118, 0, 'sine', sand ? 0.27 : 0.4, out, 0.002)
  noise(0.069, 0, 'lowpass', hard ? 2400 : 950, 0.68, 0.55, out, 410, 0.002)
  noise(sand ? 0.24 : 0.119, 0.02, 'bandpass', sand ? 3400 : 2150, 1.1, sand ? 0.45 : 0.26, out, 710)
  if (metal || wood) {
    tone((metal ? 693 : 280) * pitch, metal ? 660 : 231, metal ? 0.24 : 0.14, 0, 'triangle', 0.15, out, 0.002)
    noise(0.09, 0.01, 'bandpass', metal ? 3700 : 1210, 3, 0.44, out)
  } else if (!hard) noise(0.15, 0.052, 'highpass', 2500, 0.56, 0.092, out, 4600, 0.016)
}

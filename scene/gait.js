// Distances are in court metres. Advance by visible displacement so prediction,
// remote interpolation, blocked movement and footsteps stay on the same clock.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export function gait() {
  return {
    phase: 0.94,
    velocity: 0,
    weight: 0,
    impact: 0,
    bank: 0,
    drive: 0,
    fall: 0,
    air: false,
    contact: -1,
    plant: 0,
  }
}
export function advance(g, travel, dt, vy, airborne, crouch, turn) {
  const pace = clamp(travel / Math.max(dt, 0.001), 0, 9)
  const before = g.velocity
  g.velocity += (pace - before) * (1 - Math.exp(-16 * dt))
  const sprint = clamp((g.velocity - 6.3) / 2.1, 0, 1)
  g.weight = clamp(g.velocity / 3.2, 0, 1)
  g.sprint = sprint
  g.bank += (clamp(turn, -1, 1) * g.weight - g.bank) * (1 - Math.exp(-9 * dt))
  g.drive +=
    (clamp((g.velocity - before) / Math.max(dt * 45, 0.01), -1, 1) - g.drive) * (1 - Math.exp(-12 * dt))
  const landing = g.air && !airborne
  g.landing = landing
  g.impact *= Math.exp(-13 * dt)
  if (landing) g.impact = clamp(g.fall / 7, 0, 1)
  g.fall = airborne ? Math.max(g.fall, -vy) : 0
  g.air = airborne
  const stride = crouch ? 1.75 : clamp(1.7 + 0.23 * g.velocity, 1.8, 3.65)
  g.stance = crouch ? 0.43 : 0.39 - 0.12 * clamp(g.velocity / 6, 0, 1) - 0.035 * sprint
  g.reach = Math.min(0.409, stride * g.stance * 0.5) * g.weight
  g.contact = -1
  if (!airborne && travel > 0.0009 && travel < 1.3) {
    const last = Math.floor(2 * g.phase)
    g.phase = (g.phase + travel / stride) % 1
    const step = Math.floor(2 * g.phase)
    if (step !== last && pace > 0.56 && !landing) g.contact = step
  }
  const p = (g.phase * 2) % 1
  g.plant = 0.5 + 0.5 * Math.cos(2 * Math.PI * (p - g.stance))
  // Keep the pelvis within leg reach through stance, including toe-off.
  const stretch = g.reach * Math.abs(1 - Math.min(2, p / g.stance))
  const clearance = Math.sqrt(0.861 ** 2 - stretch ** 2) + 0.082
  const flight = Math.max(0, (p - 2 * g.stance) / (1 - 2 * g.stance))
  g.compress =
    Math.max(0.927 - clearance, 0.129 * g.plant * g.weight) * (1 - 0.85 * Math.sin(Math.PI * flight) ** 2)
  return g
}

// Two-bone sagittal IK. During stance the shoe moves backward by the
// distance travelled; in recovery the heel lifts first and the toe follows.
export function legPose(g, i, hip, crouch) {
  const p = (g.phase + 0.5 * i) % 1
  const flight = Math.max(0, (p - g.stance) / (1 - g.stance))
  const arc = flight * Math.PI
  const lift = Math.sin(arc) ** 2 * g.weight
  const z = flight
    ? g.reach * (-Math.cos(arc) - 0.21 * Math.sin(2 * arc))
    : g.reach * (1 - (2 * p) / g.stance)
  const dy = Math.max(
    0.19,
    hip - 0.082 - lift * (crouch ? 0.122 : 0.29 + 0.09 * g.sprint + 0.11 * Math.cos(arc)),
  )
  const a = 0.442,
    b = 0.42,
    d = clamp(Math.hypot(z, dy), 0.12, a + b - 0.0001)
  const knee = Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1))
  const thigh = -Math.atan2(z, dy) - Math.atan2(b * Math.sin(knee), a + b * Math.cos(knee))
  const pitch = lift * (0.5 + 0.52 * Math.cos(arc))
  return { thigh, knee, ankle: pitch - thigh - knee, z }
}

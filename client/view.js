// Keep a continuous directional press in world space while the camera catches
// up. Otherwise holding a strafe key would make the runner circle endlessly.
export function direction(x, z, yaw, sprint = false, crouch = false) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return { x: x * c - z * s, z: x * s + z * c, sprint, crouch }
}
export function turn(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}
export const TILT = [-0.72, 0.62]
export function newView() {
  return { yaw: 0, tilt: 0, manualUntil: 0, orbit: false, axis: { x: 0, z: 0 }, base: 0 }
}
export function steer(r, x, z, sprint = false, analog = false, crouch = false) {
  const v = r.view
  if ((!v.axis.x && !v.axis.z) || (!analog && (x !== v.axis.x || z !== v.axis.z))) v.base = v.yaw
  v.axis = { x, z, sprint, crouch }
  r.input = direction(x, z, v.base, sprint, crouch)
}
// Only the mouse (or a swipe) turns the camera. Movement keys never do.
export function rotate(r, dx, dy) {
  const v = r.view
  v.yaw += dx
  v.tilt = Math.max(TILT[0], Math.min(TILT[1], v.tilt + dy))
  v.base = v.yaw
  const { x, z, sprint, crouch } = v.axis
  r.input = direction(x, z, v.yaw, sprint, crouch)
  v.manualUntil = performance.now() + 1500
}

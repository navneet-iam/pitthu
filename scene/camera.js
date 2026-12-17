import { clamp } from '../shared/rules'

// The camera rides a damped boom behind the avatar. Its orientation belongs
// only to the mouse (or a swipe): running and strafing never turn it.
export function follow(camera, r, s, me, own, dt) {
  const v = r.view
  const first = v.round !== s.round || s.tick < (v.tick ?? 0)
  v.tick = s.tick
  const smooth = (rate) => (first ? 1 : 1 - Math.exp(-dt * rate))
  if (first) {
    v.round = s.round
    // Use the fresh game state: the avatar node may still hold last match's pose.
    v.yaw = Math.atan2(-me.x, me.z)
    v.base = v.yaw
    v.tilt = v.zoom = 0
    v.x = me.x
    v.z = me.z
    v.y = me.y
    v.orbit = false
    v.manualUntil = 0
  }
  v.y = (v.y ?? 0) + ((own.y || 0) - (me.crouch ? 0.42 : 0) - (v.y ?? 0)) * smooth(9)
  v.zoom += ((r.charging ? 1 : 0) - v.zoom) * smooth(8)
  v.x += (own.x - v.x) * smooth(14)
  v.z += (own.z - v.z) * smooth(14)
  const narrow = clamp(1.15 - camera.aspect, 0, 0.8)
  const sin = Math.sin(v.yaw),
    cos = Math.cos(v.yaw)
  // A sideways offset plus a small inward yaw keeps the target clear of the
  // throwing arm even on a portrait display.
  const shoulder = 0.78 + 0.28 * v.zoom
  const x = v.x + cos * shoulder,
    z = v.z + sin * shoulder
  const target = (me.out ? 6 : 3.7 + narrow * 0.97) - v.zoom * 0.9
  const limit = (p, dir, bound) => (Math.abs(dir) < 0.001 ? Infinity : (Math.sign(dir) * bound - p) / dir)
  const length = Math.min(target, limit(x, -sin, 13), limit(z, cos, 12.6))
  v.lift = (v.lift ?? 0.3) + ((me.out ? 0.55 : 0.3) - (v.lift ?? 0.3)) * smooth(4)
  v.pitch = v.lift + v.tilt
  let y = v.y + 1.3 + length * Math.tan(v.pitch + 0.065)
  let px = x - sin * length,
    pz = z + cos * length,
    roll = 0
  const kick = r.shake ? (performance.now() - r.shake.at) / 1000 : 1
  if (kick < 0.45) {
    const k = r.shake.amount * (1 - kick / 0.45) ** 2,
      t = kick * 60
    px += Math.sin(t * 1.7) * k * 0.35
    y += Math.sin(t * 2.3) * k * 0.3
    roll = Math.sin(t * 1.3) * k * 0.05
  }
  camera.position.set(px, Math.max(0.32, y), pz)
  camera.rotation.set(-v.pitch, -v.yaw + Math.atan2(shoulder, length + 5.8), roll, 'YXZ')
  const fov = 60 + narrow * 9 - v.zoom * 5 + (target - length) * 4
  if (Math.abs(camera.fov - fov) > 0.025) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  camera.updateMatrixWorld()
}

import {obstacles,ground,rebound,surface} from './arena.js'
import { RULES as R, STEP, ballRadius, radius, height, clamp, distance } from './rules.js'

// Only the authority creates dynamic stones. Once resting, each stone is a
// pickup at a fixed ground position and its rigid body is no longer needed.
export function scatter(rapier, stones, ball) {
  const world = new rapier.World({ x: 0, y: -R.gravity, z: 0 })
  world.timestep = STEP
  const { ColliderDesc: C, RigidBodyDesc: B } = rapier
  world.createCollider(C.cuboid(16, 0.1, 16).setTranslation(0, -0.1, 0))
  for(const o of obstacles)world.createCollider(C.cuboid(o.w/2,(o.top-o.bottom)/2,o.d/2).setTranslation(o.x,(o.top+o.bottom)/2,o.z))
  const angle = Math.atan2(ball.vz, ball.vx)
  const bodies = stones.map((s, i) => {
    const a = angle + (i * 2 * Math.PI) / 7 + Math.random() * 0.25
    const speed = 3.3 + Math.random() * 1.5
    const body = world.createRigidBody(
      B.dynamic()
        .setTranslation(s.x, s.y, s.z)
        .setLinvel(Math.cos(a) * speed, 2 + Math.random() * 2, Math.sin(a) * speed)
        .setAngvel({ x: Math.random() * 6, y: 6, z: 3 })
        .setLinearDamping(0.56),
    )
    world.createCollider(
      C.cylinder(height / 2, radius(i))
        .setFriction(0.92)
        .setRestitution(0.22),
      body,
    )
    s.state = 'flying'
    return body
  })
  let ticks = 0
  return {
    step() {
      world.step()
      ticks++
      bodies.forEach((body, i) => {
        const s = stones[i],
          { x, y, z } = body.translation(),
          q = body.rotation()
        Object.assign(s, { x: clamp(x, -9, 9), y, z: clamp(z, -8, 8), q: [q.x, q.y, q.z, q.w] })
        if (ticks === 90) Object.assign(s, { state: 'loose', y: surface(s,radius(i)) + height / 2, q: null })
      })
      return ticks === 90
    },
    free() {
      world.free()
    },
  }
}

export function integrate(b) {
  const prev={x:b.x,y:b.y,z:b.z,vy:b.vy}
  b.vy -= R.gravity * STEP
  for (const k of ['x', 'y', 'z']) b[k] += b['v' + k] * STEP
  let impact = rebound(b,prev,ballRadius)
  for (const k of ['x', 'z']) {
    const max = (k === 'x' ? R.width : R.depth) + 0.22
    if (Math.abs(b[k]) > max) {
      b[k] = clamp(b[k], -max, max)
      b['v' + k] *= -0.63
      impact = true
    }
  }
  if (b.y <= ballRadius) {
    impact ||= b.vy < -1.6
    b.y = ballRadius
    b.vy = b.vy < -0.8 ? -b.vy * ground.bounce : 0
    b.vx *= ground.roll
    b.vz *= ground.roll
  }
  return impact
}

// Shared by the authority and the trajectory preview so that what the arc
// shows is what the server decides.
export function stackHit(b, stones) {
  return stones.some(
    (s) =>
      s.state === 'stack' &&
      Math.abs(b.y - s.y) < height / 2 + ballRadius &&
      distance(s, b) < radius(s.id) + ballRadius + 0.03,
  )
}
export function bodyHit(t, b) {
  return distance(t, b) < 0.47 && b.y >= t.y - ballRadius && b.y < t.y + (t.crouch ? 1.15 : 1.96)
}

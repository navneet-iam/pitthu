import * as T from 'three'
import { random } from './craft'

// Split each segment in two with decreasing lateral displacement. Branches
// share the trunk's vertices but get thinner and dimmer towards their tips.
function bolt(seed) {
  const rng = random(seed)
  const points = [],
    colors = []
  function fork(a, b, width, energy, depth, main = false) {
    if (depth > 0) {
      const mid = a.clone().lerp(b, 0.5)
      mid.x += (rng() - 0.5) * (a.y - b.y) * 0.44
      mid.z += (rng() - 0.5) * (a.y - b.y) * 0.18
      fork(a, mid, width, energy, depth - 1, main)
      fork(mid, b, width, energy * 0.96, depth - 1, main)
      if (main && depth >= 4 && depth <= 6 && rng() > 0.33) {
        const tip = mid
          .clone()
          .add(new T.Vector3((rng() > 0.5 ? 1 : -1) * (0.32 + rng() * 0.6), -0.6 - rng(), -0.12))
        fork(mid, tip, width * 0.5, energy * 0.48, 4)
      }
      return
    }
    for (const [p, side] of [
      [a, -1],
      [a, 1],
      [b, -1],
      [b, -1],
      [a, 1],
      [b, 1],
    ]) {
      points.push(p.x + side * width, p.y, p.z)
      colors.push(energy * 0.63, energy * 0.8, energy)
    }
  }
  fork(new T.Vector3(-0.19, 2.6, 0), new T.Vector3(0.17, -2.4, 0), 0.0055, 1, 7, true)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}

// Place each flash once in the valley. The camera continues past it.
export function storm(scene) {
  const light = new T.DirectionalLight(0xb2d9ff, 0)
  light.target.position.y = 1.54
  scene.add(light, light.target)
  const emission = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  const strikes = [15, 62, 53].map((seed) => {
    const mesh = new T.Mesh(bolt(seed), emission)
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })
  const forward = new T.Vector3(),
    right = new T.Vector3()
  return (camera, { power, side, index }) => {
    light.intensity = power * 3.1
    strikes.forEach((mesh, i) => {
      const visible = power > 0.015 && index === i
      if (visible && !mesh.visible) {
        camera.getWorldDirection(forward)
        right.set(-forward.z, 0, forward.x).normalize()
        mesh.position
          .copy(camera.position)
          .addScaledVector(forward, 7)
          .addScaledVector(right, side * (camera.aspect < 1 ? 1.08 : 1.52))
        mesh.rotation.y = Math.atan2(-right.z, right.x)
        light.position.set(side * 2, 4.3, -1.1)
      }
      mesh.visible = visible
    })
    emission.color.setScalar(4.8 * power)
  }
}

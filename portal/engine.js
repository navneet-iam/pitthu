import * as T from 'three'
import { storm } from './storm'
import { hero } from './hero'
import { landscape } from './terrain'
import { sky } from './sky'
import { particles } from './particles'
import { post } from './post'
import { DURATION, direct as script, ease } from './timeline'

const SUN = new T.Vector3(-0.3, 0.12, 0.95).normalize()
const WIND = new T.Vector3(0.55, 0.05, 0.83).normalize()

function disposeScene(scene) {
  const resources = new Set()
  scene.traverse(({ geometry, material }) => {
    if (geometry) resources.add(geometry)
    for (const m of [material].flat()) {
      if (!m) continue
      resources.add(m)
      for (const value of Object.values(m)) if (value?.isTexture) resources.add(value)
    }
  })
  for (const item of resources) item.dispose()
}

// Coherent wind: one direction, gusting, with turbulence that varies smoothly
// in space and time so neighbouring cloth and hair move together.
function windField() {
  const state = { speed: 4.6, time: 0 }
  const at = (x, y, z, out) => {
    const t = state.time,
      s = state.speed
    const tx = Math.sin(0.9 * y + 1.3 * t + 0.7 * z) + 0.5 * Math.sin(1.7 * z - 2.1 * t + 0.3 * x)
    const ty = 0.45 * Math.sin(1.1 * x + 0.8 * t + 0.4 * z) + 0.3 * Math.sin(2.3 * z + 1.7 * t)
    const tz = Math.sin(1.2 * x - 0.9 * t + 0.5 * y) + 0.5 * Math.sin(2.0 * y + 1.6 * t)
    const k = 0.34 * s
    out[0] = WIND.x * s + tx * k
    out[1] = WIND.y * s + ty * k
    out[2] = WIND.z * s + tz * k
  }
  return { state, at }
}

export async function direct(stage, paused, seen, onFrame, onFailure, signal) {
  const small = matchMedia('(pointer:coarse), (max-width: 760px)').matches
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {
    powerPreference: 'high-performance',
    alpha: false,
    antialias: false,
  })
  if (!context) throw Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: false })
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    throw new Error(gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(program))
  }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.NoToneMapping
  const camera = new T.PerspectiveCamera(34, 1, 0.05, 600)
  const scene = new T.Scene()
  const loader = new T.TextureLoader()
  let assets
  try {
    assets = await Promise.all([
      loader.loadAsync('/navtron/sky.webp'),
      fetch('/navtron/sky.json').then((r) => r.json()),
      loader.loadAsync('/navtron/rock-color.webp'),
      loader.loadAsync('/navtron/rock-normal.webp'),
      loader.loadAsync('/navtron/rock-rough.webp'),
      hero(scene, { small }),
    ])
  } catch (error) {
    disposeScene(scene)
    renderer.dispose()
    throw error
  }
  if (signal.aborted) {
    disposeScene(scene)
    renderer.dispose()
    return
  }
  const [skyMap, meta, color, normal, rough, actor] = assets
  color.colorSpace = T.NoColorSpace
  for (const t of [color, normal, rough]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = renderer.capabilities.getMaxAnisotropy()
  }

  const fx = post(renderer, { small })
  const shared = fx.uniforms.shared
  shared.sunDir.value.copy(SUN)

  landscape(scene, { color, normal, rough }, small)
  const skyUniforms = sky(scene, skyMap, meta, SUN)
  const lightStorm = storm(scene)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const sun = new T.DirectionalLight(0xffd2a8, 2)
  sun.position
    .copy(SUN)
    .multiplyScalar(12)
    .add(new T.Vector3(0, 1.2, 0))
  sun.target.position.set(0, 1.0, 0)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, bottom: -1.6, top: 1.9, near: 2, far: 24 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.0025
  sun.shadow.radius = 3
  scene.add(sun, sun.target)
  // The key tracks the face and moves sideways as the daylight disappears.
  const key = new T.SpotLight(0xffffff, 0, 0, 0.42, 0.85, 2)
  scene.add(key, key.target)
  const keyCold = new T.Color(0.253, 0.508, 1.0),
    keyWarm = new T.Color(1.0, 0.73, 0.48)
  const toLens = new T.Vector3(),
    nightKey = new T.Vector3(0.88, 0.265, 0.507)
  // A cool bounce from the fog sea and the open sky behind the cloak.
  const fill = new T.DirectionalLight(0x879bc8, 0.12)
  fill.position.set(2, 3, -6)
  const bounce = new T.DirectionalLight(0x799ae4, 0.16)
  bounce.position.set(-0.69, 0.28, 0.67)
  scene.add(fill, bounce)
  const rim = new T.DirectionalLight(0x51baff, 0)
  rim.position.set(3, 1.4, -3)
  rim.target.position.set(0, 1, 0)
  scene.add(rim, rim.target)

  // Image based light rendered from the same sky, so reflections and ambient
  // agree with what is on screen.
  const envScene = new T.Scene()
  sky(envScene, skyMap, meta, SUN)
  envScene.children[0].material.uniforms.breakthrough.value = 0.6
  const pmrem = new T.PMREMGenerator(renderer)
  const env = pmrem.fromScene(envScene, 0, 0.1, 1000)
  scene.environment = env.texture
  scene.environmentIntensity = 0.45
  envScene.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  pmrem.dispose()

  const wind = windField()
  const dust = particles({ small, depthTexture: fx.depthTexture, shared })
  wind.state.speed = 4.6
  actor.settle(wind.at, 3)

  let fastFrames = 0
  let frame,
    last,
    width,
    height,
    quality = 1,
    count = 0,
    windowStart
  let clock = seen || paused ? DURATION : 0
  let visible = true,
    stopped = false
  const times = { actor: 0, cloth: 0, strands: 0, particles: 0, fog: 0, sky: 0 }
  const drift = new T.Vector3()
  const head = new T.Vector3(),
    forward = new T.Vector3(),
    look = new T.Vector3()
  const sunColor = new T.Color()
  const warmSun = new T.Color(1.0, 0.64, 0.38),
    coolSun = new T.Color(0.95, 0.84, 0.76)
  const cold = new T.Vector3(0.68, 0.99, 1.17),
    warm = new T.Vector3(1.1, 1.0, 0.86),
    neutral = new T.Vector3(1, 1, 1)

  function resize() {
    width = Math.max(1, stage.clientWidth)
    height = Math.max(1, stage.clientHeight)
    const budget = small ? 820000 : 2300000
    const scale = quality * Math.min(devicePixelRatio, 1.75, Math.sqrt(budget / (width * height)))
    const w = Math.round(width * scale),
      h = Math.round(height * scale)
    renderer.setSize(w, h, false)
    fx.resize(w, h)
    dust.uniforms.resolution.value.set(w, h)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    if (paused) request()
  }
  function request() {
    if (stopped || document.hidden || frame) return
    frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (document.hidden || stopped) return
    if (!visible && last && now - last < 120 && !paused) {
      request()
      return
    }
    const dt = last === undefined || paused ? 0 : Math.min(0.16, (now - last) * 0.001)
    last = now
    clock += dt
    const d = script(clock)
    for (const k in times) times[k] += dt * d.scale[k]

    wind.state.speed = d.wind
    wind.state.time = times.cloth
    actor.update({
      actor: times.actor,
      strands: times.strands,
      delta: { cloth: Math.min(dt, 0.05) * d.scale.cloth },
      wind: wind.at,
      shot: d,
    })

    // Camera, with the hero kept to the right of the title once it appears.
    const { pos, look: at, fov, roll } = d.camera
    camera.position.set(...pos)
    look.set(...at)
    camera.up.set(0, 1, 0)
    camera.lookAt(look)
    camera.rotateZ(roll)
    const portrait = width <= height
    const settle = d.settle
    camera.fov = fov * (portrait ? 1.24 + 0.426 * ease(9, 12, clock) * (1 - settle) : 1)
    const x = portrait ? 0.5 + 0.363 * d.frameRight : 0.5 + 0.17 * settle + d.frameRight,
      y = portrait ? 0.5 + 0.1 * settle : 0.5
    camera.setViewOffset(width, height, width * (0.5 - x), height * (y - 0.5), width, height)
    camera.updateProjectionMatrix()
    const flash = reducedMotion.matches ? 0 : d.lightning.power
    lightStorm(camera, reducedMotion.matches ? { power: 0 } : d.lightning)
    // Focus on the eyes, not the centre of the skull.
    head.set(0, 0, 0.154)
    actor.head.localToWorld(head)
    camera.getWorldDirection(forward)
    toLens.set(0.74, 0.45, 0.48)
    toLens.lerp(nightKey, d.night).normalize()
    key.position.copy(head).addScaledVector(toLens, 1.7)
    key.target.position.copy(head).setY(head.y - 0.035)
    key.color.copy(keyCold).lerp(keyWarm, d.keyWarm)
    key.intensity = d.key * 3.2
    key.color.r *= 1 - 0.23 * d.shadow
    key.color.g *= 1 - 0.12 * d.shadow
    rim.intensity = 0.57 + d.night * (4.4 + 1.55 * d.shadow) + flash * 4.1
    bounce.intensity = (0.14 + d.night * 0.512) * (1 - 0.46 * d.shadow) + flash * 0.58
    fill.intensity = 0.26 + 0.52 * d.night

    // Light.
    sunColor.copy(coolSun).lerp(warmSun, d.warmth)
    sun.color.copy(sunColor)
    sun.intensity = d.sun * (1 - 0.64 * d.shadow)
    shared.sunColor.value.copy(sunColor).multiplyScalar(d.sun * 0.55)
    scene.environmentIntensity = d.ambient * (0.8 + 0.4 * d.breakthrough) * (1 - 0.55 * d.shadow)
    skyUniforms.time.value = times.sky
    skyUniforms.breakthrough.value = d.breakthrough
    skyUniforms.warmth.value = d.warmth
    skyUniforms.exposure.value = (0.92 + 0.18 * d.breakthrough - 0.836 * d.night) * (1 - 0.76 * d.shadow)
    skyUniforms.night.value = d.night
    skyUniforms.flash.value = flash

    // Fog drifts with the wind.
    drift.addScaledVector(WIND, -d.wind * dt * d.scale.fog * 0.55)
    const fogU = fx.uniforms.fog
    fogU.drift.value.copy(drift)
    fogU.time.value = times.fog
    fogU.haze.value = 0.0022 + 0.0045 * d.night
    fogU.skyLight.value
      .setRGB(0.3 - 0.195 * d.night, 0.36 - 0.02 * d.night, 0.47 + 0.15 * d.night)
      .multiplyScalar(d.fogLight * (1 - 0.59 * d.shadow) + flash * 0.93)

    // Lens.
    const focus = Math.max(0.3, camera.position.distanceTo(head) + d.focus)
    fx.uniforms.lit.focus.value = focus
    fx.uniforms.lit.aperture.value = d.aperture
    fx.rayStrength = d.rays
    const fin = fx.uniforms.final
    fin.exposure.value = d.exposure
    fin.saturation.value = d.saturation
    fin.contrast.value = d.contrast
    fin.bloom.value = d.bloom + 0.045 * flash
    fin.aberration.value = d.aberration
    fin.blur.value = small || dt === 0 ? 0 : d.blur
    fin.flare.value = d.flare
    fin.bars.value = d.bars * Math.max(0, (1 - width / height / 2.39) / 2) * (portrait ? 0.35 : 1)
    const temp = d.temperature
    fin.balance.value.copy(neutral).lerp(temp < 0 ? cold : warm, Math.abs(temp))

    const p = dust.uniforms
    p.time.value = times.particles
    p.embers.value = 0.18 + d.night * 0.63
    p.trail.value = 0.035 * d.scale.particles + 0.05 * d.impulse
    p.impulse.value = d.impulse
    p.wind.value.addScaledVector(WIND, dt * d.scale.particles * d.wind * 0.6)
    p.center.value.copy(camera.position).addScaledVector(forward, 9)
    p.focus.value = focus
    p.aperture.value = d.aperture
    p.ambient.value.copy(fogU.skyLight.value)

    try {
      fx.render(scene, camera, dust.scene)
    } catch {
      stop()
      onFailure()
      return
    }
    onFrame(clock)

    // Settle at a sustainable resolution, ignoring hidden or offscreen frames.
    // A browser may cap animation at 30 Hz even with GPU headroom.
    if (dt > 0 && dt < 0.023) fastFrames++
    if (visible && !paused && dt && now - windowStart > 1800) {
      const fps = (count * 1000) / (now - windowStart)
      const capped = fastFrames < 3
      const next = Math.min(
        1,
        Math.max(0.62, quality + (fps < (capped ? 25 : 43) ? -0.1 : fps > (capped ? 29 : 57) ? 0.04 : 0)),
      )
      fastFrames = 0
      if (next !== quality) {
        quality = next
        resize()
      }
      windowStart = now
      count = 0
    }
    count++
    if (!paused) request()
  }
  function visibility() {
    last = undefined
    fastFrames = 0
    windowStart = performance.now()
    count = 0
    request()
  }
  const size = new ResizeObserver(resize)
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    fastFrames = 0
    windowStart = performance.now()
    count = 0
  })
  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    size.disconnect()
    view.disconnect()
    document.removeEventListener('visibilitychange', visibility)
    canvas.remove()
    fx.dispose()
    dust.dispose()
    env.dispose()
    sun.shadow.dispose()
    disposeScene(scene)
    renderer.dispose()
  }
  signal.addEventListener('abort', stop, { once: true })
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      stop()
      onFailure()
    },
    { once: true },
  )
  resize()
  stage.append(canvas)
  document.addEventListener('visibilitychange', visibility)
  size.observe(stage)
  view.observe(stage)
  visibility()
  return {
    replay() {
      clock = 0
      paused = false
      visibility()
    },
    skip() {
      clock = Math.max(clock, DURATION)
      request()
    },
    pause(value) {
      paused = value
      visibility()
    },
  }
}

import * as T from 'three'
import { random } from './craft'

// Embers and wind-borne dust. Each particle is drawn as a capsule between where
// it is now and where it was a shutter-length ago, so the trail length follows
// its real velocity on screen: short in slow motion, long when the blast hits.
// Out-of-focus particles grow into soft discs with the same total energy.
export function particles({ small, depthTexture, shared }) {
  const scene = new T.Scene()
  const count = small ? 650 : 1900
  const rng = random(404)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  const seeds = new Float32Array(count * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = rng()
  geo.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
  geo.instanceCount = count
  const uniforms = {
    depthTex: { value: depthTexture },
    near: shared.near,
    far: shared.far,
    sunDir: shared.sunDir,
    sunColor: shared.sunColor,
    time: { value: 0 },
    trail: { value: 0.03 },
    impulse: { value: 0 },
    wind: { value: new T.Vector3() },
    center: { value: new T.Vector3() },
    hero: { value: new T.Vector3(0, 1.4, 0) },
    box: { value: new T.Vector3(26, 11, 26) },
    focus: { value: 5 },
    aperture: { value: 0.02 },
    resolution: { value: new T.Vector2(1, 1) },
    embers: { value: 1 },
    ambient: { value: new T.Color(0.2, 0.25, 0.32) },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float time, trail, impulse, focus, aperture, embers;
      uniform vec3 wind, center, hero, box, sunDir, sunColor, ambient;
      uniform vec2 resolution;
      varying vec2 vLocal;
      varying vec3 vColor;
      varying float vHalf, vRadius, vDepth, vSoft;
      float isEmber() { return step(0.88, seed.y); }
      vec3 field(float t) {
        vec3 start = vec3(seed.x, fract(seed.y * 7.31 + seed.w), seed.z) * box * 3.0;
        float speed = mix(0.45, 1.05, seed.w);
        vec3 p = start + (wind + vec3(1.5, .12, 2.3) * (t-time)) * speed;
        p += vec3(sin(t * 0.83 + seed.w * 31.0), sin(t * 1.21 + seed.x * 23.0) * 0.7, cos(t * 0.67 + seed.z * 19.0)) * 0.5;
        p.y += isEmber() * t * 0.32 - (1.0 - isEmber()) * t * 0.05;
        p = center + mod(p - center + box * 0.5, box) - box * 0.5;
        vec3 away = p - hero;
        float d = length(away);
        p += away / max(d, 0.3) * impulse * 4.0 / (1.0 + d * 0.3);
        return p;
      }
      void main() {
        vec3 a = field(time), b = field(time - trail);
        if (distance(a, b) > 3.0) b = a;
        vec4 va = viewMatrix * vec4(a, 1.0), vb = viewMatrix * vec4(b, 1.0);
        vec4 ca = projectionMatrix * va, cb = projectionMatrix * vb;
        float z = -va.z;
        vDepth = z;
        if (ca.w < 0.05 || cb.w < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float ember = isEmber();
        float size = mix(0.0025, 0.009, seed.z * seed.z) * (1.0 + ember * 0.8);
        float px = size / z * projectionMatrix[1][1] * resolution.y * 0.5;
        float base = max(px, 0.7);
        float coc = abs(aperture * (z - focus) / z * resolution.y);
        float r = max(base, min(coc, resolution.y * 0.05));
        vec2 sa = ca.xy / ca.w * 0.5 * resolution, sb = cb.xy / cb.w * 0.5 * resolution;
        vec2 axis = sa - sb;
        float len = length(axis);
        vec2 dir = len > 1e-3 ? axis / len : vec2(1.0, 0.0);
        vec2 nrm = vec2(-dir.y, dir.x);
        float half_ = len * 0.5;
        vec2 scr = (sa + sb) * 0.5 + dir * position.x * (half_ + r) + nrm * position.y * r;
        vLocal = vec2(position.x * (half_ + r), position.y * r);
        vHalf = half_;
        vRadius = r;
        vSoft = clamp((r - base) / max(r, 1e-3), 0.0, 1.0);
        gl_Position = vec4(scr / (0.5 * resolution) * ca.w, ca.z, ca.w);
        float energy = base * base / (r * r) * r / (r + len);
        vec3 edge = abs(a - center) / box;
        float fade = 1.-smoothstep(0.38, 0.5, max(edge.x, max(edge.y, edge.z)));
        float flicker = 0.65 + 0.35 * sin(time * 13.0 + seed.w * 50.0) * sin(time * 5.3 + seed.x * 20.0);
        vec3 emberColor = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.62, 0.25), seed.x) * (2.5 + 5.0 * seed.w) * flicker * embers;
        float mu = max(dot(normalize(a - cameraPosition), sunDir), 0.0);
        vec3 dust = sunColor * (0.05 + 1.6 * pow(mu, 10.0)) * 0.55 + ambient * 0.08;
        vColor = mix(dust * 0.55, emberColor, ember) * energy * fade * exp(-z * 0.012);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D depthTex;
      uniform float near, far;
      uniform vec2 resolution;
      varying vec2 vLocal;
      varying vec3 vColor;
      varying float vHalf, vRadius, vDepth, vSoft;
      void main() {
        float sceneZ = near * far / (far - texture2D(depthTex, gl_FragCoord.xy / resolution).r * (far - near));
        float occlude = smoothstep(0.0, 0.25, sceneZ - vDepth);
        vec2 q = vec2(max(abs(vLocal.x) - vHalf, 0.0), vLocal.y);
        float d = length(q) / vRadius;
        float core = exp(-d * d * 4.0);
        float disc = (1.0 - smoothstep(0.82, 1.0, d)) * (0.75 + 0.25 * d);
        float a = mix(core, disc, vSoft) * occlude;
        if (a < 0.002) discard;
        gl_FragColor = vec4(vColor * a, 1.0);
      }`,
  })
  const points = new T.Mesh(geo, material)
  points.frustumCulled = false
  scene.add(points)
  return {
    scene,
    uniforms,
    dispose() {
      geo.dispose()
      material.dispose()
    },
  }
}

import * as T from 'three'

// The sky is a band of a real sunset HDRI ("Belfast Sunset", Poly Haven, CC0),
// stored tone-compressed in 8 bits and expanded again here. The sun core is
// analytic so it can burn through the cloud deck on cue.
export function sky(scene, texture, meta, sunDir) {
  texture.colorSpace = T.NoColorSpace
  texture.wrapS = T.RepeatWrapping
  texture.anisotropy = 8
  const uniforms = {
    skyMap: { value: texture },
    sunDir: { value: sunDir },
    sunU: { value: meta.sunU },
    band: { value: new T.Vector2(meta.bottom, meta.top) },
    time: { value: 0 },
    exposure: { value: 1 },
    night: { value: 0 },
    flash: { value: 0 },
    breakthrough: { value: 0 },
    warmth: { value: 0.5 },
    haze: { value: new T.Color(0.42, 0.47, 0.55) },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 ray;
      uniform sampler2D skyMap;
      uniform vec3 sunDir, haze;
      uniform float sunU, time, exposure, breakthrough, warmth,night,flash;
      uniform vec2 band;
      vec3 decode(vec3 c) { c = pow(c, vec3(2.2)); return c / max(1.0 - c, 0.004); }
      vec3 skyAt(vec2 uv) { return decode(texture2D(skyMap, uv).rgb); }
      void main() {
        vec3 d = normalize(ray);
        float sunAz = atan(sunDir.x, sunDir.z);
        float az = atan(d.x, d.z) - sunAz;
        float e = degrees(asin(clamp(d.y, -1.0, 1.0)));
        vec2 uv = vec2(fract(sunU - az / 6.2831853 + time * 0.00035), clamp((e - band.x) / (band.y - band.x), 0.002, 0.998));
        // Gentle boiling of the cloud deck: two offset samples, blended.
        float drift = time * 0.012;
        vec2 warp = vec2(sin(uv.y * 31.0 + drift * 2.3), cos(uv.x * 47.0 - drift * 1.7)) * 0.0009;
        vec3 col = mix(skyAt(uv + warp), skyAt(uv - warp * 0.7 + vec2(0.0004, 0.0)), 0.5 + 0.5 * sin(drift));
        // Above the stored band, settle into the zenith colour.
        col = mix(col, vec3(0.36, 0.42, 0.56) * 0.9, smoothstep(band.y - 8.0, band.y + 12.0, e));
        // Cooler, deeper upper sky; warmer horizon.
        col *= mix(vec3(0.82, 0.9, 1.12), vec3(1.0), 1.-smoothstep(2.0, 30.0, e));
        float mu = dot(d, sunDir);
        vec3 sunTint = mix(vec3(1.0, 0.62, 0.36), vec3(1.0, 0.78, 0.55), warmth);
        col += sunTint * (pow(max(mu, 0.0), 900.0) * 9.0 + pow(max(mu, 0.0), 60.0) * 0.5 + pow(max(mu, 0.0), 8.0) * 0.12) * (0.25 + breakthrough * 1.6);
        col += sunTint * smoothstep(0.99996, 0.99999, mu) * 60.0 * breakthrough;
        col = mix(col, col * vec3(1.06, 0.98, 0.9), warmth * 0.5);
        // Below the horizon the fog sea takes over.
        col = mix(col, haze, 1.-smoothstep(-6.0, 0.0, e));
        col*=mix(vec3(1.),vec3(.19,.63,1.43),night);
        gl_FragColor = vec4(col * exposure + vec3(.27,.48,.88)*flash, 1.0);
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(450, 64, 32), material)
  dome.frustumCulled = false
  dome.renderOrder = -1
  dome.onBeforeRender = (renderer, s, camera) => dome.position.copy(camera.position)
  scene.add(dome)
  return uniforms
}

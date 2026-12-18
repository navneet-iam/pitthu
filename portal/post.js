import * as T from 'three'

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const NOISE = /* glsl */ `
  float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + 1.0), f.x), f.y);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + 1.0), f.x), f.y), f.z);
  }`

function shader(fragmentShader, uniforms, defines = {}) {
  return new T.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
  })
}

export function post(renderer, { small }) {
  const float = renderer.extensions.has('EXT_color_buffer_float')
  const type = float ? T.HalfFloatType : T.UnsignedByteType
  const target = (opts = {}) => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false, ...opts })
  const depthTexture = new T.DepthTexture(1, 1)
  const sceneRT = new T.WebGLRenderTarget(1, 1, { type, depthTexture, samples: small ? 0 : 4 })
  const fogRT = target(),
    raysRT = target(),
    litRT = target(),
    dofRT = target()
  const levels = small ? 4 : 5
  const down = Array.from({ length: levels }, () => target()),
    up = Array.from({ length: levels - 1 }, () => target())
  for (const rt of [fogRT, raysRT, litRT, dofRT, ...down, ...up])
    rt.texture.minFilter = rt.texture.magFilter = T.LinearFilter

  const shared = {
    depthTex: { value: depthTexture },
    near: { value: 0.1 },
    far: { value: 600 },
    invProj: { value: new T.Matrix4() },
    camWorld: { value: new T.Matrix4() },
    camPos: { value: new T.Vector3() },
    sunDir: { value: new T.Vector3(0, 0.1, 1) },
    sunColor: { value: new T.Color() },
    texel: { value: new T.Vector2() },
  }

  // Height fog and the fog sea, ray marched against the depth buffer at half
  // resolution. Light falls off with depth inside the fog, so the sea glows on
  // top and darkens below; forward scattering lights it up towards the sun.
  const fog = shader(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D depthTex;
    uniform mat4 invProj, camWorld;
    uniform vec3 camPos, sunDir, sunColor, skyLight, drift;
    uniform float density, haze, seaTop, maxDist, skyDist, time;
    ${NOISE}
    float billow(vec2 q) {
      return (noise2(q) - 0.5) * 3.2 + (noise2(q * 2.7 + 7.0) - 0.5) * 1.3 + (noise2(q * 7.1 + 3.0) - 0.5) * 0.4;
    }
    float phase(float mu) {
      float g = 0.62;
      return 0.16 + 0.11 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
    }
    void main() {
      float depth = texture2D(depthTex, vUv).r;
      vec4 view = invProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
      view /= view.w;
      vec3 world = (camWorld * vec4(view.xyz, 1.0)).xyz;
      vec3 rd = normalize(world - camPos);
      float dist = depth > 0.999999 ? skyDist : min(maxDist, length(world - camPos));
      float mu = dot(rd, sunDir);
      float ph = phase(mu);
      // Interleaved gradient noise: less visible than white noise at few steps.
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(time * 7.31) * 37.0, vec2(0.06711056, 0.00583715))));
      float trans = 1.0, prev = 0.0;
      vec3 light = vec3(0.0);
      for (int i = 0; i < STEPS; i++) {
        float f = (float(i) + jitter) / float(STEPS);
        float t = dist * f * f;
        float dt = t - prev;
        prev = t;
        vec3 p = camPos + rd * t;
        vec2 q = (p.xz + drift.xz) * 0.045;
        float top = seaTop + billow(q);
        float inside = 1.-smoothstep(top - 1.6, top + 0.9, p.y);
        float cloud = noise3((p + drift) * 0.19) * 0.62 + noise3((p + drift * 1.4) * 0.53 + 3.0) * 0.38;
        float sea = density * inside * smoothstep(0.22, 0.72, cloud * 0.75 + inside * 0.4);
        float air = haze * exp(-max(p.y + 1.0, 0.0) * 0.05) * (0.7 + 0.6 * cloud);
        float sigma = sea + air;
        float below = max(top - p.y, 0.0);
        // Billow tops facing the sun are lit, their far sides fall into shade,
        // and light dies off quickly below the surface.
        float lit = exp(-below * 0.7);
        vec2 e = vec2(0.03, 0.0);
        vec3 n = normalize(vec3(billow(q - e.xy) - billow(q + e.xy), 2.0 * e.x / 0.045, billow(q - e.yx) - billow(q + e.yx)));
        float facing = clamp(dot(n, sunDir) * 1.6 + 0.35, 0.0, 1.0);
        float shade = mix(1.0, facing, inside * 0.85);
        vec3 radiance = sunColor * ph * lit * shade * 1.0 + skyLight * mix(0.22, 1.0, lit) * mix(0.75, 1.0, shade);
        float ext = exp(-sigma * dt);
        light += trans * radiance * (1.0 - ext);
        trans *= ext;
      }
      gl_FragColor = vec4(light, trans);
    }`,
    {
      ...shared,
      skyLight: { value: new T.Color() },
      drift: { value: new T.Vector3() },
      density: { value: 0.2 },
      haze: { value: 0.0022 },
      seaTop: { value: -2.2 },
      maxDist: { value: 320 },
      skyDist: { value: 210 },
      time: { value: 0 },
    },
    { STEPS: small ? 8 : 18 },
  )

  // Light shafts: blur the visible sky radially away from the sun.
  const rays = shader(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D depthTex, sceneTex;
    uniform vec2 sunUV;
    uniform float strength, aspect;
    uniform vec3 sunColor;
    float mask(vec2 uv) {
      if (texture2D(depthTex, uv).r < 0.999999) return 0.0;
      vec3 c = texture2D(sceneTex, uv).rgb;
      return max(dot(c, vec3(0.3, 0.55, 0.15)) - 1.1, 0.0);
    }
    void main() {
      vec2 delta = (sunUV - vUv) / float(TAPS) * 0.92;
      vec2 uv = vUv;
      float weight = 1.0, sum = 0.0;
      float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      uv += delta * n;
      for (int i = 0; i < TAPS; i++) {
        uv += delta;
        sum += mask(uv) * weight;
        weight *= 0.968;
      }
      float fall = exp(-length((vUv - sunUV) * vec2(aspect, 1.0)) * 1.3);
      gl_FragColor = vec4(sunColor * sum / float(TAPS) * strength * fall, 1.0);
    }`,
    {
      ...shared,
      sceneTex: { value: sceneRT.texture },
      sunUV: { value: new T.Vector2() },
      strength: { value: 1 },
      aspect: { value: 1 },
    },
    { TAPS: small ? 28 : 48 },
  )

  // Composite fog over the frame (joint bilateral upsample) and store the
  // signed circle of confusion in alpha.
  const lit = shader(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D depthTex, sceneTex, fogTex;
    uniform vec2 texel, fogTexel;
    uniform float near, far, focus, aperture, maxCoC, height;
    float linear(float d) { return near * far / (far - d * (far - near)); }
    void main() {
      float z = linear(texture2D(depthTex, vUv).r);
      vec2 base = (floor(vUv / fogTexel - 0.5) + 0.5) * fogTexel;
      vec2 f = fract(vUv / fogTexel - 0.5);
      vec4 fog = vec4(0.0);
      float wsum = 0.0;
      for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
        vec2 uv = base + vec2(i, j) * fogTexel;
        float zi = linear(texture2D(depthTex, uv).r);
        float w = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y) / (0.002 + abs(zi - z) / z);
        fog += texture2D(fogTex, uv) * w;
        wsum += w;
      }
      fog /= max(wsum, 1e-5);
      vec3 col = texture2D(sceneTex, vUv).rgb * fog.a + fog.rgb;
      float coc = clamp(aperture * (z - focus) / z * height, -maxCoC, maxCoC);
      gl_FragColor = vec4(col, coc);
    }`,
    {
      ...shared,
      sceneTex: { value: sceneRT.texture },
      fogTex: { value: fogRT.texture },
      fogTexel: { value: new T.Vector2() },
      focus: { value: 5 },
      aperture: { value: 0.02 },
      maxCoC: { value: 14 },
      height: { value: 1 },
    },
  )

  // Scatter-as-gather depth of field on a golden-angle spiral.
  const dof = shader(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D litTex;
    uniform vec2 texel;
    uniform float maxCoC;
    void main() {
      vec4 c = texture2D(litTex, vUv);
      float own = abs(c.a);
      vec3 sum = c.rgb;
      float wsum = 1.0;
      // Rotate the spiral per pixel so thin lines blur into grain, not copies.
      float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
      for (int i = 0; i < TAPS; i++) {
        float r = sqrt((float(i) + 0.5) / float(TAPS)) * maxCoC;
        float a = float(i) * 2.39996 + rot;
        vec4 s = texture2D(litTex, vUv + vec2(cos(a), sin(a)) * r * texel);
        float w = smoothstep(r - 1.5, r + 0.5, abs(s.a));
        if (s.a > c.a) w *= smoothstep(r - 1.5, r + 0.5, own);
        w *= 1.0 + 1.5 * smoothstep(1.5, 6.0, dot(s.rgb, vec3(0.3, 0.6, 0.1)));
        sum += s.rgb * w;
        wsum += w;
      }
      gl_FragColor = vec4(sum / wsum, 1.0);
    }`,
    { litTex: { value: litRT.texture }, texel: shared.texel, maxCoC: { value: 14 } },
    { TAPS: small ? 14 : 32 },
  )

  // Bloom: 13 tap downsample with a soft threshold, tent upsample.
  const downMat = shader(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D src;
    uniform vec2 srcTexel;
    uniform float threshold;
    vec3 s(vec2 o) { return texture2D(src, vUv + o * srcTexel).rgb; }
    void main() {
      vec3 c = s(vec2(0)) * 0.125;
      c += (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * 0.125;
      c += (s(vec2(-2, -2)) + s(vec2(2, -2)) + s(vec2(-2, 2)) + s(vec2(2, 2))) * 0.03125;
      c += (s(vec2(0, -2)) + s(vec2(0, 2)) + s(vec2(-2, 0)) + s(vec2(2, 0))) * 0.0625;
      if (threshold > 0.0) {
        float l = max(c.r, max(c.g, c.b));
        float k = clamp(l - threshold + 0.5, 0.0, 1.0);
        c *= max(k * k * 0.5, l - threshold) / max(l, 1e-4);
      }
      gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);
    }`,
    { src: { value: null }, srcTexel: { value: new T.Vector2() }, threshold: { value: 0 } },
  )
  const upMat = shader(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D src, base;
    uniform vec2 srcTexel;
    vec3 s(vec2 o) { return texture2D(src, vUv + o * srcTexel).rgb; }
    void main() {
      vec3 c = s(vec2(0)) * 4.0 + (s(vec2(-1, 0)) + s(vec2(1, 0)) + s(vec2(0, -1)) + s(vec2(0, 1))) * 2.0
        + s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1));
      gl_FragColor = vec4(texture2D(base, vUv).rgb + c / 16.0 * 0.85, 1.0);
    }`,
    { src: { value: null }, base: { value: null }, srcTexel: { value: new T.Vector2() } },
  )

  // Grade, lens and print: motion blur from camera reprojection, chromatic
  // fringe, anamorphic streak, filmic curve, split tone, vignette, grain,
  // letterbox and fades.
  const final = shader(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D dofTex, bloomTex, raysTex, streakTex, depthTex;
    uniform mat4 invViewProj, prevViewProj;
    uniform vec3 balance;
    uniform vec2 texel, sunUV;
    uniform float exposure, saturation, contrast, bloom, fade, bars, aberration, blur, time, flare, aspect;
    vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main() {
      vec2 dir = vUv - 0.5;
      vec2 fringe = dir * aberration * 0.012;
      vec3 col = vec3(texture2D(dofTex, vUv + fringe).r, texture2D(dofTex, vUv).g, texture2D(dofTex, vUv - fringe).b);
      if (blur > 0.0) {
        float d = texture2D(depthTex, vUv).r;
        vec4 world = invViewProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        vec4 prev = prevViewProj * vec4(world.xyz / world.w, 1.0);
        vec2 vel = (vUv - (prev.xy / prev.w * 0.5 + 0.5)) * blur;
        float len = length(vel / texel);
        if (len > 0.75) {
          vel *= min(1.0, 40.0 / len);
          for (int i = 1; i < 8; i++) col += texture2D(dofTex, vUv - vel * (float(i) / 7.0 - 0.5)).rgb;
          col /= 8.0;
        }
      }
      col += texture2D(bloomTex, vUv).rgb * bloom;
      col += texture2D(raysTex, vUv).rgb;
      // Anamorphic streak through bright highlights.
      vec3 streak = vec3(0.0);
      for (int i = -6; i <= 6; i++) {
        float o = float(i) / 6.0;
        streak += texture2D(streakTex, vUv + vec2(o * 0.22, 0.0)).rgb * exp(-abs(o) * 3.0);
      }
      col += streak * vec3(0.45, 0.62, 1.0) * flare * 0.05;
      col *= exposure * balance;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = max(mix(vec3(luma), col, saturation), 0.0);
      col = aces(col);
      // Split tone: teal shadows, warm highlights.
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * vec3(0.86, 1.0, 1.1) + vec3(-0.004, 0.006, 0.014), (1.0 - smoothstep(0.0, 0.45, l)) * 0.7);
      col = mix(col, col * vec3(1.06, 1.0, 0.9), smoothstep(0.45, 1.0, l) * 0.6);
      col = mix(vec3(0.5), col, contrast);
      col *= 1.0 - smoothstep(0.42, 0.95, length(dir * vec2(aspect * 0.78, 1.0))) * 0.5;
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      float g = hash(gl_FragCoord.xy + fract(time) * 731.0) - 0.5;
      col += g * 0.03 * (1.0 - 0.6 * l) + (hash(gl_FragCoord.yx * 1.7) - 0.5) / 255.0;
      col *= fade;
      float bar = step(abs(vUv.y - 0.5), 0.5 - bars);
      gl_FragColor = vec4(col * bar, 1.0);
    }`,
    {
      depthTex: shared.depthTex,
      texel: shared.texel,
      dofTex: { value: dofRT.texture },
      bloomTex: { value: up[0].texture },
      raysTex: { value: raysRT.texture },
      streakTex: { value: down[1].texture },
      invViewProj: { value: new T.Matrix4() },
      prevViewProj: { value: new T.Matrix4() },
      balance: { value: new T.Vector3(1, 1, 1) },
      sunUV: { value: new T.Vector2() },
      exposure: { value: 1 },
      saturation: { value: 1 },
      contrast: { value: 1 },
      bloom: { value: 0.08 },
      fade: { value: 1 },
      bars: { value: 0 },
      aberration: { value: 0.3 },
      blur: { value: 0 },
      time: { value: 0 },
      flare: { value: 0.5 },
      aspect: { value: 1 },
    },
  )

  const quadScene = new T.Scene()
  const tri = new T.BufferGeometry()
  tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
  const quad = new T.Mesh(tri, fog)
  quad.frustumCulled = false
  quadScene.add(quad)
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const draw = (material, rt) => {
    quad.material = material
    renderer.setRenderTarget(rt)
    renderer.render(quadScene, ortho)
  }

  let width = 1,
    height = 1
  const viewProj = new T.Matrix4(),
    prev = new T.Matrix4()
  let hasPrev = false
  const sunPoint = new T.Vector3(),
    forward = new T.Vector3()

  return {
    rayStrength: 1,
    uniforms: {
      fog: fog.uniforms,
      rays: rays.uniforms,
      lit: lit.uniforms,
      dof: dof.uniforms,
      final: final.uniforms,
      shared,
    },
    resize(w, h) {
      width = w
      height = h
      sceneRT.setSize(w, h)
      const hw = Math.max(1, w >> 1),
        hh = Math.max(1, h >> 1)
      fogRT.setSize(hw, hh)
      raysRT.setSize(hw, hh)
      litRT.setSize(w, h)
      dofRT.setSize(w, h)
      down.forEach((rt, i) => rt.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))))
      up.forEach((rt, i) => rt.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))))
      shared.texel.value.set(1 / w, 1 / h)
      lit.uniforms.fogTexel.value.set(1 / hw, 1 / hh)
      lit.uniforms.height.value = h
      const coc = Math.round(h * (small ? 0.009 : 0.013))
      lit.uniforms.maxCoC.value = dof.uniforms.maxCoC.value = coc
      final.uniforms.aspect.value = rays.uniforms.aspect.value = w / h
      hasPrev = false
    },
    render(scene, camera, overlay) {
      camera.updateMatrixWorld()
      shared.near.value = camera.near
      shared.far.value = camera.far
      shared.invProj.value.copy(camera.projectionMatrixInverse)
      shared.camWorld.value.copy(camera.matrixWorld)
      shared.camPos.value.setFromMatrixPosition(camera.matrixWorld)
      viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      final.uniforms.invViewProj.value.copy(viewProj).invert()
      final.uniforms.prevViewProj.value.copy(hasPrev ? prev : viewProj)
      prev.copy(viewProj)
      hasPrev = true
      // Where the sun lands on screen, and whether it is in front of us.
      sunPoint.copy(shared.sunDir.value).multiplyScalar(400).add(shared.camPos.value).project(camera)
      camera.getWorldDirection(forward)
      const facing = Math.max(0, forward.dot(shared.sunDir.value))
      rays.uniforms.sunUV.value.set(sunPoint.x * 0.5 + 0.5, sunPoint.y * 0.5 + 0.5)
      final.uniforms.sunUV.value.copy(rays.uniforms.sunUV.value)
      rays.uniforms.strength.value = this.rayStrength * Math.pow(facing, 3)

      renderer.setRenderTarget(sceneRT)
      renderer.render(scene, camera)
      draw(fog, fogRT)
      draw(rays, raysRT)
      draw(lit, litRT)
      draw(dof, dofRT)
      if (overlay) {
        renderer.setRenderTarget(dofRT)
        renderer.autoClear = false
        renderer.render(overlay, camera)
        renderer.autoClear = true
      }
      let src = dofRT
      down.forEach((rt, i) => {
        downMat.uniforms.src.value = src.texture
        downMat.uniforms.srcTexel.value.set(1 / src.width, 1 / src.height)
        downMat.uniforms.threshold.value = i === 0 ? 1.4 : 0
        draw(downMat, rt)
        src = rt
      })
      for (let i = up.length - 1; i >= 0; i--) {
        const lower = i === up.length - 1 ? down[i + 1] : up[i + 1]
        upMat.uniforms.src.value = lower.texture
        upMat.uniforms.base.value = down[i].texture
        upMat.uniforms.srcTexel.value.set(1 / lower.width, 1 / lower.height)
        draw(upMat, up[i])
      }
      final.uniforms.time.value = (final.uniforms.time.value + 0.6180339) % 1
      draw(final, null)
    },
    depthTexture,
    dispose() {
      for (const rt of [sceneRT, fogRT, raysRT, litRT, dofRT, ...down, ...up]) rt.dispose()
      depthTexture.dispose()
      for (const m of [fog, rays, lit, dof, downMat, upMat, final]) m.dispose()
      tri.dispose()
    },
  }
}

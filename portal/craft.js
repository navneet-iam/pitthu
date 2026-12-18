import * as T from 'three'

export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, material)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
export const metal = (color, roughness = 0.4, metalness = 0.52) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide })
export function path(points) {
  return new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
}
export function cord(parent, material, points, r = 0.01, n = 36) {
  return mesh(parent, new T.TubeGeometry(path(points), n, r, 6, false), material)
}
export function textile(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
export function surface(u, v, fn) {
  const g = new T.PlaneGeometry(1, 1, u, v)
  const a = g.attributes.position
  for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) a.setXYZ(j * (u + 1) + i, ...fn(i / u, j / v))
  g.computeVertexNormals()
  return g
}
export function windMaterial(m, wind, amount, axis = 'uv.y') {
  m.onBeforeCompile = (s) => {
    s.uniforms.wind = wind
    s.vertexShader =
      'uniform vec3 wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     float falloff = pow(clamp(${axis},0.,1.), 1.8);
     float wave=sin(wind.z+position.y*3.-position.x*1.7);
     transformed+=falloff*${amount.toFixed(4)}*vec3(wind.x+.18*wave,.19*wave,wind.y+.33*wave);
   `,
      )
  }
  m.customProgramCacheKey = () => axis + amount
  return m
}

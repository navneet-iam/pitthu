import * as T from 'three'

// Project a tiny repeating grain texture onto each wall's dominant plane.
// The static scenery remains one draw, including the window frames and trim.
export function scenery(geometry) {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x * Math.PI * 2) / size,
        v = (y * Math.PI * 2) / size
      const shade =
        240 + Math.sin(u * 3 + Math.sin(v * 2)) * 5 + Math.cos(v * 3 + u * 4) * 3 + (Math.random() - 0.5) * 25
      const i = 4 * (y * size + x)
      pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.min(255, shade)
      pixels[i + 3] = 255
    }
  const texture = new T.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  const { position: p, normal: n } = geometry.attributes
  const uv = new Float32Array(2 * p.count)
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)),
      y = Math.abs(n.getY(i)),
      z = Math.abs(n.getZ(i))
    uv[i * 2] = (x > y && x > z ? p.getZ(i) : p.getX(i)) * 0.68
    uv[i * 2 + 1] = (y > x && y > z ? p.getZ(i) : p.getY(i)) * 0.68
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return new T.MeshLambertMaterial({ map: texture, vertexColors: true, color: new T.Color(1.06, 1.06, 1.06) })
}

export function shadeMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#311322')
  gradient.addColorStop(0.52, '#381a27aa')
  gradient.addColorStop(1, '#411e3000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

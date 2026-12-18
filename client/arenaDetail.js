import { T, mesh, canvasMap } from './graphics.js'

// Pack each unique direction board once. The static batch can then submit all
// the serial numbers, dock labels and launch signs with one material.
export function arenaSigns() {
  const labels = new Map()
  let canvas,
    left = 0,
    top = 0
  const width = 2048,
    height = 1024,
    row = 128
  const map = canvasMap(width, height, (ctx) => {
    canvas = ctx
  })
  const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide })
  return (parent, text, x, y, z, w, h, fg = '#ffffff', bg = '#10131c') => {
    const logo = text === 'Neteam Solutions' && document.querySelector('.wordmark')
    if (logo?.naturalWidth) bg = '#eff6fa'
    const key = [text, fg, bg, w, h].join('|')
    if (!labels.has(key)) {
      const size = Math.min(1024, Math.max(192, Math.ceil(w * 76)))
      if (left + size > width) {
        left = 0
        top += row
      }
      if (top >= height) throw new Error('Arena sign atlas is full')
      canvas.fillStyle = bg
      canvas.fillRect(left, top, size, row)
      canvas.fillStyle = fg
      canvas.textAlign = 'center'
      canvas.textBaseline = 'middle'
      canvas.font = 'italic 900 88px Brand,Arial'
      if (logo?.naturalWidth) {
        const logoWidth = Math.min(size * 0.87, row * 2.85)
        canvas.drawImage(logo, left + (size - logoWidth) * 0.5, top + 2, logoWidth, row - 4)
        for (const sign of [-1, 1]) {
          canvas.fillStyle = sign > 0 ? '#14548c' : '#ff6623'
          canvas.fillRect(left + size * 0.5 + sign * size * 0.41 - 6, top + 16, 12, row - 32)
        }
      } else canvas.fillText(text, left + size / 2, top + row / 2, size * 0.9)
      const panel = new T.PlaneGeometry(w, h)
      const uv = panel.getAttribute('uv')
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          (left + 6 + uv.getX(i) * (size - 12)) / width,
          1 - (top + row - 6 - uv.getY(i) * (row - 12)) / height,
        )
      labels.set(key, panel)
      left += size
    }
    return mesh(parent, labels.get(key), mat, x, y, z)
  }
}

// Two fading bands hug each collision footprint. A single indexed mesh
// replaces the individual shadow canvases and wide, blurred floor stamps.
export function contactShadows(scene, level) {
  const vertices = [],
    colors = [],
    indices = []
  const y = level.sky === 'harbor' ? 0.009 : 0.003
  for (const [x, z, w, d, height, base = 0] of level.blocks) {
    if (base > 0) continue
    let first = vertices.length / 3
    const span = Math.min(1.6, height * 0.38)
    for (const [distance, alpha] of [
      [-0.025, 0.86],
      [0.21 * span, 0.42],
      [span, 0],
    ]) {
      const u = w / 2 + distance,
        v = d / 2 + distance
      vertices.push(x - u, y, z - v, x + u, y, z - v, x + u, y, z + v, x - u, y, z + v)
      for (let i = 0; i < 4; i++) colors.push(0.0015, 0.003, 0.009, alpha)
    }
    for (let j = 0; j < 2; j++, first += 4)
      for (let i = 0; i < 4; i++) {
        const a = first + i,
          b = first + ((i + 1) % 4)
        indices.push(a, b, a + 4, a + 4, b, b + 4)
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(indices)
  const shade = new T.MeshBasicMaterial({
    vertexColors: true,
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
  })
  shade.forceSinglePass = true
  mesh(scene, geo, shade).renderOrder = -2
}

// Soft floor light is baked into a single set of quads. No point lights,
// extra shadow cameras or postprocessing are needed on integrated GPUs.
export function accentPools(scene, level) {
  const pos = [],
    uv = [],
    colors = [],
    indices = []
  function pool(x, z, y, w, d, color, strength) {
    const start = pos.length / 3
    pos.push(x - w, y, z - d, x + w, y, z - d, x + w, y, z + d, x - w, y, z + d)
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    indices.push(start, start + 2, start + 1, start, start + 3, start + 2)
    const c = new T.Color(color).multiplyScalar(strength)
    for (let n = 0; n < 4; n++) colors.push(c.r, c.g, c.b)
  }
  for (const [x, z] of level.pads) pool(x, z, 0.048, 4.2, 4.2, level.gap && z > 0 ? 0xff782a : 0x14deff, 0.53)
  if (level.sky === 'midnight') {
    for (const s of [-1, 1]) {
      const hue = s < 0 ? 0x16edff : 0xff6716
      pool(11 * s, 0, 0.031, 5.8, 14, hue, 0.31)
      pool(19 * s, 0, 6.029, 7.2, 12, hue, 0.21)
    }
    pool(0, 0, 0.021, 14, 3.6, 0xbddfff, 0.21)
  }
  for (const [x, z, w, d, , , kind] of level.blocks) {
    if (kind === 'warehouse') {
      for (const s of [-1, 1]) {
        if (w > d) pool(x, z + s * (d / 2 + 0.25), 0.013, 4, 3.5, 0xffd299, 0.27)
        else pool(x + s * (w / 2 + 0.25), z, 0.013, 3.5, 4, 0xffd299, 0.27)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const map = canvasMap(64, 64, (c) => {
    const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    fade.addColorStop(0, 'white')
    fade.addColorStop(0.45, '#ffffff68')
    fade.addColorStop(1, '#ffffff00')
    c.fillStyle = fade
    c.fillRect(0, 0, 64, 64)
  })
  mesh(
    scene,
    geo,
    new T.MeshBasicMaterial({
      map,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  ).renderOrder = -1
}

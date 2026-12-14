import {
  T,
  pi,
  mesh,
  group,
  box,
  cyl,
  ring,
  light,
  surface,
  texture,
  canvasMap,
  batch,
  glow,
  seeded,
} from './graphics.js'

// The floor markings and contact shadows are a single transparent draw.
function floorDecals(scene, blocks, pads, sizeM) {
  const map = canvasMap(2048, 2048, (c, size) => {
    const scale = size / sizeM
    c.translate(size / 2, size / 2)
    c.scale(scale, scale)
    for (const [x, z, w, d] of blocks) {
      c.shadowColor = '#000813'
      for (const blur of [12, 46, 72]) {
        c.shadowBlur = blur
        c.fillStyle = '#000813ef'
        c.fillRect(x - w / 2, z - d / 2, w, d)
      }
      c.shadowBlur = 0
      c.strokeStyle = '#a8ecff6b'
      c.lineWidth = 0.05
      c.strokeRect(x - w / 2 - 0.42, z - d / 2 - 0.42, w + 0.84, d + 0.84)
      c.fillStyle = '#ffe9ae95'
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const u = x + i * (w / 2 + 0.43),
            v = z + j * (d / 2 + 0.43)
          c.fillRect(u, v, -i * 0.7, -j * 0.13)
          c.fillRect(u, v, -i * 0.13, -j * 0.7)
        }
    }
    for (const [x, z] of pads) {
      c.save()
      c.translate(x, z)
      c.rotate(Math.atan2(-x, z))
      c.strokeStyle = '#9dfcffaf'
      c.lineWidth = 0.085
      c.beginPath()
      c.arc(0, 0, 2.37, 0, pi * 2)
      c.stroke()
      for (let n = 0; n < 36; n++) {
        c.rotate(pi / 18)
        c.fillStyle = n % 3 ? '#e7ffff80' : '#70efffff'
        c.fillRect(-0.04, 2.4, 0.08, n % 3 ? 0.14 : 0.32)
      }
      c.restore()
    }
    for (let q = 1; q <= 4; q++) {
      c.rotate(pi / 2)
      c.fillStyle = '#bfe3f449'
      for (const s of [-1, 1]) {
        for (let i = 0; i < 13; i++) c.fillRect(6.5 + i * 0.65, 16.8 * s, 0.32, 0.27 * s)
        c.fillRect(6.5, 17.3 * s, 8.15, 0.045)
        for (let i = 0; i < 10; i++) c.fillRect(6.4 + s * 0.1, (-4 + i * 0.87) * s, 0.24, 0.46)
      }
      c.font = 'italic 900 1.4px Brand, Arial'
      c.textAlign = 'center'
      c.fillText('0' + q, 0, -17)
    }
  })
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const plane = mesh(scene, new T.PlaneGeometry(sizeM, sizeM), mat, 0, 0.002, 0)
  plane.rotation.x = -pi / 2
}

function panelBanner(n) {
  return new T.MeshBasicMaterial({
    map: canvasMap(256, 1024, (c, w, h) => {
      c.fillStyle = '#07101e'
      c.fillRect(0, 0, w, h)
      c.fillStyle = n % 2 ? '#ff742b' : '#25f5fc'
      c.fillRect(0, 0, w, 305)
      c.fillStyle = '#081122'
      c.font = 'italic 800 192px Display,Arial'
      c.textAlign = 'center'
      c.fillText('0' + (n + 1), w / 2, 215, 206)
      c.save()
      c.rotate(-pi / 2)
      c.font = 'italic 900 101px Brand,Arial'
      c.textAlign = 'left'
      c.fillStyle = '#effbff'
      c.fillText('NETEAM', -860, 166, 515)
      c.restore()
      c.transform(1, 0, -0.38, 1, 360, 0)
      c.fillStyle = n % 2 ? '#ff742b' : '#25f5fc'
      for (let i = 0; i < 7; i++) c.fillRect(-24 + i * 49, 889, 28, 132)
    }),
  })
}

export function stadium(scene, stage, { steel, ice, black, cyan, amber, white }, blocks, pads, sizeM) {
  const random = seeded(713)
  const accent = surface(0xe76016, 0.54, 0.35)
  const grating = canvasMap(256, 256, (c) => {
    c.fillStyle = '#162232'
    c.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 256; j += 16)
      for (let i = 0; i < 256; i += 16) {
        c.fillStyle = '#637588'
        c.fillRect(i + 2, j + 2, 12, 11)
        c.fillStyle = '#2b3b4b'
        c.fillRect(i + 2, j + 2, 12, 10)
      }
  })
  grating.repeat.set(3, 3)
  const grille = surface(0xc3d8f3, 0.43, 0.42, { map: grating, bumpMap: grating, bumpScale: 0.085 })
  const shell = surface(0x627789, 0.55, 0.33, { map: texture('alloy', 2, 1) })
  const logo = new T.MeshBasicMaterial({
    map: canvasMap(512, 512, (c, w, h) => {
      c.fillStyle = '#142536'
      c.fillRect(0, 0, w, h)
      c.translate(256, 256)
      for (let i = 0; i < 96; i++) {
        c.rotate(pi / 48)
        c.fillStyle = i % 3 ? '#637d97' : '#4ce6fe'
        c.fillRect(0, 216, 4, i % 3 ? 10 : 19)
      }
      c.strokeStyle = '#445b73'
      c.lineWidth = 6
      c.beginPath()
      c.arc(0, 0, 195, 0, pi * 2)
      c.stroke()
      c.fillStyle = '#a7c9db'
      c.font = 'italic 900 288px Brand,Arial'
      c.textAlign = 'center'
      c.fillText('N', -6, 90)
    }),
  })
  floorDecals(scene, blocks, pads, sizeM)
  for (const [x, z, w, d, h] of blocks) {
    const top = group(stage, x, h, z)
    box(top, grille, 0, 0.008, 0, w - 0.25, 0.025, d - 0.25)
    if (x === 0 && z === 0) {
      cyl(top, steel, 0, 0.036, 0, 3.36, 3.48, 0.05, 56)
      mesh(top, new T.CircleGeometry(3.29, 56), logo, 0, 0.064, 0).rotation.x = -pi / 2
      ring(top, cyan, 0, 0.059, 0, 3.35, 0.046)
    }
    for (let n = 0; n < 4; n++) {
      const g = group(top)
      g.rotation.y = (n * pi) / 2
      const length = n % 2 ? d : w,
        half = (n % 2 ? w : d) / 2
      const trim = h > 4 ? amber : cyan
      box(g, steel, 0, 0.017, half - 0.31, length - 0.27, 0.06, 0.28)
      box(g, trim, 0, 0.05, half - 0.32, length * 0.57, 0.02, 0.043)
      box(g, black, 0, -0.42, half + 0.035, length - 0.67, 0.058, 0.05)
      for (const s of [-1, 1]) {
        box(g, steel, s * (length / 2 - 0.39), -h / 2, half + 0.033, 0.2, h - 0.37, 0.117)
        box(g, trim, s * (length / 2 - 0.38), -0.76, half + 0.1, 0.087, 0.47, 0.018)
        box(g, accent, s * (length / 2 - 0.38), 0.015, half - 0.4, 0.6, 0.08, 0.61, 0.045)
        for (let j = 0; j < 3; j++)
          box(g, ice, s * (length / 2 - 0.59 + j * 0.17), 0.065, half - 0.39, 0.07, 0.017, 0.37).rotation.y =
            -0.4
      }
      if (length > 4 && h < 4.2) {
        box(g, steel, 0, -h * 0.51, half + 0.024, 1.85, 0.72, 0.065)
        box(g, black, 0, -h * 0.51, half + 0.067, 1.68, 0.53, 0.08)
        for (let j = -3; j <= 3; j++)
          box(g, j === 0 ? trim : steel, j * 0.203, -h * 0.51, half + 0.121, 0.106, 0.34, 0.024).rotation.z =
            -0.34
      }
    }
  }
  for (let n = 0; n < 4; n++) {
    const side = group(stage)
    side.scale.set(sizeM / 56, 1, sizeM / 56)
    side.rotation.y = (n * pi) / 2
    const trim = n % 2 ? amber : cyan
    const banner = panelBanner(n)
    for (const s of [-1, 1]) {
      // Sloped armor, deep support ribs and recessed banks of floodlights.
      const p = group(side, s * 24.9, 0, -31)
      box(p, shell, 0, 8, 0, 5.4, 16, 4, 0.23)
      box(p, black, 0, 12, 2.03, 3.9, 11, 0.55)
      mesh(p, new T.PlaneGeometry(2.68, 10.72), banner, 0, 12, 2.34)
      for (const j of [-1, 1]) {
        const brace = group(p, j * 2.25, 9, 0)
        brace.rotation.x = -0.14
        box(brace, ice, 0, 0, 1.05, 0.84, 20, 1.18, 0.12)
        box(brace, steel, 0, 0, 1.68, 0.46, 20, 0.16)
        box(brace, trim, 0, 2, 1.78, 0.125, 14, 0.036)
      }
      box(p, steel, 0, 17.8, 0, 6, 0.57, 5.8)
      box(p, trim, 0, 18.09, 0, 5.8, 0.125, 5.6)
      for (let j = 0; j < 3; j++) {
        const pole = group(p, j - 1, 18.1, -1)
        cyl(pole, steel, 0, 1.5 + j, 0, 0.059, 0.12, 3 + 2 * j, 8)
        cyl(pole, amber, 0, 3 + 2 * j, 0, 0.088, 0.088, 0.23, 8)
      }
      const bank = group(side, 14 * s, 7.8, -30)
      bank.rotation.x = pi * 0.12
      box(bank, black, 0, 0, 0, 8.2, 1.04, 0.66)
      for (let j = -5; j <= 5; j++)
        for (let k = 0; k < 2; k++) box(bank, white, j * 0.68, k * 0.38 - 0.19, 0.37, 0.57, 0.27, 0.08)
      const bulb = glow(scene, 0x69dfff, 0, 0, 0, 1, 0.24)
      bank.localToWorld(bulb.position.set(0, 0, 0.66))
      bulb.scale.set(11, 3, 1)
    }
    // The fascia and frame sit outside the playable wall.
    box(side, shell, 0, 3.69, -31.5, 47, 1.15, 2)
    box(side, steel, 0, 4.37, -31, 50, 0.25, 3)
    box(side, trim, 0, 4.51, -29.61, 47, 0.06, 0.16)
    for (let j = -9; j <= 9; j++) {
      box(side, steel, j * 2.35, 5.74, -31.2, 0.27, 3.36, 0.6).rotation.z = (j % 2 ? 1 : -1) * 0.68
      box(side, black, j * 2.35, 3.7, -30.38, 2.19, 0.66, 0.32)
      box(side, trim, j * 2.35, 3.67, -30.2, 1.81, 0.083, 0.03)
    }
  }
  for (const [x, z] of pads) {
    const base = group(stage, x, 0, z)
    for (let n = 0; n < 24; n++) {
      const part = group(base)
      part.rotation.y = (pi * n) / 12
      box(part, n % 3 ? steel : ice, 0, 0.17, 2.07, 0.39, 0.19, 0.32)
      box(part, cyan, 0, 0.27, 2.07, 0.24, 0.022, 0.065)
    }
  }
  const crown = group(scene, 0, 20, 0)
  crown.scale.set(sizeM / 56, 1, sizeM / 56)
  for (let j = 0; j < 64; j++) {
    const part = group(crown)
    part.rotation.y = (j * pi) / 32
    box(part, black, 0, 0, 33.36, 3.24, 1.75, 0.35)
    box(part, ice, 0, 0.82, 33.19, 3.12, 0.23, 0.48)
    box(part, j % 8 === 0 ? amber : cyan, 0, -0.65, 33.02, 3.05, 0.13, 0.08)
    for (let k = -1; k <= 1; k++)
      box(part, j % 8 === 0 ? amber : steel, 0.72 * k, 0, 33, 0.34, 0.77, 0.08).rotation.z = -0.42
  }
  batch(crown)
  const positions = []
  for (let j = 0; j < 350; j++)
    positions.push((random() - 0.5) * sizeM, random() * 13, (random() - 0.5) * sizeM)
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xa6faff,
      size: 0.052,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  )
  scene.add(motes)
  return (now) => {
    crown.rotation.y = now * 0.021
    motes.rotation.y = now * 0.028
    motes.position.y = Math.sin(now * 0.45) * 0.75
  }
}

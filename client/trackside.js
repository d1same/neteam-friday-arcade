import {
  T,
  pi,
  box as roundedBox,
  cyl,
  mesh,
  group,
  batch,
  surface,
  light,
  canvasMap,
  seeded,
} from './graphics.js'

// The circuit uses thousands of curbs, lights and beams. Reuse one unit
// box and let the static batch bake scaled vertices in a single pass.
const block = new T.BoxGeometry(1, 1, 1)
export function box(parent, mat, x, y, z, w, h, d, radius = 0) {
  if (radius) return roundedBox(parent, mat, x, y, z, w, h, d, radius)
  const m = mesh(parent, block, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}

// A single sign atlas covers every gantry and trackside hoarding on a circuit.
export function trackArt(track, roadMat, repeats) {
  const night = track.sky === 'midnight',
    alpine = track.sky === 'ridge'
  const accent = night ? '#ff4abf' : alpine ? '#10cfff' : '#ff8437'
  const atlas = canvasMap(1024, 512, (c) => {
    c.fillStyle = night ? '#190c39' : alpine ? '#072950' : '#161420'
    c.fillRect(0, 0, 1024, 512)
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    for (let i = 0; i < 4; i++) {
      const y = i * 128 + 64
      c.save()
      c.translate(512, y)
      c.transform(1, 0, -0.2, 1, 0, 0)
      for (const side of [-1, 1]) {
        for (let n = 0; n < 6; n++) {
          c.fillStyle = n === 1 ? '#fff' : accent
          c.globalAlpha = n < 2 ? 1 : (6 - n) / 6
          c.fillRect(side * (377 + n * 22) - 6, -64, 13, 128)
        }
      }
      c.restore()
      c.fillStyle = '#f5fcff'
      c.font = 'italic 900 88px Brand, Arial'
      c.fillText(i ? track.name.toUpperCase() : 'NETEAM SOLUTIONS', i ? 427 : 512, y, i ? 515 : 668)
      const logo = document.querySelector('.wordmark')
      if (!i && logo?.naturalWidth) {
        c.fillStyle = '#f7f9ff'
        c.fillRect(169, y - 64, 686, 128)
        c.drawImage(logo, 310, y - 62, 404, 124)
      }
      if (i) {
        c.fillStyle = accent
        c.fillRect(726, y - 50, 125, 100)
        c.fillStyle = '#0b111b'
        c.font = 'italic 900 87px Brand, Arial'
        c.fillText('0' + i, 788, y, 106)
      }
    }
  })
  atlas.wrapT = T.ClampToEdgeWrapping
  const print = new T.MeshBasicMaterial({ map: atlas })
  function panel(parent, index, x, y, z, w, h, angle) {
    const plate = new T.PlaneGeometry(w, h)
    const uv = plate.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, (3 - index + 0.025 + 0.95 * uv.getY(i)) / 4)
    mesh(parent, plate, print, x, y, z).rotation.y = angle
  }

  // Bake rubber marks and edge lighting into road shading, with no decals
  // fighting for depth or realtime lights along the full 1.4 km loop.
  const rand = seeded(191)
  const mask = canvasMap(512, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 0)
    const colors = night
      ? ['#1279bc', '#07213d', '#000000', '#000000', '#280c31', '#ae328d']
      : ['#525252', '#e6e6e6', '#fafafa', '#fafafa', '#e6e6e6', '#525252']
    for (const [i, f] of [0, 0.08, 0.29, 0.71, 0.92, 1].entries()) g.addColorStop(f, colors[i])
    c.fillStyle = g
    c.fillRect(0, 0, 512, 1024)
    if (night) {
      for (const side of [0, 1]) {
        const pool = c.createRadialGradient(side * 512, 512, 0, side * 512, 512, 238)
        pool.addColorStop(0, side ? '#ff75f7' : '#3bebff')
        pool.addColorStop(1, side ? '#ff75f700' : '#3bebff00')
        c.fillStyle = pool
        c.fillRect(0, 0, 512, 1024)
        for (let n = 0; n < 2250; n++) {
          c.fillStyle = 'rgba(0,0,15,' + rand() * 0.58 + ')'
          c.fillRect(side * 512 + (side ? -1 : 1) * rand() * 178, rand() * 1024, 6 + rand() * 24, 2)
        }
      }
    }
    for (let n = 0; n < 22; n++) {
      const x = 86 + 334 * rand()
      const drift = (rand() - 0.5) * 135
      const y = 83 + rand() * 387
      for (const offset of [-25, 25]) {
        const start = x + offset
        c.beginPath()
        c.moveTo(start, y)
        c.quadraticCurveTo(start + drift * 0.15, y + 279, start + drift, y + 514)
        c.strokeStyle = 'rgba(0,0,0,' + (0.04 + rand() * 0.13) + ')'
        c.lineWidth = 3 + rand() * 5
        c.stroke()
      }
    }
  })
  mask.repeat.y = (night ? 39 : 14) / repeats
  if (night) {
    mask.offset.y = 0.5
    roadMat.emissiveMap = mask
    roadMat.emissive.set(0xffffff)
    roadMat.emissiveIntensity = 0.62
  } else {
    mask.colorSpace = T.NoColorSpace
    roadMat.aoMap = mask
    roadMat.aoMapIntensity = 0.91
  }
  return { panel, accent }
}

export function landmarks(scene, track, at, black, silver) {
  const night = track.sky === 'midnight',
    alpine = track.sky === 'ridge'
  if (night) return viaducts(track, at, black)
  if (alpine) return cableway(scene, track, at, black, silver)
  return shoreline(scene, track, at, black)
}

function shoreline(scene, track, at, black) {
  const rand = seeded(8879)
  const sea = canvasMap(512, 512, (c) => {
    c.fillStyle = '#395770'
    c.fillRect(0, 0, 512, 512)
    for (let n = 0; n < 3300; n++) {
      c.fillStyle = n % 19 ? '#fdba785f' : '#fbd0abdf'
      c.fillRect(rand() * 512, rand() * 512, rand() * 10 + 1, rand() * 1.4 + 0.4)
    }
  })
  sea.repeat.set(23, 23)
  const water = surface(0xffffff, 0.53, 0.21, { map: sea, bumpMap: sea, bumpScale: 0.21 })
  const waves = mesh(scene, new T.PlaneGeometry(1400, 1400), water, 0, -5.8, 0)
  waves.rotation.x = -pi / 2
  waves.castShadow = waves.receiveShadow = false
  const chalk = surface(0xffefd6, 0.07, 0.78),
    red = surface(0xe73323, 0.07, 0.78),
    stone = surface(0x835948, 0.07, 0.78, { flatShading: true }),
    beacon = light(0xffdf94, 3.5)
  const rock = new T.DodecahedronGeometry(1)
  for (const offset of [0.077, 0.369, 0.704]) {
    const tower = at(track.length * offset, 29)
    for (let n = 0; n < 13; n++) {
      const x = (rand() - 0.5) * 14
      const m = mesh(tower, rock, stone, x, -5, (rand() - 0.5) * 20)
      m.scale.set(4 + rand() * 4, 3 + rand() * 5, 4 + rand() * 6)
      m.rotation.y = n * 2.4
    }
    for (let j = 0; j < 5; j++) {
      cyl(tower, j % 2 ? red : chalk, 0, j * 4 + 0.5, 0, 3.9 - j * 0.5, 4.4 - j * 0.5, 4, 12)
      box(tower, black, 0, j * 4 + 0.5, -4.09 + j * 0.5, 0.59, 1.12, 0.21)
    }
    cyl(tower, black, 0, 18.65, 0, 2.79, 2.33, 0.52, 12)
    cyl(tower, beacon, 0, 20.48, 0, 1.65, 1.65, 3.23, 12)
    for (let j = 0; j < 8; j++)
      box(tower, black, Math.cos((j * pi) / 4) * 1.68, 20.45, Math.sin((j * pi) / 4) * 1.68, 0.16, 3.45, 0.16)
    for (let k = 0; k < 18; k++) {
      const a = (k * pi) / 9
      box(tower, black, Math.sin(a) * 2.58, 19.38, Math.cos(a) * 2.58, 0.069, 1.26, 0.069)
      for (const y of [19.4, 19.98])
        box(
          tower,
          black,
          Math.sin(a + 0.1745) * 2.55,
          y,
          Math.cos(a + 0.1745) * 2.55,
          0.923,
          0.076,
          0.07,
        ).rotation.y = a + 0.1745
    }
    for (let k = 0; k < 5; k++)
      cyl(tower, black, 0, k * 4 + 2.4, 0, 3.98 - 0.5 * k, 3.98 - 0.5 * k, 0.083, 24)
    cyl(tower, red, 0, 23.07, 0, 0.32, 2.47, 2.09, 12)
    cyl(tower, black, 0, 24.91, 0, 0.065, 0.112, 2.38, 6)
  }
  // Slim hulls, sails and masts silhouetted against the reflected sunset.
  const sails = new T.BufferGeometry()
  sails.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-0.25, 1.6, 0, -0.25, 15, 0, -6.5, 1.6, 0, 0.25, 2.1, 0, 5.6, 2.1, 0, 0.25, 12.6, 0],
      3,
    ),
  )
  sails.computeVertexNormals()
  sails.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(12), 2))
  const sailcloth = surface(0xffd9a5, 0, 0.86, { side: T.DoubleSide })
  for (let n = 0; n < 15; n++) {
    const vessel = at((track.length * (n + 0.4)) / 15, 44 + rand() * 54)
    vessel.position.y = -5.7
    vessel.rotation.y += rand() * pi
    vessel.scale.setScalar(0.7 + rand() * 0.45)
    mesh(vessel, sails, sailcloth)
    cyl(vessel, black, 0, 7.8, 0, 0.086, 0.13, 15.6, 5)
    cyl(vessel, chalk, 0, 0.51, 0, 1.1, 0.7, 1.25, 8).scale.x = 7.5
  }
  return (now) => {
    sea.offset.y = (now * 0.022) % 1
  }
}

function viaducts(track, at, black) {
  const violet = light(0xe155fb, 2.2),
    aqua = light(0x49dfff, 2.35),
    trim = surface(0x423764, 0.44, 0.38)
  // The arches sweep across alternating sectors and frame the racing line.
  for (const f of [0.023, 0.303, 0.574, 0.77]) {
    for (let n = 0; n < 10; n++) {
      const station = at(f * track.length + n * 6.3, 0)
      const lift = 1.25 * Math.sin((n * pi) / 9)
      for (const side of [-1, 1]) {
        const accent = side > 0 ? aqua : violet
        box(station, black, side * 10.8, 4.2 + lift / 2, 0, 0.74, 9.1 + lift, 0.82)
        box(station, accent, side * 10.8, 4.2 + lift / 2, -0.43, 0.15, 9.1 + lift, 0.055)
        box(station, trim, side * 8.41, 9.95 + lift, 0, 5.99, 0.62, 0.84).rotation.z = -side * 0.55
        box(station, accent, side * 8.41, 9.95 + lift, -0.45, 5.99, 0.19, 0.053).rotation.z = -side * 0.55
        box(station, accent, side * 3.05, 11.25 + lift, 0, 5.95, 0.11, 0.78)
      }
      box(station, black, 0, 11.58 + lift, 0, 12.08, 0.64, 0.84)
    }
  }
  return () => {}
}

function cableway(scene, track, at, black, silver) {
  const red = surface(0xed3427),
    glass = surface(0x183550, 0.37, 0.18),
    snow = surface(0xeaf7ff)
  const cars = []
  for (const f of [0.079, 0.421, 0.679, 0.953]) {
    const s = f * track.length
    const station = at(s, 0)
    // Anchor both pylons beyond the rails. The moving cars sit on a
    // separate transform so the towers and cable can be batched.
    for (const side of [-1, 1]) {
      const x = side * 14.8
      cyl(station, silver, x, 9, 0, 0.27, 0.53, 19.3, 10)
      box(station, black, x, 18.33, 0, 0.7, 0.64, 4.18)
      for (const j of [-1, 1]) {
        box(station, silver, x, 16.85, j * 0.78, 0.29, 3.1, 0.36).rotation.x = j * 0.57
        cyl(station, black, x, 18.95, j * 1.65, 0.46, 0.46, 0.49, 10).rotation.x = pi / 2
      }
      box(station, black, 0, 19.4, side * 1.65, 73, 0.11, 0.092)
      box(station, silver, 36 * side, 4, 0, 0.72, 30, 0.72)
      box(station, red, 36 * side, 19.2, 0, 3.4, 1.74, 5.76)
      box(station, snow, 36 * side, 20.2, 0, 3.65, 0.37, 6.1)
    }
    const p = track.road(s)
    const line = group(scene, p.x, 0, p.z)
    line.rotation.y = p.angle
    const cabin = group(line, 0, 15, 1.65)
    cyl(cabin, silver, 0, 3, 0, 0.082, 0.115, 2.85, 6)
    box(cabin, red, 0, -0.92, 0, 3.27, 1.21, 2.65, 0.18)
    box(cabin, glass, 0, 0.49, 0, 3.12, 1.65, 2.54, 0.14)
    box(cabin, snow, 0, 1.43, 0, 3.34, 0.29, 2.73, 0.12)
    for (const i of [-1, 0, 1]) box(cabin, black, i * 1.46, 0.5, 0, 0.14, 1.8, 2.59)
    batch(cabin)
    for (const part of cabin.children) part.castShadow = false
    cars.push(cabin)
  }
  return (now, camera) => {
    for (let i = 0; i < cars.length; i++) {
      const cabin = cars[i]
      cabin.visible = cabin.parent.position.distanceToSquared(camera.position) < 220 * 220
      cabin.position.x = Math.sin(now * 0.27 + i * 1.64) * 28
    }
  }
}

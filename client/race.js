import {
  T,
  pi,
  group,
  mesh,
  cyl,
  light,
  surface,
  glow,
  batch,
  canvasMap,
  texture,
  seeded,
} from './graphics.js'
import { clamp } from '../shared/world.mjs'
import { roadworks } from './roadworks.js'
import { challenges, scenery } from './circuits.js'
import { velocity } from './velocity.js'
import { config, motor } from './audio.js'
import { box, trackArt, landmarks } from './trackside.js'

function bodywork(parent, mat, ribs) {
  const vertices = [],
    idx = []
  for (const [i, [z, w, bottom, top, inset]] of ribs.entries()) {
    const points = [
      [-w * 0.84, bottom],
      [-w, bottom + 0.12],
      [-w, top - 0.12],
      [-w * inset, top],
      [-w * 0.58, top + 0.025],
      [0, top + 0.04],
      [w * 0.58, top + 0.025],
      [w * inset, top],
      [w, top - 0.12],
      [w, bottom + 0.12],
      [w * 0.84, bottom],
      [0, bottom],
    ]
    for (const [j, [x, y]] of points.entries()) {
      vertices.push(x, y, z)
      const a = i * 12 + j,
        b = i * 12 + ((j + 1) % 12)
      if (i) idx.push(a - 12, a, b, b, b - 12, a - 12)
    }
  }
  const n = (ribs.length - 1) * 12
  for (let j = 1; j < 11; j++) idx.push(0, j, j + 1, n, n + j + 1, n + j)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  // Untextured coachwork shares a single batch with the painted trim.
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  mesh(parent, g, mat)
}
function car(scene) {
  const root = group(scene),
    body = group(root),
    parts = group(body)
  const paint = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.39,
      roughness: 0.23,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
    }),
    black = surface(0x101016, 0.42, 0.36),
    glass = surface(0x111b2c, 0.77, 0.14)
  const chrome = surface(0x9899a5, 0.88, 0.23),
    rubber = surface(0x0d0d10, 0.04, 0.8),
    red = light(0xff1625, 3.4),
    beam = light(0xfff4bc, 3.5)
  paint.name = 'bodyPaint'
  red.name = 'brake'
  bodywork(parts, paint, [
    [-2.18, 0.96, 0.29, 0.83, 0.92],
    [-2.02, 1.015, 0.2, 0.91, 0.91],
    [-1.46, 1.06, 0.21, 0.99, 0.8],
    [-0.7, 0.99, 0.22, 0.86, 0.88],
    [0.49, 0.99, 0.22, 0.78, 0.87],
    [1.4, 1.03, 0.19, 0.82, 0.83],
    [2.06, 1, 0.17, 0.65, 0.82],
    [2.28, 0.86, 0.23, 0.52, 0.86],
  ])
  bodywork(parts, glass, [
    [-1.7, 0.75, 0.74, 0.91, 0.84],
    [-0.64, 0.86, 0.76, 1.29, 0.79],
    [-0.25, 0.873, 0.73, 1.33, 0.77],
    [0.27, 0.86, 0.7, 1.29, 0.78],
    [1.19, 0.81, 0.61, 0.76, 0.92],
  ])
  bodywork(parts, paint, [
    [-0.73, 0.68, 1.235, 1.273, 0.9],
    [-0.28, 0.69, 1.25, 1.35, 0.87],
    [0.28, 0.67, 1.22, 1.305, 0.9],
  ])
  box(parts, black, 0, 0.53, -2.176, 1.86, 0.46, 0.07, 0.06)
  box(parts, black, 0, 0.2, -2.135, 1.99, 0.13, 0.26, 0.04)
  box(parts, black, 0, 1.12, -1.98, 2.08, 0.066, 0.3, 0.02).rotation.x = 0.07
  box(parts, red, 0, 0.713, -2.218, 1.76, 0.028, 0.02)
  const jets = group(body, 0, 0.41, -2.31)
  parts.name = 'detail'
  jets.name = 'turbo'
  const stripe = light(0xf5f4ed, 1.18)
  // Contrasting livery, wing fasteners and identification visible from behind.
  for (const s of [-1, 1]) {
    box(parts, stripe, 0.26 * s, 1.371, -0.26, 0.11, 0.018, 0.93).rotation.x = 0.02
    box(parts, chrome, s * 0.86, 1.152, -1.978, 0.095, 0.01, 0.242)
    box(parts, paint, s * 0.86, 1.124, -2.137, 0.286, 0.035, 0.017)
    box(parts, paint, s * 0.98, 0.39, -2.128, 0.055, 0.27, 0.212, 0.016)
    box(parts, chrome, s * 0.875, 0.248, -2.213, 0.079, 0.074, 0.038, 0.014)
    for (let n = 0; n < 3; n++)
      box(parts, stripe, s * (0.94 - n * 0.076), 1.16, -1.984, 0.031, 0.008, 0.298).rotation.y = -0.26
  }
  for (let i = 0; i < 6; i++) {
    const z = -1.6 + i * 0.141
    box(parts, black, 0, 1.019 + i * 0.046, z, 1.31, 0.043, 0.093, 0.013).rotation.x = -0.25
  }
  box(parts, black, 0, 1.386, -0.116, 0.21, 0.014, 0.76, 0.006)
  box(parts, black, 0, 1.393, -0.33, 0.073, 0.091, 0.236, 0.032)
  box(parts, red, 0, 1.015, -1.775, 0.31, 0.044, 0.058, 0.012)
  for (let n = -3; n < 4; n++) box(parts, chrome, 0.094 * n, 0.331, -2.235, 0.023, 0.118, 0.074)
  const tail = light(0xff8858, 2.45)
  const rimHoop = new T.TorusGeometry(0.28, 0.013, 5, 28)
  const exhaust = new T.TorusGeometry(0.084, 0.007, 4, 18)
  const flame = light(0x5eeaff, 2.3)
  for (const s of [-1, 1]) {
    box(parts, black, s * 0.63, 0.99, -1.93, 0.052, 0.32, 0.145).rotation.x = -0.38
    box(parts, paint, s * 1.029, 1.136, -1.98, 0.045, 0.18, 0.4, 0.02)
    box(parts, black, s * 0.986, 0.199, 0, 0.085, 0.12, 2.65)
    box(parts, paint, s * 0.75, 1.036, -1.125, 0.118, 0.13, 1.29, 0.05).rotation.x = -0.315
    box(parts, paint, s * 0.774, 1.028, 0.755, 0.069, 0.1, 1.096, 0.025).rotation.x = 0.54
    box(parts, paint, s * 1.034, 0.965, 0.55, 0.254, 0.117, 0.155, 0.045)
    box(parts, red, s * 0.681, 0.665, -2.218, 0.45, 0.05, 0.035).rotation.z = s * 0.117
    for (let n = 0; n < 5; n++)
      box(parts, red, s * (0.535 + n * 0.065), 0.586, -2.23, 0.034, 0.106, 0.035).rotation.z = -s * 0.41
    box(parts, tail, s * 0.66, 0.716, -2.232, 0.425, 0.019, 0.019)
    box(parts, beam, s * 0.695, 0.526, 2.167, 0.43, 0.07, 0.12).rotation.y = -s * 0.27
    for (let j = 0; j < 5; j++) box(parts, black, s * (0.155 + j * 0.128), 0.26, -2.246, 0.035, 0.2, 0.25)
    cyl(parts, chrome, s * 0.718, 0.41, -2.225, 0.115, 0.115, 0.135).rotation.x = pi / 2
    cyl(parts, black, s * 0.718, 0.41, -2.245, 0.092, 0.092, 0.16).rotation.x = pi / 2
    mesh(parts, exhaust, red, s * 0.718, 0.41, -2.319)
    box(parts, chrome, s * 1.13, 0.923, 0.559, 0.012, 0.085, 0.092)
    for (let n = 0; n < 3; n++)
      box(parts, black, s * 1.023, 0.49, -0.975 + n * 0.121, 0.037, 0.284, 0.06).rotation.x = 0.31
    glow(body, 0xff1b19, s * 0.7, 0.69, -2.29, 0.89, 0.75)
    cyl(jets, flame, s * 0.718, 0, -0.4, 0.095, 0.008, 0.8, 10).rotation.x = pi / 2
    glow(jets, 0x13aeff, s * 0.718, 0, -0.33, 1.38, 1)
    // Pinstripe follows the rocker panel and the doors.
    box(parts, stripe, s * 1.019, 0.273, 0, 0.012, 0.055, 2.36)
    for (let j = 0; j < 3; j++)
      box(parts, stripe, s * 1.013, 0.556, -0.65 + j * 0.12, 0.012, 0.48, 0.068).rotation.x = -0.45
    for (const z of [-1.39, 1.36]) {
      cyl(parts, rubber, s * 0.951, 0.365, z, 0.383, 0.383, 0.313, 32).rotation.z = pi / 2
      cyl(parts, black, s * 1.11, 0.365, z, 0.285, 0.285, 0.018).rotation.z = pi / 2
      cyl(parts, chrome, s * 1.123, 0.365, z, 0.094, 0.094, 0.023).rotation.z = pi / 2
      mesh(parts, rimHoop, chrome, s * 1.119, 0.365, z).rotation.y = pi / 2
    }
  }
  // Heat extractor vanes, underbody diffuser and active rear light bar.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      box(parts, chrome, side * (0.46 + j * 0.078), 0.798, -2.195, 0.033, 0.032, 0.018)
      box(parts, black, side * (0.46 + j * 0.078), 0.245, -2.22, 0.036, 0.16, 0.21).rotation.x = -0.23
    }
    for (let j = 0; j < 3; j++) {
      const z = -1.88 + j * 0.081
      box(parts, black, side * 0.69, 0.939, z, 0.35, 0.038, 0.059, 0.013).rotation.x = 0.1
    }
    box(parts, chrome, side * 1.04, 0.981, 0.46, 0.21, 0.078, 0.015, 0.006)
    box(parts, paint, side * 0.99, 1.19, -2.066, 0.041, 0.093, 0.31, 0.009).rotation.x = 0.18
    box(parts, red, side * 0.54, 1.132, -2.136, 0.61, 0.017, 0.009)
    for (let j = 0; j < 5; j++) box(parts, chrome, side * 0.85, 0.986, -2 + j * 0.039, 0.021, 0.015, 0.017)
  }
  box(parts, black, 0, 0.78, -2.201, 0.57, 0.065, 0.021, 0.009)
  box(parts, red, 0, 0.786, -2.213, 0.5, 0.023, 0.013)
  batch(parts)
  for (const panel of parts.children) panel.castShadow = panel.material === paint || panel.material === rubber
  const spokes = new T.Group()
  for (let j = 0; j < 5; j++) box(spokes, chrome, 0, 0, 0, 0.018, 0.54, 0.032).rotation.x = (j * pi) / 5
  const rims = new T.InstancedMesh(batch(spokes).children[0].geometry, chrome, 4)
  rims.name = 'rims'
  rims.instanceMatrix.setUsage(T.DynamicDrawUsage)
  body.add(rims)
  // At distance only the silhouette, lights and livery color are discernible.
  const far = group(body)
  far.name = 'distant'
  bodywork(far, paint, [
    [-2.18, 1, 0.18, 0.92, 0.9],
    [-1.4, 1.06, 0.16, 0.98, 0.8],
    [1.38, 1.04, 0.15, 0.8, 0.8],
    [2.24, 0.9, 0.2, 0.56, 0.8],
  ])
  bodywork(far, black, [
    [-1.65, 0.8, 0.8, 0.93, 0.92],
    [-0.57, 0.86, 0.72, 1.33, 0.77],
    [0.31, 0.86, 0.73, 1.33, 0.77],
    [1.15, 0.83, 0.66, 0.83, 0.95],
  ])
  box(far, black, 0, 1.12, -1.98, 2.1, 0.088, 0.3)
  box(far, black, 0, 0.5, -2.18, 1.95, 0.53, 0.1)
  box(far, red, 0, 0.691, -2.24, 1.78, 0.08, 0.02)
  for (const s of [-1, 1]) {
    box(far, black, s * 0.62, 1, -1.96, 0.06, 0.26, 0.13)
    for (const z of [-1.39, 1.36])
      cyl(far, black, s * 0.96, 0.365, z, 0.383, 0.383, 0.313, 8).rotation.z = pi / 2
  }
  batch(far)
  const shadow = canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 64)
    g.addColorStop(0, '#000e')
    g.addColorStop(0.63, '#000a')
    g.addColorStop(1, '#0000')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  mesh(
    root,
    new T.PlaneGeometry(3.9, 7.6),
    new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
    0,
    0.056,
    0,
  ).rotation.x = -pi / 2
  return root
}
// The vehicles share geometry. Slots survive substitutions so a late driver
// never has to rebuild the car or upload new vertex buffers.
function fleet(scene) {
  const template = car(new T.Group())
  const cars = []
  function slot(index) {
    const root = template.clone(),
      [body, shadow] = root.children,
      parts = body.getObjectByName('detail'),
      far = body.getObjectByName('distant'),
      jets = body.getObjectByName('turbo'),
      rims = body.getObjectByName('rims')
    scene.add(root)
    shadow.material = shadow.material.clone()
    const local = {}
    for (const model of [parts, far]) {
      for (const panel of model.children) {
        const { name } = panel.material
        if (name === 'brake' || name === 'bodyPaint') {
          local[name] ??= panel.material.clone()
          panel.material = local[name]
        }
      }
    }
    const badge = new T.MeshBasicMaterial({
      map: canvasMap(256, 64, (c) => {
        c.fillStyle = '#0c141d'
        c.fillRect(0, 0, 256, 64)
        c.fillStyle = '#ffc338'
        c.fillRect(0, 0, 42, 64)
        c.fillStyle = '#071121'
        c.textBaseline = 'middle'
        c.font = 'italic 900 35px Brand,Arial'
        c.fillText('N', 5, 32, 32)
        c.fillStyle = '#f7f7ee'
        c.font = 'italic 900 47px Brand,Arial'
        c.fillText('NETEAM  ' + String(index + 1).padStart(2, '0'), 53, 32, 192)
      }),
    })
    const decals = group(parts)
    mesh(decals, new T.PlaneGeometry(0.61, 0.16), badge, 0, 0.501, -2.224).rotation.y = pi
    for (const s of [-1, 1]) {
      mesh(decals, new T.PlaneGeometry(1.02, 0.25), badge, s * 1.009, 0.55, 0.222).rotation.y = (s * pi) / 2
    }
    const decal = new T.MeshBasicMaterial({
      map: canvasMap(512, 80, (c) => {
        c.fillStyle = '#090e16'
        c.fillRect(0, 0, 512, 80)
        c.fillStyle = '#fff'
        c.font = 'italic 900 50px Brand,Arial'
        c.textBaseline = 'middle'
        c.fillText('NETEAM SOLUTIONS', 16, 41, 480)
        c.fillStyle = '#fb6723'
        c.fillRect(0, 0, 9, 80)
      }),
    })
    const logo = mesh(decals, new T.PlaneGeometry(1.21, 0.23), decal, 0, 1.159, -1.98)
    logo.rotation.set(-pi / 2 + 0.07, 0, pi)
    batch(decals)
    const { bodyPaint, brake } = local
    const lights = body.children.filter((obj) => obj.isSprite)
    return { root, body, jets, red: brake, paint: bodyPaint, rims, shadow, parts, far, lights }
  }
  return (size) => {
    while (cars.length < size) cars.push(slot(cars.length))
    for (let i = size; i < cars.length; i++) cars[i].root.visible = false
    return cars
  }
}
function circuit(scene, track) {
  const { length: L, bend, road, strips } = track
  const stage = group(scene),
    random = seeded(9117)
  const night = track.sky === 'midnight',
    alpine = track.sky === 'ridge'
  const asphalt = texture('asphalt', 3, 1)
  // Sample a lane only once. Several road strips share the same edge.
  const samples = 800
  const edges = new Map()
  function edge(lane) {
    if (!edges.has(lane))
      edges.set(
        lane,
        Array.from({ length: samples + 1 }, (_, j) => road((j / samples) * L, lane)),
      )
    return edges.get(lane)
  }
  function band(a, b, y, h, mat, repeat = 1) {
    const pos = [],
      uv = [],
      indices = []
    const left = edge(a),
      right = edge(b)
    for (let j = 0; j <= samples; j++) {
      const p = left[j],
        q = right[j],
        i = 2 * j
      pos.push(p.x, y, p.z, q.x, h, q.z)
      uv.push(0, (j / samples) * repeat, 1, (j / samples) * repeat)
      if (i) indices.push(i - 2, i - 1, i, i, i - 1, i + 1)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    mat.side = T.DoubleSide
    const strip = mesh(stage, g, mat)
    // Horizontal strips receive the roadside shadows but should never
    // darken themselves or the surface directly beneath them.
    strip.castShadow = a === b
  }
  const roadMat = surface(night ? 0x9299bb : 0xaab6c4, night ? 0.36 : 0.17, night ? 0.3 : 0.47, {
    map: asphalt,
    bumpMap: asphalt,
    bumpScale: 0.061,
  })
  const repeats = Math.round(L / 7.5)
  const { panel, accent } = trackArt(track, roadMat, repeats)
  const silver = surface(0xa7a6aa, 0.65, 0.35),
    black = surface(0x21212e),
    white = surface(0xfbf1d6),
    orange = light(accent, 1.4),
    blue = light(0x37eaff, 2.3)
  const curb = surface(0xffffff, 0.1, 0.6, {
    map: canvasMap(64, 128, (c) => {
      c.fillStyle = '#fbebdb'
      c.fillRect(0, 0, 64, 128)
      c.fillStyle = night ? '#733ac8' : alpine ? '#10669a' : '#d73523'
      c.fillRect(0, 0, 64, 64)
    }),
  })
  band(-9, 9, 0, 0, roadMat, repeats)
  function at(s, lane) {
    const p = road(s, lane),
      g = group(stage, p.x, 0, p.z)
    g.rotation.y = p.angle
    return g
  }
  for (const i of [-1, 1]) {
    band(8 * i, 8.93 * i, 0.014, 0.014, curb, 260)
    band(7.78 * i, 7.96 * i, 0.015, 0.015, white)
    band(i * 9.1, i * 9.1, -1.2, 0.68, black)
    band(i * 9, i * 9, 0.35, 0.76, silver)
    band(i * 9, i * 9.3, 0.76, 0.76, silver)
    for (let s = 0; s < L; s += 10) {
      box(at(s, i * 2.89), white, 0, 0.012, 0, 0.115, 0.012, 4.5)
      const post = at(s, i * 9.14)
      box(post, black, 0, 0.41, 0, 0.17, 1.04, 0.21)
      box(post, orange, 0, 0.85, -0.12, 0.16, 0.145, 0.04)
      const curve = bend(s)
      if (curve * i > 0.012) {
        box(post, black, 0, 1.75, 0, 2.24, 1.33, 0.1)
        for (const j of [-1, 1])
          for (const k of [-1, 1])
            box(post, orange, j * 0.49, 1.75 + k * 0.247, -0.064, 0.25, 0.81, 0.04).rotation.z = i * k * 0.72
      } else if (Math.abs(curve) < 0.01 && s % 120 >= 90) {
        const sign = at(s, i * 9.64)
        box(sign, black, 0, 1.46, 0, 0.17, 1.24, 9.87)
        panel(sign, 0, i * 0.11, 1.46, 0, 9.76, 1.2, (i * pi) / 2)
      }
    }
  }
  for (const [s, x] of strips) {
    const a = at(s * L, x)
    box(a, black, 0, 0.019, 0, 4, 0.03, 7)
    for (const i of [-1, 1]) {
      box(a, blue, i * 1.9, 0.04, 0, 0.1, 0.02, 7)
      for (let j = -2; j <= 2; j++)
        box(a, blue, i * 0.87, 0.04, j * 1.23, 1.97, 0.02, 0.34).rotation.y = i * 0.45
    }
  }
  for (let n = 0; n < 4; n++) {
    const arch = at((n * L) / 4, 0)
    for (const i of [-1, 1]) {
      box(arch, black, i * 9.4, 3.6, 0, 0.74, 7.2, 0.9)
      box(arch, orange, i * 9.4, 3.9, -0.49, 0.16, 5.7, 0.06)
    }
    box(arch, black, 0, 7, 0, 19.6, 2.4, 0.91)
    box(arch, orange, 0, 5.8, -0.46, 19.6, 0.1, 0.08)
    panel(arch, n, 0, 7, -0.48, 18.84, 2.24, pi)
    if (!n)
      for (let k = 0; k < 32; k++)
        for (let j = 0; j < 3; j++)
          box(arch, (k + j) % 2 ? black : white, k * 0.5 - 7.75, 0.02, j * 0.48, 0.5, 0.03, 0.48)
  }
  challenges(track, at, { black, white, silver })
  scenery(stage, track, band, at, black, silver)
  const animate = landmarks(scene, track, at, black, silver)
  const finalize = () => {
    batch(stage)
    // Do not draw the entire road and all cliffs again in the shadow pass.
    for (const o of stage.children) if (o.material.flatShading) o.castShadow = false
    return animate
  }
  if (night) {
    return finalize()
  }
  const leafMap = canvasMap(128, 512, (c) => {
    c.fillStyle = '#e9fff1'
    c.fillRect(61, 0, 6, 512)
    for (let n = 0; n < 62; n++)
      for (const i of [-1, 1]) {
        c.fillStyle = n % 3 ? '#deeda9' : '#bac58f'
        c.beginPath()
        c.moveTo(64, n * 8)
        c.lineTo(64 + i * (50 + random() * 15), n * 8 + 30)
        c.lineTo(64, n * 8 + 11)
        c.fill()
      }
  })
  const stone = texture('basalt', 6, 3)
  const palm = surface(0x455134, 0.02, 0.85, { side: T.DoubleSide, map: leafMap, alphaTest: 0.44 }),
    bark = surface(0x614235),
    rock = surface(alpine ? 0xabbccf : 0xd7ae91, 0.08, 0.92, {
      flatShading: true,
      map: stone,
      bumpMap: config.quality === 'High' ? stone : null,
      bumpScale: 0.23,
    })
  const leafShape = new T.PlaneGeometry(1.18, 4, 2, 6)
  const v = leafShape.attributes.position
  for (let k = 0; k < v.count; k++) {
    const t = (v.getY(k) + 2) / 4
    v.setXYZ(
      k,
      v.getX(k) * Math.sin(pi * t),
      1.2 * Math.sin(pi * t) - 1.55 * t - Math.abs(v.getX(k)) * 0.45,
      4 * t,
    )
  }
  leafShape.computeVertexNormals()
  const crag = new T.DodecahedronGeometry(1, 1)
  // Palms on the seaward side and layered, faceted cliffs on the inland side.
  for (let n = 0; n < 108; n++) {
    const s = (n * L) / 108
    const cliff = at(s, -(29 + random() * 9))
    const b = mesh(cliff, crag, rock, 0, -6, 0)
    b.scale.set(13 + random() * 3, 7 + Math.sin(n * 0.22) * 7 + random() * 15, 13)
    b.rotation.y = n
    if (alpine || n % 7 === 0 || Math.abs(bend(s)) > 0.021) continue
    const tree = at(s, n % 3 ? 12.5 : -12.7),
      h = 5 + random() * 8
    cyl(tree, bark, 0, h * 0.5 - 1, 0, 0.14, 0.38, h + 2, 7).rotation.z = 0.11
    for (let j = 0; j < 10; j++) {
      const leaf = mesh(tree, leafShape, palm, -h * 0.057, h - 0.15, 0)
      leaf.rotation.y = j * 2.4
      leaf.rotation.x = -0.1 - (j % 4) * 0.24
    }
  }
  return finalize()
}
export function race({ scene, camera, burst }, id, track) {
  const { road } = track
  const animate = circuit(scene, track)
  // A running set of rubber marks at the rear contact patches. Recycle slots instead of
  // creating new meshes as players complete laps.
  const rubber = new T.InstancedMesh(
    new T.PlaneGeometry(0.226, 1.16).rotateX(-pi / 2),
    new T.MeshBasicMaterial({ color: 0x080b11, transparent: true, opacity: 0.42, depthWrite: false }),
    360,
  )
  // Compile the instanced skid material during the countdown. The first
  // contact should only update a matrix, even on a cold driver cache.
  rubber.setMatrixAt(0, new T.Matrix4().makeScale(0, 0, 0))
  rubber.count = 1
  rubber.frustumCulled = false
  rubber.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const stamp = new T.Object3D(),
    last = new Map()
  let head = 0
  scene.add(rubber)
  const rush = velocity(camera, 0x9cdeff)
  const getCars = fleet(scene),
    farDistance = config.quality === 'Performance' ? 26 : 46,
    spin = new T.Matrix4(),
    updateRoadworks = roadworks(scene, track)
  return (state, p, now, delta) => {
    const cars = getCars(state.players.length)
    const behind = road(p.s - 7.34, p.lane * 0.83),
      target = road(p.s, p.lane),
      ahead = road(p.s + 7, p.lane * 0.71)
    const dx = target.x - behind.x,
      dz = target.z - behind.z
    const span = Math.hypot(dx, dz)
    camera.position.set(behind.x, 2.94 + p.y * 0.79, behind.z)
    animate(now, camera)
    updateRoadworks(state.renderTick)
    for (const [index, q] of state.players.entries()) {
      const { root, body, jets, red, paint, rims, shadow, parts, far, lights } = cars[index],
        a = road(q.s, q.lane)
      root.position.set(a.x, q.y, a.z)
      const d2 = root.position.distanceToSquared(camera.position)
      // A car following closely can fill the chase camera. Cull only cars
      // between the lens and the followed driver, also when spectating.
      const x = a.x - behind.x,
        z = a.z - behind.z
      const along = (x * dx + z * dz) / span
      const obscures =
        q.id !== p.id && along > -2.3 && along < span - 1.9 && Math.abs(x * dz - z * dx) < 2.65 * span
      q.obscured = obscures
      root.visible = !q.left && !obscures && d2 < 420 * 420
      if (!root.visible) continue
      if (
        (q.brake || Math.abs(q.side) > 7) &&
        q.y < 0.05 &&
        q.speed > 8 &&
        Math.abs((last.get(q.id) ?? -1000) - q.s) > 0.7
      ) {
        last.set(q.id, q.s)
        for (const offset of [-0.86, 0.86]) {
          const point = road(q.s - 1.39, q.lane + offset)
          stamp.position.set(point.x, 0.022, point.z)
          stamp.rotation.y = a.angle
          stamp.updateMatrix()
          rubber.setMatrixAt(head, stamp.matrix)
          head = (head + 1) % 360
          rubber.count = Math.min(360, Math.max(head, rubber.count, head === 0 ? 360 : 0))
        }
        rubber.instanceMatrix.needsUpdate = true
      }
      paint.color.set(q.id === id ? 0xff5a06 : q.color)
      parts.visible = d2 < farDistance * farDistance
      far.visible = !parts.visible
      rims.visible = parts.visible && d2 < 24 * 24
      if (rims.visible) {
        spin.makeRotationX(q.s / 0.383)
        for (let i = 0; i < 4; i++) {
          spin.setPosition(i < 2 ? 1.126 : -1.126, 0.365, i % 2 ? 1.36 : -1.39)
          rims.setMatrixAt(i, spin)
        }
        rims.instanceMatrix.needsUpdate = true
      }
      for (const light of lights) light.visible = parts.visible
      shadow.position.y = 0.055 - q.y
      shadow.material.opacity = 1 / (1 + q.y * 0.52)
      shadow.scale.setScalar(1 + q.y * 0.14)
      // Suspension response on braking, impacts and jumps.
      body.rotation.x = q.flight
        ? Math.cos((Math.PI * q.flight) / 35) * 0.21
        : q.brake
          ? 0.031
          : q.turbo
            ? -0.018
            : 0
      body.position.y =
        q.bump > 0
          ? 0.24 * q.bump * Math.sin(q.bump * 38)
          : Math.min(0.009, q.speed * 0.00019) * Math.sin(q.s * 0.75)
      root.rotation.y = a.angle
      red.color.setHex(0xff1625).multiplyScalar(q.brake ? 8 : 2.75)
      if (parts.visible && q.ice && !q.finish) {
        const rear = road(q.s - 2, q.lane)
        burst(rear.x, 0.19, rear.z, 0x45b7fc, 1, 2)
      }
      if (parts.visible && q.drift && Math.abs(q.side) > 8 && !q.finish) {
        const rear = road(q.s - 2, q.lane + Math.sign(q.side) * 0.8)
        burst(rear.x, 0.14, rear.z, 0xff7a19, 1, 2)
      }
      body.rotation.y = -q.side * 0.012
      body.rotation.z = q.side * 0.0025
      jets.visible = !!q.turbo && !q.finish && d2 < 100 * 100
      jets.scale.z = 1.55 + 0.23 * Math.sin(now * 37 + index) + 0.14 * Math.sin(now * 83)
      if (parts.visible && q.bump > 0.25) burst(a.x, 0.36, a.z, 0xffac35, 3, 4)
    }
    camera.lookAt(ahead.x, 0.55 + p.y * 0.45, ahead.z)
    camera.rotateZ(clamp(-p.side * 0.0026, -0.045, 0.045))
    camera.fov += (58 + p.speed * 0.13 + (p.turbo ? 7 : 0) - camera.fov) * Math.min(1, delta * 5)
    camera.updateProjectionMatrix()
    rush(now, p.finish ? 0 : p.turbo ? 0.89 : p.flight ? 0.6 : 0, delta)
    motor(p.finish ? 0 : p.speed, p.turbo)
  }
}

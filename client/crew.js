import { T, group, cyl, box, ball, mesh, pi, ring, surface, light, seeded } from './graphics.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { config } from './audio.js'

// Skin, hair, workwear and trousers follow the portrait sheet (row major).
const fabrics = [
  [0x965636, 0x241c1b, 0x294934, 0x293345],
  [0xf5bd96, 0x1d1b25, 0x116675, 0x263954],
  [0xf1b38a, 0xad4c17, 0x244478, 0x9c7547],
  [0x8e4a35, 0x231a22, 0x8f46be, 0x242336],
  [0xffc29f, 0xf5b852, 0x942049, 0x334975],
  [0xe7ad89, 0xb5b6bd, 0x2e528a, 0x273859],
  [0xb36a45, 0x231c22, 0xf3ac24, 0x3c3336],
  [0xce845e, 0x2d2021, 0x087773, 0x374051],
  [0xffc2a3, 0x9d371a, 0xe02e4e, 0x2a2732],
]

function joint(parent, x = 0, y = 0, z = 0) {
  const bone = new T.Bone()
  parent.add(bone)
  bone.position.set(x, y, z)
  return bone
}

// Each part follows one joint. Bake its color, weights and rest pose once
// so the moving figure costs two draws (cloth plus luminous team bands).
function finish(root, joints, accent) {
  const high = [],
    low = [],
    lights = [],
    pieces = []
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  root.traverse((o) => {
    if (o.isMesh) pieces.push(o)
  })
  for (const o of pieces) {
    let bone = o.parent
    while (!bone.isBone) bone = bone.parent
    const jointIndex = joints.indexOf(bone)
    const transform = new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld)
    const source = o.geometry
    const assemble = (geometry) => {
      geometry.applyMatrix4(transform)
      const count = geometry.attributes.position.count
      const indices = new Uint8Array(count * 4),
        weights = new Uint8Array(count * 4)
      const colors = new Float32Array(count * 3)
      const c = o.material.color
      for (let i = 0; i < count; i++) {
        indices[i * 4] = jointIndex
        weights[i * 4] = 255
        colors[i * 3] = c.r
        colors[i * 3 + 1] = c.g
        colors[i * 3 + 2] = c.b
      }
      geometry.deleteAttribute('uv')
      geometry.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
      geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4, true))
      geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
      if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i))
      return geometry
    }
    if (o.material === accent) {
      lights.push(assemble(source))
    } else {
      const p = source.parameters
      const sphere = source.type === 'SphereGeometry'
      const size = Math.max(o.scale.x, o.scale.y, o.scale.z)
      // Curly hair, fingertips and lenses don't need 288 triangles each.
      const close = assemble(sphere && size < 0.105 ? new T.SphereGeometry(1, 9, 6) : source)
      high.push(close)
      // Distant models keep the same silhouette and moving joints. Details
      // narrower than a few screen pixels only appear in the close mesh.
      if (sphere) {
        if (size >= 0.061) low.push(assemble(new T.SphereGeometry(1, 7, 5)))
      } else if (source.type === 'CylinderGeometry') {
        if (Math.max(p.radiusTop, p.radiusBottom) > 0.054)
          low.push(assemble(new T.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 7)))
      } else if (p?.width && Math.max(p.width, p.height, p.depth) > 0.106) {
        low.push(assemble(new T.BoxGeometry(p.width, p.height, p.depth)))
      }
    }
    o.removeFromParent()
  }
  const skeleton = new T.Skeleton(joints)
  const cloth = surface(0xffffff, 0.055, 0.64, { vertexColors: true })
  function rig(parts, material) {
    const geometry = mergeGeometries(parts)
    const model = new T.SkinnedMesh(geometry, material)
    root.add(model)
    model.bind(skeleton, new T.Matrix4())
    model.castShadow = model.receiveShadow = material === cloth
    model.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.4)
    return model
  }
  const detailed = rig(high, cloth),
    distant = rig(low, cloth)
  const markers = rig(lights, new T.MeshBasicMaterial({ vertexColors: true }))
  markers.geometry.addEventListener('dispose', () => skeleton.dispose())
  const threshold = config.quality === 'High' ? 22 : config.quality === 'Balanced' ? 16 : 11
  return (distanceSq) => {
    const limit = threshold + (distant.visible ? -1 : 1)
    detailed.visible = distanceSq < limit * limit
    distant.visible = !detailed.visible
  }
}
function cord(g, mat, points, r = 0.006) {
  const spline = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return mesh(g, new T.TubeGeometry(spline, 14, r, 6, false), mat)
}
export function colleague(scene, color, id = 0) {
  const [skin, hair, shirt, pants] = fabrics[id].map((c) => surface(c))
  const dark = surface(0x161827),
    white = surface(0xfaf7e9),
    gold = surface(0xfdbc47)
  const accent = light(color, 1.8),
    trim = surface(color),
    hood = id === 0 || id === 4,
    suit = [3, 6, 8].includes(id)
  const root = group(scene),
    body = joint(root),
    legs = [],
    knees = [],
    arms = [],
    head = joint(root, 0, 1.662, 0)
  const slim = [1, 3, 4, 6, 8].includes(id)
  const rand = seeded(937 + id),
    w = slim ? 0.219 : id === 2 ? 0.277 : 0.248
  const band = id === 4 ? surface(0xfa3088) : dark

  // The same eye line is used for all nine staff roles. Vary jaw, cheek and neck proportions.
  head.scale.set(slim ? 0.88 : id === 5 ? 0.98 : 0.94, slim ? 0.91 : 0.95, 0.94)
  // A sculpted jaw and neck, separate brows, eyelids, nose, lips and ears.
  cyl(body, skin, 0, 1.49, 0, 0.091, 0.106, 0.22)
  ball(head, skin, 0, 0.014, 0, 0.174, 0.208, 0.171)
  ball(head, skin, 0, -0.053, 0.032, 0.151, 0.148, 0.144)
  ball(head, skin, 0, -0.048, 0.174, 0.025, 0.032, 0.032)
  for (const s of [-1, 1]) {
    ball(head, skin, s * 0.166, -0.028, 0, 0.032, 0.049, 0.023)
    ball(head, white, s * 0.071, 0.003, 0.158, 0.033, 0.015, 0.013)
    ball(head, dark, s * 0.071, 0.003, 0.169, 0.014, 0.014, 0.009)
    ball(head, white, s * 0.067, 0.009, 0.177, 0.005, 0.005, 0.003)
    ball(head, hair, s * 0.07, 0.05, 0.15, 0.046, 0.009, 0.012).rotation.z = s * 0.13
    if (id === 3 || id === 6 || id === 8)
      ring(head, gold, s * 0.18, -0.084, 0.01, 0.026, 0.005).rotation.x = 0
    if (id === 1 || id === 5) {
      ring(head, dark, s * 0.068, 0.008, 0.177, 0.055, 0.0065).rotation.x = 0
      box(head, dark, s * 0.146, 0.021, 0.079, 0.014, 0.013, 0.205).rotation.y = -s * 0.25
      box(head, dark, 0, 0.013, 0.186, 0.036, 0.009, 0.009)
    }
    if (id === 0 || id === 4) {
      cyl(head, dark, s * 0.183, -0.009, 0, 0.079, 0.079, 0.067, 20).rotation.z = pi / 2
      cyl(head, band, s * 0.22, -0.009, 0, 0.07, 0.07, 0.037, 20).rotation.z = pi / 2
      cyl(head, accent, s * 0.24, -0.009, 0, 0.042, 0.042, 0.006, 20).rotation.z = pi / 2
    }
  }
  const lips = surface(slim ? 0xb54b4a : 0x682e25)
  cord(
    head,
    lips,
    [
      [-0.047, -0.096, 0.166],
      [0, -0.108, 0.171],
      [0.049, -0.093, 0.165],
    ],
    0.007,
  )
  ball(head, hair, 0, 0.101, -0.039, 0.188, 0.145, 0.176)
  ball(head, hair, 0, 0.021, -0.091, 0.176, 0.173, 0.129)
  if (id === 0 || id === 3) {
    const volume = id === 3 ? 0.27 : 0.161
    for (let j = 0; j < 49; j++) {
      const a = j * 2.4,
        h = rand(),
        r = volume * Math.sqrt(1 - h * h)
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r
      const y =
        id === 3
          ? z > 0.102 && Math.abs(x) < 0.21
            ? 0.177 + h * 0.11
            : -0.018 + h * 0.267
          : 0.125 + h * 0.088
      const size = (id === 3 ? 0.088 : 0.044) * (0.8 + rand() * 0.47)
      ball(head, hair, x, y, z - 0.036, size, size * 1.12, size)
    }
  } else if (id !== 2 && id !== 7) {
    for (let j = -3; j <= 3; j++) {
      const lock = ball(head, hair, j * 0.039, 0.151 + 0.017 * Math.cos(j), 0.076, 0.071, 0.095, 0.087)
      lock.rotation.z = -0.69
    }
  }
  if (id === 0 || id === 4) {
    cord(
      head,
      band,
      [
        [-0.2, 0, 0],
        [-0.183, 0.146, 0],
        [0, 0.257, 0],
        [0.182, 0.144, 0],
        [0.2, 0, 0],
      ],
      0.021,
    )
    cord(
      head,
      dark,
      [
        [-0.219, -0.028, 0.043],
        [-0.174, -0.115, 0.129],
        [-0.082, -0.107, 0.205],
      ],
      0.009,
    )
    ball(head, dark, -0.079, -0.105, 0.202, 0.028, 0.018, 0.018)
  }
  if (id === 1) ball(head, hair, 0, 0.185, -0.145, 0.127, 0.109, 0.12)
  if (id === 4 || id === 6 || id === 8) {
    const length = id === 6 ? 0.316 : id === 8 ? 0.152 : 0.215
    for (let n = -3; n <= 3; n++) {
      const lock = ball(
        head,
        hair,
        n * (id === 4 ? 0.024 : 0.051),
        -0.05,
        -0.173 + Math.abs(n) * 0.023,
        0.073,
        length,
        0.085,
      )
      lock.rotation.x = 0.25
    }
    if (id === 4) ball(head, hair, 0, 0.148, -0.18, 0.094, 0.112, 0.104)
    if (id === 8) for (const s of [-1, 1]) ball(head, hair, s * 0.159, -0.015, 0.017, 0.053, 0.168, 0.116)
  }
  if (id === 2 || id === 7) {
    ball(head, hair, 0, -0.149, 0.069, 0.148, id === 2 ? 0.114 : 0.076, 0.124)
    for (const s of [-1, 1]) {
      ball(head, hair, s * 0.13, -0.092, 0.06, 0.042, 0.109, 0.062)
      ball(head, hair, s * 0.032, -0.082, 0.181, 0.048, 0.016, 0.012).rotation.z = -s * 0.21
    }
    const hat = id === 2 ? surface(0xff671b) : dark
    ball(head, hat, 0, 0.15, -0.013, 0.206, 0.145, 0.227)
    cyl(head, hat, 0, 0.104, 0, 0.201, 0.208, 0.074, 32)
    if (id === 2) ball(head, hat, 0, 0.093, 0.179, 0.177, 0.018, 0.143)
    else ball(head, hat, 0, 0.277, -0.019, 0.068, 0.06, 0.06)
    box(head, trim, 0, 0.151, 0.215, 0.079, 0.056, 0.014, 0.006)
  }

  // Tailored shirts, jackets and hoodies with shoulder bands and employee passes.
  const coat = cyl(body, shirt, 0, 1.17, 0, w, w * (hood ? 1 : 0.83), 0.526, 24)
  coat.scale.z = 0.69
  ball(body, shirt, 0, 1.386, 0, w * 1.09, 0.088, 0.159)
  box(body, pants, 0, 0.881, 0, w * 1.81, 0.18, 0.283, 0.064)
  const belt = cyl(body, dark, 0, 0.95, 0, w * (hood ? 1.03 : 0.91), w * (hood ? 1.03 : 0.91), 0.047, 24)
  belt.scale.z = 0.71
  box(body, gold, 0, 0.954, w * (hood ? 0.72 : 0.64), 0.066, 0.039, 0.018, 0.006)
  if (hood) {
    ball(body, shirt, 0, 1.387, -0.116, 0.229, 0.137, 0.15)
    ring(body, shirt, 0, 1.429, -0.028, 0.151, 0.055)
    box(body, shirt, 0, 1.043, 0.131, 0.282, 0.106, 0.052, 0.019)
  }
  if (suit || id === 7) {
    box(body, id === 8 || id === 7 ? dark : white, 0, 1.232, 0.126, 0.177, 0.427, 0.05, 0.016)
  }
  if (id === 5) {
    box(body, dark, 0, 1.268, 0.184, 0.063, 0.343, 0.019, 0.006)
    box(body, dark, 0, 1.42, 0.182, 0.062, 0.062, 0.022).rotation.z = pi / 4
  }
  if (id === 7) {
    for (let n = -3; n <= 3; n++) {
      box(body, dark, 0, 1.183 + n * 0.068, -0.148, 0.36, 0.013, 0.009)
      box(body, dark, n * 0.055, 1.18, -0.149, 0.012, 0.45, 0.01)
    }
    for (const s of [-1, 1]) ball(body, dark, s * 0.141, 1.405, 0.132, 0.067, 0.079, 0.058)
  }
  for (const s of [-1, 1]) {
    if (hood)
      cord(
        body,
        white,
        [
          [s * 0.066, 1.44, 0.165],
          [s * 0.049, 1.352, 0.172],
          [s * 0.079, 1.266, 0.173],
        ],
        0.006,
      )
    else {
      box(body, suit ? shirt : white, s * 0.08, 1.392, 0.137, 0.082, 0.141, 0.032, 0.009).rotation.z =
        -s * 0.62
      if (suit) box(body, shirt, s * 0.1, 1.27, 0.144, 0.067, 0.308, 0.044, 0.009).rotation.z = -s * 0.25
    }
    cord(
      body,
      trim,
      [
        [s * 0.103, 1.46, 0.088],
        [s * 0.094, 1.361, 0.191],
        [0.016, 1.128, 0.189],
      ],
      0.009,
    )
    const arm = joint(root, s * (w + 0.036), 1.347, 0)
    arms.push(arm)
    ball(arm, shirt, 0, 0, 0, 0.092, 0.099, 0.099)
    cyl(arm, shirt, 0, -0.102, 0.042, 0.093, 0.077, 0.244, 16).rotation.x = -0.39
    cyl(arm, accent, 0, -0.084, 0.034, 0.094, 0.093, 0.054).rotation.x = -0.39
    ball(arm, skin, 0, -0.223, 0.089, 0.068, 0.073, 0.072)
    const sleeve = group(arm, 0, -0.216, 0.093)
    sleeve.rotation.x = s < 0 ? 1.21 : 1.63
    sleeve.rotation.y = s < 0 ? 0.18 : -0.61
    cyl(sleeve, hood || suit ? shirt : skin, 0, 0.127, 0, 0.058, 0.073, 0.26)
    cyl(sleeve, white, 0, 0.033, 0, 0.072, 0.081, 0.064)
    cyl(sleeve, dark, 0, 0.239, 0, 0.068, 0.073, 0.096)
    ball(sleeve, dark, 0, 0.313, 0, 0.068, 0.076, 0.051)
    for (let j = -1.5; j <= 1.5; j++) {
      const len = 0.057 - 0.01 * Math.abs(j)
      ball(sleeve, dark, j * 0.03, 0.371, 0.004, 0.018, len, 0.028)
      ball(sleeve, skin, j * 0.03, 0.372 + len, 0.005, 0.015, 0.018, 0.023)
    }
    ball(sleeve, dark, -s * 0.064, 0.322, 0.012, 0.029, 0.052, 0.03).rotation.z = 0.56 * s
    cyl(sleeve, trim, 0, 0.219, 0, 0.075, 0.076, 0.024)
    if (s < 0) {
      box(sleeve, dark, 0, 0.511, -0.078, 0.114, 0.394, 0.134, 0.02)
      box(sleeve, white, 0, 0.516, -0.082, 0.129, 0.247, 0.116, 0.018)
      box(sleeve, dark, 0, 0.55, -0.159, 0.064, 0.047, 0.072, 0.01)
      for (const sign of [-1, 1]) {
        box(sleeve, trim, sign * 0.066, 0.506, -0.099, 0.009, 0.217, 0.032)
        box(sleeve, accent, sign * 0.052, 0.664, -0.134, 0.015, 0.123, 0.011)
      }
      cyl(sleeve, accent, 0, 0.713, -0.087, 0.043, 0.043, 0.029, 12)
      cyl(sleeve, dark, 0, 0.747, -0.087, 0.047, 0.047, 0.036, 12)
      box(sleeve, white, 0, 0.264, -0.071, 0.151, 0.237, 0.098, 0.025)
      box(sleeve, dark, 0, 0.322, -0.086, 0.125, 0.188, 0.117, 0.025)
      for (let j = 0; j < 3; j++) box(sleeve, accent, 0, 0.236 + j * 0.032, -0.144, 0.072, 0.014, 0.007)
      cyl(sleeve, white, 0, 0.411, -0.086, 0.062, 0.068, 0.034)
      cyl(sleeve, dark, 0, 0.43, -0.086, 0.05, 0.055, 0.014)
      cyl(sleeve, accent, 0, 0.44, -0.086, 0.039, 0.043, 0.012)
    }
    const leg = joint(root, s * 0.113, 0.883, 0)
    legs.push(leg)
    cyl(leg, pants, 0, -0.199, 0.015, 0.12, 0.088, 0.407, 16)
    ball(leg, pants, 0, -0.387, 0.024, 0.093, 0.115, 0.096)
    const knee = joint(leg)
    knees.push(knee)
    knee.position.set(0, -0.387, 0.024)
    cyl(knee, pants, 0, -0.187, -0.016, 0.092, 0.076, 0.37, 16).rotation.x = 0.068
    if (id === 2) box(leg, pants, s * 0.082, -0.233, 0, 0.063, 0.174, 0.157, 0.021)
    box(knee, dark, 0, -0.378, 0.027, 0.181, 0.16, 0.309, 0.052)
    box(knee, hood || id === 2 ? white : dark, 0, -0.466, 0.032, 0.19, 0.05, 0.328, 0.022)
  }
  box(body, white, 0.016, 1.074, 0.192, 0.117, 0.136, 0.017, 0.008)
  box(body, trim, 0.016, 1.115, 0.203, 0.113, 0.038, 0.006)
  box(body, dark, 0.016, 1.064, 0.204, 0.067, 0.013, 0.008)
  box(body, accent, 0, 1.27, -0.169, 0.29, 0.044, 0.021, 0.009)
  // Tailored field harness and role-coded radio pack. This is part of the
  // skinned cloth mesh so shoulder motion carries the hardware with it.
  const webbing = surface(0x253140),
    alloy = surface(0x6d7888)
  for (const s of [-1, 1]) {
    box(body, webbing, s * 0.142, 1.226, -0.132, 0.061, 0.429, 0.059, 0.014).rotation.z = -s * 0.12
    box(body, webbing, s * 0.15, 1.416, 0, 0.065, 0.065, 0.294, 0.023)
    box(body, dark, s * 0.168, 1.352, 0.132, 0.061, 0.118, 0.038, 0.011).rotation.z = -s * 0.28
    box(body, alloy, s * 0.164, 1.329, 0.155, 0.066, 0.027, 0.014, 0.003)
    box(body, webbing, s * 0.139, 1.021, -0.14, 0.078, 0.127, 0.073, 0.011)
    box(body, dark, s * 0.139, 1.034, -0.18, 0.078, 0.023, 0.014)
    const guard = arms[s > 0 ? 1 : 0]
    box(guard, dark, s * 0.068, -0.012, 0.006, 0.053, 0.113, 0.141, 0.022)
    box(guard, trim, s * 0.095, -0.012, 0.006, 0.012, 0.066, 0.103, 0.005)
    for (let i = 0; i < 3; i++)
      box(guard, white, s * 0.103, -0.012, (i - 1) * 0.023, 0.007, 0.043, 0.011).rotation.x = 0.37
    const leg = legs[s > 0 ? 1 : 0]
    box(leg, webbing, s * 0.074, -0.188, 0.02, 0.084, 0.173, 0.15, 0.018)
    box(leg, dark, s * 0.112, -0.153, 0.02, 0.023, 0.052, 0.161, 0.008)
    box(knees[s > 0 ? 1 : 0], webbing, 0, -0.02, 0.06, 0.152, 0.144, 0.094, 0.027)
    box(knees[s > 0 ? 1 : 0], dark, 0, -0.043, 0.109, 0.096, 0.033, 0.017, 0.006)
  }
  box(body, dark, 0, 1.222, -0.185, 0.258, 0.342, 0.12, 0.035)
  box(body, webbing, 0, 1.22, -0.245, 0.218, 0.292, 0.04, 0.021)
  box(body, trim, 0, 1.275, -0.271, 0.166, 0.095, 0.018, 0.007)
  for (const s of [-1, 1]) box(body, white, s * 0.034, 1.275, -0.282, 0.015, 0.07, 0.009)
  box(body, white, 0, 1.275, -0.282, 0.015, 0.09, 0.009).rotation.z = -0.86
  for (let j = 0; j < 4; j++)
    box(body, j === 0 ? accent : dark, 0, 1.18 - j * 0.022, -0.271, 0.146, 0.012, 0.018)
  cyl(body, dark, -0.096, 1.435, -0.211, 0.006, 0.009, 0.22, 6)
  box(body, accent, 0, 1.352, -0.264, 0.202, 0.019, 0.018)
  const detail = finish(root, [body, head, ...arms, ...legs, ...knees], accent)
  const shield = ball(
    root,
    new T.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.115 }),
    0,
    1,
    0,
    0.704,
    1.055,
    0.704,
  )
  // Independent shoulders, knees and neck keep the pose readable on the move.
  let phase = id * 1.7
  function pose(q, delta, now, distanceSq = 0) {
    detail(distanceSq)
    const speed = Math.hypot(q.vx, q.vz)
    const stride = Math.min(1, speed * 0.114),
      air = Math.min(1, Math.abs(q.vy) * 0.26)
    phase += Math.min(delta, 0.05) * Math.min(15, speed * 1.6)
    const step = Math.sin(phase) * stride
    const forward = (q.vx * Math.sin(q.yaw) + q.vz * Math.cos(q.yaw)) / Math.max(speed, 0.01)
    const side = (q.vx * Math.cos(q.yaw) - q.vz * Math.sin(q.yaw)) / Math.max(speed, 0.01)
    const rise = 0.008 * Math.sin(3 * now + id) + 0.023 * stride * Math.cos(phase * 2)
    body.position.y = rise
    head.position.y = 1.662 + rise
    head.rotation.x = -0.65 * q.pitch
    const bank = side * stride * 0.082
    body.rotation.z = bank
    body.position.x = bank * 1.04
    body.rotation.y = step * 0.11
    head.position.x = -bank * 0.55
    head.rotation.y = -step * 0.043
    head.rotation.z = -side * stride * 0.095
    for (let j = 0; j < 2; j++) {
      const s = j ? 1 : -1
      const bend = (0.34 + 0.32 * Math.cos(phase) * s) * stride + air * (j ? 0.32 : 0.82)
      legs[j].rotation.x = s * step * forward * 0.57 - bend * 0.55
      legs[j].rotation.z = s * step * side * 0.45 + s * 0.043
      knees[j].rotation.x = bend
      arms[j].position.y = 1.347 + rise
      arms[j].rotation.x = j
        ? step * 0.27 - 0.23 * air - (q.hook ? 0.85 : 0.13)
        : -q.pitch * 0.88 - 0.12 - Math.max(0, q.cool - (q.bot ? 0.9 : 0.41)) * 1.1
      arms[j].rotation.z = s * (0.065 * stride + 0.19 * air)
    }
  }
  return { root, pose, shield }
}

import { T, mesh, box, ball, batch, canvasMap, surface, light } from './graphics.js'
import { chargeTicks } from '../shared/world.mjs'

// Build one hull. The neutral airframe and pilot-colored panels use separate
// batches so a live substitution can swap liveries without rebuilding a model.
function hull() {
  const body = new T.Group(),
    panels = new T.Group()
  const armor = surface(0xf6eefb, 0.4, 0.37),
    steel = surface(0x312446, 0.64, 0.22),
    paint = surface(0xffffff, 0.32, 0.23)
  const edge = light(0xffffff, 2.4)
  for (const s of [1, -1]) {
    box(panels, paint, s * 0.65, 0, -0.11, 0.6, 0.16, 1.84, 0.07).rotation.y = -s * 0.75
    box(body, armor, s * 0.44, 0.12, 0.07, 0.32, 0.32, 1.74, 0.11).rotation.y = -s * 0.19
    box(body, steel, s * 0.51, 0.1, -0.79, 0.35, 0.34, 0.27, 0.06)
    box(panels, edge, s * 0.51, 0.13, -0.94, 0.3, 0.28, 0.13)
    box(body, armor, s * 0.95, 0.1, -0.61, 0.17, 0.24, 0.83, 0.06)
    box(panels, edge, s * 0.958, 0.23, -0.68, 0.069, 0.05, 0.47)
    for (let j = 0; j < 3; j++)
      box(body, steel, s * 0.47, 0.284, -0.47 + j * 0.112, 0.23, 0.032, 0.046).rotation.y = -s * 0.17
    box(panels, edge, s * 0.36, 0.267, 0.553, 0.039, 0.04, 0.62).rotation.y = -s * 0.19
  }
  ball(panels, paint, 0, 0.13, 0.23, 0.38, 0.3, 1.27)
  ball(body, steel, 0, 0.32, 0.28, 0.235, 0.21, 0.58)
  // Tapered canopy, wing-tip beacons and illuminated intake grilles.
  for (const s of [-1, 1]) {
    box(panels, edge, s * 0.27, 0.388, 0.19, 0.031, 0.036, 0.51).rotation.y = -s * 0.24
    box(panels, paint, s * 1.06, 0.19, -0.67, 0.083, 0.36, 0.54, 0.027).rotation.z = s * 0.32
    box(body, armor, s * 0.39, 0.24, -0.6, 0.062, 0.18, 0.43).rotation.x = 0.22
    for (let n = 0; n < 4; n++)
      box(panels, edge, s * (0.38 + n * 0.126), 0.16, -0.26 - n * 0.096, 0.058, 0.038, 0.17).rotation.y =
        s * 0.49
  }

  // Swept outer fins and cockpit glints read clearly even on a small screen.
  for (const side of [-1, 1]) {
    box(panels, edge, side * 1.2, 0.1, -0.68, 0.13, 0.12, 0.36).rotation.y = -side * 0.43
    box(body, armor, side * 0.106, 0.495, 0.39, 0.035, 0.03, 0.35).rotation.y = side * -0.18
  }
  // Diverging forward spars and a segmented hot core behind each engine.
  for (const s of [-1, 1]) {
    box(body, steel, s * 0.53, 0.086, 0.64, 0.18, 0.12, 1.08, 0.044).rotation.y = s * 0.026
    box(panels, paint, s * 0.53, 0.172, 0.65, 0.118, 0.09, 0.87, 0.028)
    box(panels, edge, s * 0.53, 0.219, 0.82, 0.043, 0.012, 0.37)
    for (let j = 0; j < 4; j++) {
      box(body, steel, s * 0.51, 0.14, -0.82 - j * 0.07, 0.35 - j * 0.029, 0.29 - j * 0.023, 0.033)
      box(panels, edge, s * 0.51, 0.14, -0.844 - j * 0.07, 0.31 - j * 0.028, 0.25 - j * 0.024, 0.022)
    }
  }
  return [batch(body), batch(panels)]
}

function collector(scene) {
  const pools = []
  function add(geometry, material, size, tint = false) {
    const o = new T.InstancedMesh(geometry, material, size)
    o.instanceMatrix.setUsage(T.DynamicDrawUsage)
    o.count = 0
    // Positions change every frame. Visibility is tested against the ortho
    // window before writing each instance, so no stale bounding sphere.
    o.frustumCulled = false
    if (tint)
      o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(size * 3), 3).setUsage(
        T.DynamicDrawUsage,
      )
    pools.push(o)
    scene.add(o)
    return o
  }
  function model(root, max, tint) {
    return root.children.map(({ geometry, material }) => add(geometry, material, max, tint))
  }
  function begin() {
    for (const o of pools) o.count = 0
  }
  function end() {
    for (const o of pools) {
      o.visible = !!o.count
      if (!o.count) continue
      o.instanceMatrix.needsUpdate = true
      if (o.instanceColor) o.instanceColor.needsUpdate = true
    }
  }
  return { add, model, begin, end }
}

function halos() {
  const map = canvasMap(96, 96, (c) => {
    const gradient = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    gradient.addColorStop(0, 'white')
    gradient.addColorStop(0.14, '#ffffffa0')
    gradient.addColorStop(0.52, '#ffffff26')
    gradient.addColorStop(1, '#ffffff00')
    c.fillStyle = gradient
    c.fillRect(0, 0, 96, 96)
  })
  map.anisotropy = 1
  return new T.MeshBasicMaterial({
    map,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.76,
  })
}

function crystal() {
  const c = new T.Group(),
    gold = light(0xffce42, 3.6)
  mesh(c, new T.OctahedronGeometry(0.59), gold).rotation.x = 0.62
  for (let i = 0; i < 3; i++) {
    const band = mesh(c, new T.RingGeometry(0.83, 0.93, 13, 1, 0, 1.72), gold)
    band.rotation.set(-Math.PI / 2, 0, i * ((Math.PI * 2) / 3))
  }
  return batch(c)
}

function capacitor() {
  const c = new T.Group(),
    blue = light(0x65faff, 4)
  ball(c, blue, 0, 0, 0, 0.37)
  for (let i = 0; i < 3; i++) {
    const band = mesh(c, new T.RingGeometry(0.605, 0.708, 12, 1, 0, 1.55), blue)
    band.rotation.set(-Math.PI / 2, 0, i * ((Math.PI * 2) / 3))
  }
  return batch(c)
}

function trail() {
  return {
    owner: null,
    cursor: 0,
    count: 0,
    points: Array.from({ length: 17 }, () => ({ x: 0, z: 0, time: -1 })),
  }
}

export function fleet(scene, camera, coreCount) {
  const { add, model, begin, end } = collector(scene)
  const [body, panels] = hull()
  const armor = model(body, 9, false),
    paint = model(panels, 9, true)
  const crystals = model(crystal(), coreCount, false)
  const reactors = model(capacitor(), 9, false)
  const history = Array.from({ length: 9 }, trail)
  const plumes = add(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.63,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    16 * 9,
    true,
  )
  // Fastest firing interval is 0.1395 s. A bolt remains for at most 1.7 s.
  const boltLimit = 16 * 9
  const bolts = add(new T.SphereGeometry(1, 8, 5), light(0xffffff, 5), boltLimit, true)
  const halosPool = add(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    halos(),
    boltLimit + coreCount + 27,
    true,
  )
  const shields = add(new T.RingGeometry(1.58, 1.66, 64).rotateX(-Math.PI / 2), light(0xffffff, 2), 9, true)
  const segment = new T.Object3D(),
    tint = new T.Color(),
    livery = new T.Color()
  const orange = new T.Color(0xff9b21),
    cyan = new T.Color(0x06baff)
  const boltColors = [0xff54fe, 0x9c8cff, 0x1adeff].map((v) => new T.Color(v))
  const boltLights = [0xffcdff, 0xe7dcff, 0x6cfaff].map((v) => new T.Color(v))
  const transform = (x, y, z, yaw, w, h = w, d = w, bank = 0) => {
    segment.position.set(x, y, z)
    segment.rotation.set(0, yaw, bank)
    segment.scale.set(w, h, d)
    segment.updateMatrix()
  }
  function emit(o, color) {
    if (o.count === o.instanceMatrix.count) return
    if (color) o.setColorAt(o.count, color)
    o.setMatrixAt(o.count++, segment.matrix)
  }
  function glow(x, y, z, size, color, length = size, yaw = 0) {
    transform(x, y, z, yaw, size, 1, length)
    emit(halosPool, color)
  }
  function onscreen(x, z) {
    return (
      Math.abs(x - camera.position.x) < camera.right + 4 && Math.abs(z - camera.position.z) < camera.top + 4
    )
  }
  function exhaust(q, time, path) {
    const { points } = path
    if (path.owner !== q.id) {
      path.count = 0
      path.owner = q.id
    }
    if (!path.count || time - points[path.cursor].time >= 0.014) {
      path.cursor = (path.cursor + 1) % points.length
      const pt = points[path.cursor]
      pt.time = time
      pt.x = q.x
      pt.z = q.z
      path.count = Math.min(points.length, path.count + 1)
    }
    let a = points[path.cursor]
    for (let n = 1; n < path.count; n++) {
      const b = points[(path.cursor - n + points.length) % points.length]
      if (time - b.time > 0.33) break
      const dx = a.x - b.x,
        dz = a.z - b.z
      const fade = 1 - n / 17
      const length = Math.sqrt(dx * dx + dz * dz)
      if (length > 0.025) {
        transform(
          (a.x + b.x) / 2,
          -0.49,
          (a.z + b.z) / 2,
          Math.atan2(dx, dz),
          fade * (q.launch ? 0.55 : 0.23),
          0.1,
          length,
        )
        emit(plumes, tint.copy(livery).multiplyScalar(fade))
      }
      a = b
    }
  }
  return (state, now) => {
    begin()
    for (let i = 0; i < state.cores.length; i++) {
      const c = state.cores[i]
      if (!onscreen(c.x, c.z)) continue
      const size = 1 + 0.12 * Math.sin(now * 4 + i)
      transform(c.x, 0, c.z, now * 1.6 + i, size)
      for (const o of crystals) emit(o)
      glow(c.x, 0, c.z, size * 4, orange)
    }
    for (let i = 0; i < state.players.length; i++) {
      const q = state.players[i]
      const path = history[i]
      if (q.dead || q.left || !onscreen(q.x, q.z)) {
        path.count = 0
        continue
      }
      const sx = Math.sin(q.yaw),
        sz = Math.cos(q.yaw)
      const bank = Math.max(-0.38, Math.min(0.38, (q.vx * sz - q.vz * sx) * 0.027))
      livery.set(q.color)
      transform(q.x, 0, q.z, q.yaw, 1, 1, 1, bank + 0.064 * Math.sin(now * 4))
      for (const o of armor) emit(o)
      for (const o of paint) emit(o, livery)
      exhaust(q, now, path)
      if (q.shield > 0 || q.guard > 0) {
        transform(q.x, 0.04, q.z, 0, 0.99 + 0.04 * Math.sin(now * 9))
        emit(shields, q.guard ? tint.setHex(0x38caff).multiplyScalar(2) : livery)
      }
      if (q.charge) {
        const power = q.charge / chargeTicks
        const size = 0.32 + power * 0.98 + 0.07 * Math.sin(now * 22)
        const x = q.x + sx * 1.4,
          z = q.z + sz * 1.4
        transform(x, 0.32, z, now * (3 + power * 1.7), size)
        for (const o of reactors) emit(o)
        glow(x, 0.42, z, 3.5 * size, cyan)
      }
      const jet = q.launch ? 5.4 : 1.65 + Math.sqrt(q.vx * q.vx + q.vz * q.vz) * 0.105
      const flame = q.overdrive ? tint.setHex(0xff55db) : livery
      const offset = 0.86 + jet * 0.22
      for (let side = -0.5; side <= 0.5; side++) {
        glow(
          q.x - sx * offset + sz * side,
          0,
          q.z - sz * offset - sx * side,
          q.launch ? 1.75 : 1.09,
          flame,
          jet,
          q.yaw,
        )
      }
    }
    for (const b of state.bolts) {
      if (!onscreen(b.x, b.z)) continue
      const power = (b.power || 1) - 1,
        yaw = Math.atan2(b.vx, b.vz)
      transform(b.x, 0, b.z, yaw, 0.115 + power * 0.164, 0.115 + power * 0.09, 0.47 + power * 0.45)
      emit(bolts, boltLights[power])
      glow(b.x, 0.13, b.z, 1.72 + power * 1.34, boltColors[power], 2.5 + power * 1.64, yaw)
    }
    end()
  }
}

import { stations, items } from './pickups.js'
import { clamp, chargeTicks } from '../shared/world.mjs'
import {
  T,
  retireModels,
  group,
  mesh,
  box,
  ball,
  ring,
  light,
  surface,
  glow,
  batch,
  texture,
  seeded,
} from './graphics.js'

function ship(scene, color) {
  const root = group(scene),
    body = group(root)
  const armor = surface(0xf6eefb, 0.4, 0.37),
    steel = surface(0x312446, 0.64, 0.22),
    paint = surface(color, 0.32, 0.23)
  const edge = light(color, 2.4)
  for (const s of [1, -1]) {
    box(body, paint, s * 0.65, 0, -0.11, 0.6, 0.16, 1.84, 0.07).rotation.y = -s * 0.75
    box(body, armor, s * 0.44, 0.12, 0.07, 0.32, 0.32, 1.74, 0.11).rotation.y = -s * 0.19
    box(body, steel, s * 0.51, 0.1, -0.79, 0.35, 0.34, 0.27, 0.06)
    box(body, edge, s * 0.51, 0.13, -0.94, 0.3, 0.28, 0.13)
    box(body, armor, s * 0.95, 0.1, -0.61, 0.17, 0.24, 0.83, 0.06)
    box(body, edge, s * 0.958, 0.23, -0.68, 0.069, 0.05, 0.47)
    for (let j = 0; j < 3; j++)
      box(body, steel, s * 0.47, 0.284, -0.47 + j * 0.112, 0.23, 0.032, 0.046).rotation.y = -s * 0.17
    box(body, edge, s * 0.36, 0.267, 0.553, 0.039, 0.04, 0.62).rotation.y = -s * 0.19
  }
  ball(body, paint, 0, 0.13, 0.23, 0.38, 0.3, 1.27)
  ball(body, steel, 0, 0.32, 0.28, 0.235, 0.21, 0.58)
  // Tapered canopy, wing-tip beacons and illuminated intake grilles.
  for (const s of [-1, 1]) {
    box(body, edge, s * 0.27, 0.388, 0.19, 0.031, 0.036, 0.51).rotation.y = -s * 0.24
    box(body, paint, s * 1.06, 0.19, -0.67, 0.083, 0.36, 0.54, 0.027).rotation.z = s * 0.32
    box(body, armor, s * 0.39, 0.24, -0.6, 0.062, 0.18, 0.43).rotation.x = 0.22
    for (let n = 0; n < 4; n++)
      box(body, edge, s * (0.38 + n * 0.126), 0.16, -0.26 - n * 0.096, 0.058, 0.038, 0.17).rotation.y =
        s * 0.49
  }
  batch(body)
  const reactor = group(root, 0, 0.3, 1.4)
  const blue = light(0x65faff, 4)
  ball(reactor, blue, 0, 0, 0, 0.37)
  glow(reactor, 0x06baff, 0, 0, 0, 3.5)
  for (let i = 0; i < 3; i++) {
    const arc = mesh(reactor, new T.TorusGeometry(0.68, 0.043, 6, 27, 1.55), blue)
    arc.rotation.set(Math.PI / 2, 0, (i * Math.PI * 2) / 3)
  }
  const shield = ring(root, light(color, 1.9), 0, 0.04, 0, 1.62, 0.026)
  const jets = [-1, 1].map((i) => glow(root, color, i * 0.5, 0, -1.12, 1.65, 0.9))
  // A single draw per trail, even with a full room.
  const trail = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    16,
  )
  trail.frustumCulled = false
  scene.add(trail)
  const samples = [],
    segment = new T.Object3D()
  const tint = new T.Color()
  for (let j = 0; j < 16; j++) trail.setColorAt(j, tint.setScalar(1 - j / 16))
  function exhaust(q, time) {
    trail.count = 0
    if (!root.visible) {
      samples.length = 0
      return
    }
    if (!samples.length || time - samples[0].time > 0.014) samples.unshift({ time, x: q.x, z: q.z })
    if (samples.length > 17) samples.pop()
    for (let n = 0; n + 1 < samples.length; n++) {
      const a = samples[n],
        b = samples[n + 1]
      if (time - b.time > 0.33) break
      segment.position.set((a.x + b.x) / 2, -0.49, (a.z + b.z) / 2)
      segment.rotation.y = Math.atan2(a.x - b.x, a.z - b.z)
      segment.scale.set((1 - n / 16) * (q.launch ? 0.55 : 0.24), 0.1, Math.hypot(a.x - b.x, a.z - b.z) * 0.94)
      segment.updateMatrix()
      trail.setMatrixAt(trail.count++, segment.matrix)
    }
    trail.instanceMatrix.needsUpdate = true
  }
  return { root, body, jets, exhaust, reactor, shield, trail }
}
export function space({ scene, camera, burst }, me, { rocks, halfX, halfZ, coreCount, pickups }) {
  const updateStations = stations(scene, pickups)
  camera.position.set(0, 60, 0)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  const rim = new T.DirectionalLight(0xaf47ff, 3.8)
  rim.position.set(10, -2, 6)
  scene.add(rim)
  const stone = texture('basalt', 2, 1)
  const stones = rocks.map(([x, z, r]) => {
    const g = new T.IcosahedronGeometry(r, 3),
      v = g.attributes.position
    for (let i = 0; i < v.count; i++) {
      const a = v.getX(i),
        b = v.getY(i),
        c = v.getZ(i)
      const k = 0.952 + 0.105 * Math.sin(a * 4) * Math.sin(b * 5 + c) + 0.063 * Math.cos(3 * c)
      v.setXYZ(i, k * a, k * b, k * c)
    }
    g.computeVertexNormals()
    return mesh(
      scene,
      g,
      surface(0xd1b7df, 0.21, 0.82, { flatShading: true, map: stone, bumpMap: stone, bumpScale: 0.16 }),
      x,
      0,
      z,
    )
  })
  const random = seeded(421)
  const debris = group(scene)
  const fragments = surface(0x88729b, 0.34, 0.68, { map: stone, flatShading: true })
  const stars = light(0xbec8ff, 1.8),
    violet = light(0xd092ff, 2.35),
    metal = surface(0x292748)
  for (let n = 0; n < (330 * halfX) / 32; n++) {
    const x = (random() * 2 - 1) * (halfX + 15),
      z = (random() * 2 - 1) * (halfZ + 9)
    const size =
      Math.abs(x) > halfX + 1 || Math.abs(z) > halfZ + 1
        ? 0.07 + random() ** 3 * 1.19
        : 0.029 + random() * 0.074
    mesh(debris, new T.IcosahedronGeometry(size, 0), size < 0.07 ? stars : fragments, x, -8 - random() * 6, z)
  }
  for (const s of [-1, 1]) {
    for (const row of [true, false]) {
      const g = group(debris)
      g.rotation.y = row ? 0 : Math.PI / 2
      const length = row ? halfX : halfZ,
        edge = (row ? halfZ : halfX) * s
      box(g, metal, 0, -0.09, edge, length * 2, 0.14, 0.36)
      for (let j = -length; j <= length; j += 2) {
        box(g, violet, j, 0, edge, 0.84, 0.054, 0.115)
        if (j % 4 === 0) box(g, stars, j, 0.01, edge - s * 0.19, 0.087, 0.056, 0.34)
      }
    }
  }
  batch(debris)
  const gold = light(0xffce42, 3.9),
    cores = [],
    ships = new Map(),
    bolts = []
  for (let j = 0; j < coreCount; j++) {
    const c = group(scene)
    mesh(c, new T.OctahedronGeometry(0.59), gold).rotation.x = 0.62
    ring(c, gold, 0, 0, 0, 1.02, 0.022).rotation.x = 0.74
    ring(c, gold, 0, 0, 0, 0.82, 0.04)
    glow(c, 0xff9b21, 0, 0, 0, 4)
    cores.push(c)
  }
  const outline = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(
      [
        [-halfX, -halfZ],
        [halfX, -halfZ],
        [halfX, halfZ],
        [-halfX, halfZ],
      ].map(([x, z]) => new T.Vector3(x, 0, z)),
    ),
    new T.LineBasicMaterial({ color: 0xbb75ff }),
  )
  scene.add(outline)
  const flecks = []
  for (let k = 0; k < 1300; k++)
    flecks.push((random() - 0.5) * (halfX * 2 + 88), -4 - random() * 23, (random() - 0.5) * (halfZ * 2 + 60))
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.Float32BufferAttribute(flecks, 3))
  const field = new T.Points(
    dust,
    new T.PointsMaterial({ size: 1.5, color: 0xb1beff, opacity: 0.64, transparent: true, depthWrite: false }),
  )
  scene.add(field)
  const ripples = []
  function wave(x, z, color) {
    let o = ripples.find((a) => !a.visible)
    if (!o) {
      o = ring(
        scene,
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
        0,
        0,
        0,
        1,
        0.021,
      )
      ripples.push(o)
    }
    o.visible = true
    o.position.set(x, -0.25, z)
    o.material.opacity = 0.95
    o.material.color.setHex(color).multiplyScalar(2)
    o.scale.setScalar(0.55)
  }
  return (state, p, now, delta, events) => {
    updateStations(now, state)
    retireModels(ships, state.players)
    field.position.set(camera.position.x * 0.22 + Math.sin(now * 0.11) * 3, 0, camera.position.z * 0.18)
    for (const o of ripples)
      if (o.visible) {
        o.scale.setScalar(o.scale.x + delta * 10)
        o.material.opacity -= delta * 1.7
        if (o.material.opacity <= 0) o.visible = false
      }
    // Keep the ship in the middle until the outer border approaches.
    const w = Math.max(0, halfX - camera.right * 0.58),
      h = Math.max(0, halfZ - camera.top * 0.58)
    camera.position.x = clamp(p.x, -w, w)
    camera.position.z = clamp(p.z, -h, h)
    for (const [n, s] of stones.entries()) {
      s.rotation.y = now * 0.08 + n
      s.rotation.x = now * 0.095 + n
    }
    state.cores.forEach((c, n) => {
      cores[n].position.set(c.x, 0, c.z)
      cores[n].rotation.y = now * 2
      cores[n].scale.setScalar(1 + 0.18 * Math.sin(now * 4 + n))
    })
    for (const q of state.players) {
      if (!ships.has(q.id)) ships.set(q.id, ship(scene, q.color))
      const { root, body, jets, exhaust, reactor, shield } = ships.get(q.id)
      const power = q.charge / chargeTicks
      reactor.visible = power > 0
      reactor.rotation.y = now * (3 + power * 1.7)
      reactor.scale.setScalar(0.32 + power * 0.98 + 0.07 * Math.sin(now * 22))
      shield.visible = q.shield > 0 || q.guard > 0
      shield.material.color.set(q.guard ? 0x38caff : q.color).multiplyScalar(q.guard ? 4 : 1.9)
      for (const jet of jets) jet.material.color.set(q.overdrive ? 0xff55db : q.color)
      shield.scale.setScalar(0.95 + 0.045 * Math.sin(now * 9))
      root.visible = !q.dead && !q.left
      exhaust(q, now)
      root.position.set(q.x, 0, q.z)
      root.rotation.y = q.yaw
      body.rotation.z = Math.sin(now * 4) * 0.15
      for (const j of jets) j.scale.setScalar(q.launch ? 4 : 1.25 + Math.hypot(q.vx, q.vz) * 0.065)
    }
    for (const b of bolts) b.visible = false
    for (const [n, b] of state.bolts.entries()) {
      if (!bolts[n]) {
        const o = group(scene)
        ball(o, light(0xffcdff, 5), 0, 0, 0, 0.115, 0.11, 0.47)
        glow(o, 0xff54fe, 0, 0, 0, 1.9)
        bolts.push(o)
      }
      const a = bolts[n]
      const power = b.power || 1
      a.children[1].material.color.setHex(power === 3 ? 0x1adeff : power === 2 ? 0x9c8cff : 0xff54fe)
      a.children[0].material.color.setHex(power === 3 ? 0x6cfaff : 0xffcdff).multiplyScalar(5)
      a.scale.set(1 + (power - 1) * 1.42, 1 + 0.79 * (power - 1), 1 + 0.95 * (power - 1))
      a.position.set(b.x, 0, b.z)
      a.rotation.y = Math.atan2(b.vx, b.vz)
      a.visible = true
    }
    for (const e of events) {
      if (e.type === 'pickup') {
        wave(e.x, e.z, Number.parseInt(items[e.kind].color.slice(1), 16))
        burst(e.x, 0.12, e.z, items[e.kind].color, 22, 6)
      }
      if (e.type === 'pulse') {
        wave(e.x, e.z, 0x34f8ff)
        burst(e.x, 0.15, e.z, 0x48dfff, 14, 4)
      }
      if (e.type === 'tag') wave(e.x, e.z, 0xff46fe)
      if (e.type === 'core') wave(e.x, e.z, 0xffbd31)
      if (e.type === 'tag') burst(e.x, 0, e.z, 0xff4fbf, 46)
      if (e.type === 'core') burst(e.x, 0, e.z, 0xffdb45, 11, 4)
    }
  }
}

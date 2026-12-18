import { stations, items } from './pickups.js'
import { clamp } from '../shared/world.mjs'
import {
  T,
  texture,
  seeded,
  surface,
  light,
  group,
  mesh,
  box,
  ring,
  pi,
  batch,
  canvasMap,
} from './graphics.js'
import { fleet } from './fleet.js'
import { sector } from './sectors.js'

// Every boulder uses the same low-frequency silhouette at a different
// orientation. The rendered boundary stays close to its collision radius.
function asteroidBelt(scene, camera, rocks, stone, profile) {
  const g = new T.IcosahedronGeometry(1, 4)
  const v = g.attributes.position
  const colors = new Float32Array(v.count * 3)
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i)
    const noise = Math.sin(x * 8 + z) * Math.sin(y * 7 - z * 2) + 0.55 * Math.cos(z * 11 + x)
    const k = 0.973 + noise * 0.076
    v.setXYZ(i, k * x, k * y, k * z)
    colors.fill(0.91 + noise * 0.22, i * 3, i * 3 + 3)
  }
  g.computeVertexNormals()
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  const rock = surface(profile.rock, 0.14, 0.75, {
    flatShading: true,
    map: stone,
    bumpMap: stone,
    bumpScale: 0.16,
    vertexColors: true,
  })
  const pool = new T.InstancedMesh(g, rock, rocks.length)
  pool.frustumCulled = false
  pool.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(pool)
  const pose = new T.Object3D()
  return (now) => {
    pool.count = 0
    for (let i = 0; i < rocks.length; i++) {
      const [x, z, r] = rocks[i]
      if (
        Math.abs(x - camera.position.x) > camera.right + r * 1.12 ||
        Math.abs(z - camera.position.z) > camera.top + r * 1.12
      )
        continue
      pose.position.set(x, 0, z)
      pose.rotation.set(i + now * (0.06 + (i % 3) * 0.028), i * 2.4 - now * 0.085, i * 1.7)
      pose.scale.setScalar(r)
      pose.updateMatrix()
      pool.setMatrixAt(pool.count++, pose.matrix)
    }
    if (pool.count) pool.instanceMatrix.needsUpdate = true
  }
}

// Build instanced scenery directly instead of creating and merging hundreds
// of individual fragment, rail and perimeter light geometries during startup.
function perimeter(scene, halfX, halfZ, stone, profile) {
  const random = seeded(profile.seed)
  const p = new T.Object3D()
  const flecks = []
  function instances(g, mat, size) {
    const pool = new T.InstancedMesh(g, mat, size)
    pool.count = 0
    scene.add(pool)
    return (x, y, z, w, h = w, d = w, angle = 0) => {
      p.position.set(x, y, z)
      p.rotation.set(0, angle, 0)
      p.scale.set(w, h, d)
      p.updateMatrix()
      pool.setMatrixAt(pool.count++, p.matrix)
    }
  }
  const count = Math.round((330 * halfX) / 32)
  const debris = instances(
    new T.IcosahedronGeometry(1, 0),
    surface(0x807492, 0.32, 0.69, { map: stone, flatShading: true }),
    count,
  )
  for (let n = 0; n < count; n++) {
    const x = (random() * 2 - 1) * (halfX + 15)
    const z = (random() * 2 - 1) * (halfZ + 9)
    if (Math.abs(x) > halfX + 1 || Math.abs(z) > halfZ + 1) {
      const size = 0.07 + random() ** 3 * 1.19
      debris(x, -10 - random() * 6, z, size, size * 1.25, size * 0.83, random() * 6)
    } else flecks.push(x, -8 - random() * 6, z)
  }
  const rail = instances(new T.BoxGeometry(1, 1, 1), surface(0x332d4e), 4)
  const lamps = instances(new T.BoxGeometry(1, 1, 1), light(profile.edge, 2.3), 450)
  const beacons = instances(new T.BoxGeometry(1, 1, 1), light(0xc6d8ff, 2.45), 116)
  for (const s of [-1, 1]) {
    for (const row of [true, false]) {
      const length = row ? halfX : halfZ
      const edge = (row ? halfZ : halfX) * s
      const put = (add, along, across, w, d) => {
        if (row) add(along, 0, across, w, 0.07, d)
        else add(across, 0, along, d, 0.07, w)
      }
      if (row) rail(0, -0.15, edge, length * 2, 0.15, 0.46)
      else rail(edge, -0.15, 0, 0.46, 0.15, length * 2)
      put(lamps, 0, edge - s * 0.21, length * 2, 0.045)
      for (let j = -length; j < length; j += 2) {
        put(lamps, j + 0.6, edge, 1.16, 0.105)
        put(lamps, j + 1.48, edge, 0.23, 0.105)
        if (j % 4 === 0) put(beacons, j, edge - s * 0.14, 0.1, 0.57)
      }
    }
  }
  for (let k = 0; k < 1300; k++)
    flecks.push((random() - 0.5) * (halfX * 2 + 88), -4 - random() * 23, (random() - 0.5) * (halfZ * 2 + 60))
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.Float32BufferAttribute(flecks, 3))
  const field = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 1.45,
      color: profile.edge,
      opacity: 0.64,
      transparent: true,
      depthWrite: false,
    }),
  )
  scene.add(field)
  return field
}

export function space({ scene, camera, burst }, me, level) {
  const { rocks, halfX, halfZ, coreCount, pickups } = level
  const stone = texture('basalt', 2, 1)
  const profile = sector(scene, camera, level, stone)
  const updateStations = stations(scene, pickups)
  const updateFleet = fleet(scene, camera, coreCount)
  camera.position.set(0, 60, 0)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  const rim = new T.DirectionalLight(profile.rim, 4.3)
  rim.position.set(10, -2, 6)
  scene.add(rim)
  const updateRocks = asteroidBelt(scene, camera, rocks, stone, profile)
  // Neteam orbital relays sit below the flight plane and mark the edges of playable space.
  const relays = group(scene)
  const steel = surface(0x596884, 0.49, 0.43),
    ceramic = surface(0xcbd1da, 0.31, 0.26)
  const cells = surface(0x183472, 0.45, 0.38)
  const lamp = light(profile.edge, 2.3)
  const decal = new T.MeshBasicMaterial({
    map: canvasMap(768, 144, (c) => {
      c.fillStyle = '#0e1b37'
      c.fillRect(0, 0, 768, 144)
      c.fillStyle = '#f77327'
      c.fillRect(16, 20, 12, 104)
      c.fillStyle = '#edffff'
      c.font = 'bold 65px Arial'
      c.fillText('NETEAM SOLUTIONS', 49, 93, 675)
    }),
  })
  for (const s of [-1, 1]) {
    const g = group(relays, s * (halfX + 4), -5, 0)
    for (const sign of [-1, 1]) {
      const wing = group(g, 0, 0, sign * 7)
      box(wing, ceramic, 0, 0, 0, 0.53, 0.46, 12)
      for (let j = 0; j < 5; j++) {
        box(wing, steel, 0, 0.1, j * 1.78 - 3.6, 4.55, 0.15, 1.72)
        for (let k = -3; k <= 3; k++) box(wing, cells, k * 0.629, 0.2, j * 1.78 - 3.6, 0.57, 0.14, 1.59)
      }
      box(wing, lamp, 0, 0.21, sign * 4.5, 4.57, 0.09, 0.082)
    }
    ring(g, steel, 0, 0, 0, 3, 0.39)
    ring(g, lamp, 0, 0.364, 0, 3, 0.054)
    box(g, ceramic, 0, 0, 0, 4.9, 1.46, 2.13, 0.23)
    mesh(g, new T.PlaneGeometry(5.42, 1.12), decal, 0, 0.8, 0).rotation.x = -pi / 2
  }
  batch(relays)
  const field = perimeter(scene, halfX, halfZ, stone, profile)
  const ripples = []
  function wave(x, z, color) {
    let o = ripples.find((a) => !a.visible)
    if (!o) {
      o = new T.Mesh(
        new T.RingGeometry(0.964, 1, 56).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
      )
      scene.add(o)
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
    profile.pan()
    field.position.set(camera.position.x * 0.22 + Math.sin(now * 0.11) * 3, 0, camera.position.z * 0.18)
    updateRocks(now)
    updateFleet(state, now)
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

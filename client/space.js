import { T, group, mesh, box, ball, ring, light, surface, glow, batch, texture } from './graphics.js'
import { rocks } from '../shared/world.mjs'

function ship(scene, color) {
  const root = group(scene),
    body = group(root)
  const armor = surface(0xf6eefb, 0.4, 0.37),
    steel = surface(0x312446, 0.64, 0.22),
    paint = surface(color, 0.32, 0.23)
  for (const s of [1, -1]) {
    box(body, paint, s * 0.65, 0, -0.11, 0.6, 0.16, 1.84, 0.07).rotation.y = -s * 0.75
    box(body, armor, s * 0.44, 0.12, 0.07, 0.32, 0.32, 1.74, 0.11).rotation.y = -s * 0.19
    box(body, steel, s * 0.51, 0.1, -0.79, 0.35, 0.34, 0.27, 0.06)
    box(body, light(color), s * 0.51, 0.13, -0.94, 0.3, 0.28, 0.13)
    box(body, armor, s * 0.95, 0.1, -0.61, 0.17, 0.24, 0.83, 0.06)
  }
  ball(body, paint, 0, 0.13, 0.23, 0.38, 0.3, 1.27)
  ball(body, steel, 0, 0.32, 0.28, 0.235, 0.21, 0.58)
  batch(body)
  const jets = [-1, 1].map((i) => glow(root, color, i * 0.5, 0, -1.12, 1.65, 0.9))
  return { root, body, jets }
}
export function space({ scene, camera, burst }, me) {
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
  const gold = light(0xffe679),
    cores = [],
    ships = new Map(),
    bolts = []
  for (let j = 0; j < 7; j++) {
    const c = group(scene)
    mesh(c, new T.OctahedronGeometry(0.53), gold)
    ring(c, gold, 0, 0, 0, 0.82, 0.04)
    glow(c, 0xff9b21, 0, 0, 0, 4)
    cores.push(c)
  }
  const outline = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(
      [
        [-32, -20],
        [32, -20],
        [32, 20],
        [-32, 20],
      ].map(([x, z]) => new T.Vector3(x, 0, z)),
    ),
    new T.LineBasicMaterial({ color: 0xbb75ff }),
  )
  scene.add(outline)
  return (state, p, now, delta, events) => {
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
      const { root, body, jets } = ships.get(q.id)
      root.visible = !q.dead && !q.left
      root.position.set(q.x, 0, q.z)
      root.rotation.y = q.yaw
      body.rotation.z = Math.sin(now * 4) * 0.15
      for (const j of jets) j.scale.setScalar(q.launch ? 4 : 1.25 + Math.hypot(q.vx, q.vz) * 0.065)
    }
    for (const b of bolts) b.visible = false
    for (const [n, b] of state.bolts.entries()) {
      if (!bolts[n]) {
        const o = group(scene)
        ball(o, light(0xffffff), 0, 0, 0, 0.115, 0.11, 0.47)
        glow(o, 0xff54fe, 0, 0, 0, 1.9)
        bolts.push(o)
      }
      const a = bolts[n]
      a.position.set(b.x, 0, b.z)
      a.rotation.y = Math.atan2(b.vx, b.vz)
      a.visible = true
    }
    for (const e of events) {
      if (e.type === 'tag') burst(e.x, 0, e.z, 0xff4fbf, 46)
      if (e.type === 'core') burst(e.x, 0, e.z, 0xffdb45, 11, 4)
    }
  }
}

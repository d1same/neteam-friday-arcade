import { T, group, box, ring, light, mesh, batch, glow, canvasMap } from './graphics.js'
export const items = {
  repair: { symbol: '+', color: '#45ffa2', name: 'Repair +2 HP' },
  guard: { symbol: '⬡', color: '#38caff', name: 'Shield · 5s' },
  overdrive: { symbol: 'ϟ', color: '#ff67e9', name: 'Overcharge · 8s' },
}
export function stations(scene, placements) {
  const docks = placements.map(({ x, z, kind }) => {
    const { color } = items[kind]
    const g = group(scene, x, 0.15, z)
    const bright = light(color, 2)
    const disk = mesh(g, new T.CircleGeometry(1.48, 48), new T.MeshBasicMaterial({ color: 0x0b1529 }))
    disk.rotation.x = -Math.PI / 2
    const token = group(g)
    const map = canvasMap(128, 128, (c) => {
      c.fillStyle = color
      c.strokeStyle = color
      c.lineWidth = 11
      c.lineJoin = 'round'
      if (kind === 'repair') {
        c.fillRect(49, 8, 30, 112)
        c.fillRect(8, 49, 112, 30)
      } else if (kind === 'guard') {
        c.beginPath()
        c.moveTo(64, 10)
        c.lineTo(108, 25)
        c.quadraticCurveTo(111, 89, 64, 117)
        c.quadraticCurveTo(17, 89, 20, 25)
        c.closePath()
        c.stroke()
        c.fillRect(58, 36, 12, 51)
      } else {
        c.beginPath()
        c.moveTo(67, 4)
        c.lineTo(19, 74)
        c.lineTo(54, 74)
        c.lineTo(44, 125)
        c.lineTo(108, 47)
        c.lineTo(74, 47)
        c.lineTo(91, 4)
        c.fill()
      }
    })
    mesh(
      token,
      new T.PlaneGeometry(2.18, 2.18),
      new T.MeshBasicMaterial({ map, transparent: true }),
      0,
      0.2,
      0,
    ).rotation.x = -Math.PI / 2
    ring(token, bright, 0, 0.06, 0, 1.47, 0.063)
    const outer = group(token)
    for (let j = 0; j < 12; j++) {
      const angle = (Math.PI * j) / 6
      box(
        outer,
        bright,
        Math.sin(angle) * 1.78,
        0.035,
        Math.cos(angle) * 1.78,
        j % 3 ? 0.24 : 0.72,
        0.07,
        0.11,
      ).rotation.y = angle
    }
    batch(outer)
    glow(token, color, 0, 0.03, 0, 5, 0.28)
    return { outer, token, disk }
  })
  return (now, state) => {
    for (const [k, { outer, token, disk }] of docks.entries()) {
      const remaining = state.respawns[k] - Math.max(0, state.tick)
      token.visible = remaining <= 0
      disk.visible = token.visible || remaining < 150
      outer.rotation.y = now * (0.9 + 0.18 * k)
      outer.scale.setScalar(0.98 + Math.sin(now * 4 + k) * 0.052)
    }
  }
}

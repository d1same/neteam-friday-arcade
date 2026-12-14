import { T, group, box, light, mesh, batch, canvasMap } from './graphics.js'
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
    const refill = mesh(
      g,
      new T.RingGeometry(1.33, 1.45, 64, 1, Math.PI / 2),
      new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.52, depthWrite: false }),
    )
    refill.rotation.x = -Math.PI / 2
    const token = group(g)
    // Bake the tinted lens, light spill and symbol into one transparent quad.
    const map = canvasMap(256, 256, (c) => {
      c.translate(64, 64)
      const halo = c.createRadialGradient(64, 64, 0, 64, 64, 128)
      halo.addColorStop(0, '#0e1d32')
      halo.addColorStop(0.37, color + '45')
      halo.addColorStop(0.57, color + '3a')
      halo.addColorStop(1, color + '00')
      c.fillStyle = halo
      c.fillRect(-64, -64, 256, 256)
      c.beginPath()
      c.arc(64, 64, 76, 0, Math.PI * 2)
      c.fillStyle = '#0b1529de'
      c.fill()
      c.fillStyle = halo
      c.fill()
      c.lineWidth = 5
      c.strokeStyle = color
      c.stroke()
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
      new T.PlaneGeometry(4.92, 4.92),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
      0,
      0.2,
      0,
    ).rotation.x = -Math.PI / 2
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
    return { outer, token, refill }
  })
  return (now, state) => {
    for (let k = 0; k < docks.length; k++) {
      const { outer, token, refill } = docks[k]
      const remaining = state.respawns[k] - Math.max(0, state.tick)
      token.visible = remaining <= 0
      refill.visible = !token.visible
      if (refill.visible) {
        const steps = Math.floor(64 * Math.max(0, 1 - remaining / (14 * 60)))
        refill.geometry.setDrawRange(0, steps * 6)
        continue
      }
      outer.rotation.y = now * (0.9 + 0.18 * k)
      outer.scale.setScalar(0.98 + Math.sin(now * 4 + k) * 0.052)
    }
  }
}

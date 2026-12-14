import { T, seeded } from './graphics.js'
import { config } from './audio.js'

// A short rush of peripheral streaks during high-acceleration moves.
// The center stays clear, with no camera displacement or aiming changes.
export function velocity(camera, color) {
  if (config.quality === 'Performance' || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return () => {}
  const count = 56,
    geo = new T.BufferGeometry(),
    rand = seeded(919)
  const positions = new T.BufferAttribute(new Float32Array(count * 6), 3)
  geo.setAttribute('position', positions)
  const material = new T.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const streaks = new T.LineSegments(geo, material)
  streaks.frustumCulled = false
  streaks.renderOrder = 40
  camera.add(streaks)
  const points = Array.from({ length: count }, (_, j) => {
    const a = ((j + rand()) * Math.PI * 2) / count
    return {
      x: Math.cos(a),
      y: Math.sin(a),
      offset: rand(),
      rate: 1.1 + rand(),
      length: 0.08 + rand() * 0.25,
    }
  })
  return (now, amount, dt) => {
    material.opacity += (amount * 0.32 - material.opacity) * Math.min(dt * 12, 1)
    streaks.visible = material.opacity > 0.012
    if (!streaks.visible) return
    const h = Math.tan((camera.fov * Math.PI) / 360)
    for (const [n, s] of points.entries()) {
      const d = 0.68 + ((now * s.rate + s.offset) % 1) * 0.81
      const x = s.x * h * camera.aspect,
        y = s.y * h
      positions.setXYZ(2 * n, x * d, y * d, -1)
      positions.setXYZ(2 * n + 1, x * (d + s.length), y * (d + s.length), -1)
    }
    positions.needsUpdate = true
  }
}

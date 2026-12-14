import { items } from './pickups.js'
import { teamColors } from '../shared/maps.mjs'

// The playfield is fixed for an entire round, even on substitutions. Avoid
// rebuilding the same 48 grid cells and rock outlines on every HUD update.
const maps = new WeakMap()
function chart(canvas, level) {
  const cached = maps.get(canvas)
  if (cached?.level === level) return cached.layer
  const layer = document.createElement('canvas')
  const w = (layer.width = canvas.width)
  const h = (layer.height = canvas.height)
  const { halfX, halfZ, rocks } = level
  const k = w / (2 * halfX)
  const c = layer.getContext('2d')
  c.beginPath()
  for (let i = 1; i < 8; i++) {
    c.moveTo((w * i) / 8, 0)
    c.lineTo((w * i) / 8, h)
  }
  for (let i = 1; i < 6; i++) {
    c.moveTo(0, (h * i) / 6)
    c.lineTo(w, (h * i) / 6)
  }
  c.lineWidth = 1.5
  c.strokeStyle = '#a595ff48'
  c.stroke()
  c.fillStyle = '#5d6079'
  c.strokeStyle = '#b6b9d891'
  for (const [x, z, r] of rocks) {
    c.beginPath()
    c.arc((x + halfX) * k, (z + halfZ) * k, r * k, 0, Math.PI * 2)
    c.fill()
    c.stroke()
  }
  maps.set(canvas, { level, layer })
  return layer
}

function flagRadar(c, k, flags, tick) {
  // Keep an empty home socket visible while following the stolen flag.
  c.save()
  c.scale(1 / k, 1 / k)
  for (let n = 0; n < 2; n++) {
    const f = flags[n]
    const color = teamColors[n]
    c.strokeStyle = color
    c.lineWidth = 2.5
    c.beginPath()
    c.arc(f.homeX * k, f.homeZ * k, 12, 0, Math.PI * 2)
    c.stroke()
    if (f.carrier !== null || f.returnAt) {
      c.beginPath()
      c.arc(f.x * k, f.z * k, 10 + ((Math.max(0, tick) % 54) / 54) * 6, 0, Math.PI * 2)
      c.stroke()
    }
    const x = f.x * k + (f.carrier === null ? -5 : 6),
      z = f.z * k - (f.carrier === null ? 7 : 16)
    c.fillStyle = color
    c.strokeStyle = '#050918'
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(x + 15, z)
    c.lineTo(x + 12, z + 6)
    c.lineTo(x + 15, z + 11)
    c.lineTo(x + 3, z + 11)
    c.lineTo(x + 3, z + 18)
    c.lineTo(x, z + 18)
    c.closePath()
    c.stroke()
    c.fill()
  }
  c.restore()
}

export function drawRadar(canvas, level, camera, players, me, cores, respawns, tick, team) {
  const { halfX, halfZ, pickups } = level
  const c = canvas.getContext('2d'),
    k = canvas.width / (halfX * 2)
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, canvas.width, canvas.height)
  c.drawImage(chart(canvas, level), 0, 0)
  c.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2)
  const {
    position: { x, z },
    right,
    top,
  } = camera
  c.fillStyle = '#9872fc26'
  c.fillRect(x - right, z - top, 2 * right, 2 * top)
  c.strokeStyle = '#c1bbffad'
  c.lineWidth = 2 / k
  c.strokeRect(x - right, z - top, 2 * right, 2 * top)
  c.fillStyle = '#ffdb4e'
  c.beginPath()
  for (const p of cores) {
    c.moveTo(p.x, p.z - 5 / k)
    c.lineTo(p.x + 5 / k, p.z)
    c.lineTo(p.x, p.z + 5 / k)
    c.lineTo(p.x - 5 / k, p.z)
    c.closePath()
  }
  c.fill()
  c.textAlign = 'center'
  c.font = 'bold ' + 16 / k + 'px Inter, sans-serif'
  for (let n = 0; n < pickups.length; n++) {
    const pt = pickups[n]
    const remaining = respawns[n] - Math.max(0, tick)
    c.beginPath()
    c.arc(pt.x, pt.z, 8.6 / k, 0, Math.PI * 2)
    c.fillStyle = remaining > 0 ? '#0e1324' : items[pt.kind].color
    c.fill()
    c.strokeStyle = '#050b17'
    c.stroke()
    if (remaining > 0) {
      c.beginPath()
      const start = -Math.PI / 2
      c.arc(pt.x, pt.z, 8.6 / k, start, start + 2 * Math.PI * Math.max(0, 1 - remaining / (14 * 60)))
      c.strokeStyle = items[pt.kind].color
      c.stroke()
    } else {
      c.fillStyle = '#050b17'
      c.fillText(items[pt.kind].symbol, pt.x, pt.z + 5 / k)
    }
  }
  c.strokeStyle = '#100e1d'
  const capture = team?.mode === 'ctf'
  for (let n = 0; n < (capture ? 2 : 1); n++) {
    c.fillStyle = capture ? teamColors[n] : '#ff7487'
    c.beginPath()
    for (const p of players)
      if (!p.dead && !p.left && p !== me && (!capture || p.team === n)) {
        c.moveTo(p.x + 6 / k, p.z)
        c.arc(p.x, p.z, 6 / k, 0, Math.PI * 2)
      }
    c.fill()
    c.stroke()
  }
  if (capture) flagRadar(c, k, team.flags, tick)
  if (!me.dead) {
    c.save()
    c.translate(me.x, me.z)
    c.rotate(-me.yaw)
    c.scale(1 / k, 1 / k)
    c.lineWidth = 2.2
    c.beginPath()
    c.moveTo(0, 14)
    c.lineTo(-10, -10)
    c.lineTo(0, -6)
    c.lineTo(10, -10)
    c.closePath()
    c.fillStyle = '#c2ff45'
    c.fill()
    c.stroke()
    c.restore()
  }
}

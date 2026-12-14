import './flags.css'
import { T, canvasMap, group, mesh, box, cyl, surface, light, batch, glow } from './graphics.js'
import { teamColors } from '../shared/maps.mjs'

const tau = Math.PI * 2

function crest(side, color) {
  const map = canvasMap(384, 224, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#f6ffff')
    bg.addColorStop(0.16, color)
    bg.addColorStop(1, side ? '#c04403' : '#037cce')
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#031628'
    c.fillRect(12, 0, 12, h)
    c.fillRect(0, 9, w, 7)
    c.fillRect(0, h - 16, w, 7)
    c.fillRect(w - 64, 0, 13, h)
    c.fillRect(w - 86, 0, 6, h)
    c.translate(152, 112)
    // Distinct insignia for color-blind players. A hollow diamond and twin chevrons.
    c.lineWidth = 24
    c.strokeStyle = '#041729'
    c.lineJoin = 'miter'
    if (side) {
      for (let i = -1; i <= 1; i += 2) {
        c.beginPath()
        c.moveTo(-71, i * 29 + 21)
        c.lineTo(0, i * 29 - 20)
        c.lineTo(71, i * 29 + 21)
        c.stroke()
      }
    } else {
      c.rotate(Math.PI / 4)
      c.strokeRect(-43, -43, 86, 86)
      c.fillRect(-16, -16, 32, 32)
    }
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

function pennant(parent, side, color) {
  const geo = new T.PlaneGeometry(1, 1, 18, 6)
  const { position, uv } = geo.attributes
  const shades = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  shades.setUsage(T.DynamicDrawUsage)
  position.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('color', shades)
  geo.boundingSphere = new T.Sphere(new T.Vector3(0.5, 0, 0), 0.86)
  mesh(
    parent,
    geo,
    new T.MeshBasicMaterial({
      map: crest(side, color),
      side: T.DoubleSide,
      vertexColors: true,
    }),
  )
  // Keep the hoist pinned to the staff. Longer waves at the free edge
  // and alternating light across creases give the silk its outline.
  return (time, moving) => {
    const phase = time * (moving ? 7 : 4.4) + side * 1.7
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i) - 0.5
      const phaseU = u * 7.5 - phase + v * 0.82
      const fold = Math.sin(phaseU)
      const flicker = Math.sin(u * 14.7 - phase * 1.57 + 0.42 * v)
      const swallowTail = u ** 6 * (0.14 - 0.28 * Math.abs(v))
      position.setXYZ(
        i,
        u - swallowTail,
        v + u * (fold * 0.042 + flicker * 0.023 - (moving ? 0.04 : 0.12)),
        u * (0.15 * fold + 0.045 * flicker),
      )
      const shade = 0.97 + 0.26 * Math.cos(phaseU) + 0.08 * flicker
      shades.setXYZ(i, shade, shade, shade)
    }
    position.needsUpdate = shades.needsUpdate = true
  }
}

function base(scene, color, radius, orbital) {
  const pad = group(scene)
  const trim = light(color, 2.55)
  const gunmetal = surface(0x25344a, 0.67, 0.32)
  const disk = group(pad)
  cyl(disk, gunmetal, 0, 0.032, 0, radius * 0.72, radius * 0.81, 0.095, 12)
  cyl(disk, trim, 0, 0.09, 0, 0.56, 0.64, 0.08, 8)
  cyl(disk, gunmetal, 0, 0.153, 0, 0.49, 0.53, 0.07, 8)
  mesh(disk, new T.RingGeometry(radius - 0.085, radius, 64), trim, 0, 0.085, 0).rotation.x = -Math.PI / 2
  for (let n = 0; n < 24; n++) {
    const a = (n * tau) / 24
    const tip = n % 6 === 0
    const r = radius - (tip ? 0.4 : 0.23)
    box(
      disk,
      trim,
      Math.sin(a) * r,
      0.115,
      Math.cos(a) * r,
      tip ? 0.14 : 0.068,
      0.04,
      tip ? 0.57 : 0.18,
    ).rotation.y = a
  }
  batch(disk)
  const pulse = mesh(
    pad,
    new T.RingGeometry(radius - 0.085, radius, 64),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0.21,
    0,
  )
  pulse.rotation.x = -Math.PI / 2
  glow(pad, color, 0, 0.25, 0, radius * 2, 0.35)
  return (flag, now) => {
    pad.position.set(flag.homeX, orbital ? -0.56 : 0, flag.homeZ)
    const wave = (now * 0.72) % 1
    pulse.scale.setScalar(0.35 + 0.65 * wave)
    pulse.material.opacity = 0.8 * (1 - wave)
  }
}

function buildFlag(scene, side, orbital) {
  const color = teamColors[side]
  const holder = group(scene)
  const trim = light(color, 2)
  const pad = base(scene, color, orbital ? 2.4 : 2.25, orbital)
  const pole = group(holder)
  const steel = surface(0xaebbcf, 0.61, 0.3)
  cyl(pole, steel, 0, 1.58, 0, 0.037, 0.049, 3.16, 10)
  cyl(pole, trim, 0, 3.21, 0, 0.059, 0.078, 0.16, 10)
  for (const y of [0.19, 1.8, 2.93]) cyl(pole, trim, 0, y, 0, 0.069, 0.069, 0.09, 10)
  batch(pole)
  const glint = glow(holder, color, 0, 3.26, 0, 1.08, 0.89)
  const cloth = group(holder)
  const animate = pennant(cloth, side, color)
  if (orbital) {
    // In the top-down view the flag streams behind a wing instead of
    // disappearing edge-on. Its mast lies across the hoist.
    pole.rotation.x = -Math.PI / 2
    pole.scale.set(0.92, 0.56, 0.92)
    pole.position.z = 0.91
    glint.position.set(0, 0, -0.918)
    cloth.rotation.x = -Math.PI / 2
    cloth.scale.set(2.54, 1.52, 1.86)
  } else {
    cloth.position.y = 2.395
    cloth.scale.set(1.84, 1.12, 1.66)
  }
  return (flag, state, now, eye) => {
    pad(flag, now)
    const carrier = flag.carrier == null ? null : state.players.find((q) => q.id === flag.carrier)
    // Hide only the first-person carrier's own flag, including when viewing
    // through that player's eyes. Their objective bar shows possession.
    holder.visible = orbital || !carrier || eye?.id !== carrier.id
    if (!holder.visible) return
    const bob = 0.08 * Math.sin(now * 3 + side)
    if (orbital) {
      if (carrier) {
        const s = Math.sin(carrier.yaw),
          c = Math.cos(carrier.yaw)
        holder.position.set(carrier.x - 1.18 * s + 1.15 * c, 1 + bob, carrier.z - 1.18 * c - 1.15 * s)
        holder.rotation.y = carrier.yaw + Math.PI / 2
        holder.scale.setScalar(0.85)
      } else {
        holder.position.set(flag.x - 1.08, 1.22 + bob, flag.z)
        holder.rotation.y = 0
        holder.scale.setScalar(1)
      }
    } else if (carrier) {
      const s = Math.sin(carrier.yaw),
        c = Math.cos(carrier.yaw)
      const air = Math.min(1, Math.abs(carrier.vy) * 0.26)
      const stride = Math.min(1, Math.hypot(carrier.vx, carrier.vz) * 0.114)
      const reach = 0.26 + 0.06 * air
      holder.position.set(
        carrier.x + reach * c + 0.4 * s,
        carrier.y + 0.85 + 0.023 * stride * Math.cos(14 * now),
        carrier.z - reach * s + 0.4 * c,
      )
      holder.rotation.set(0, carrier.yaw + 0.42, -0.1)
      holder.scale.setScalar(0.75)
    } else {
      holder.position.set(flag.x, flag.y || 0, flag.z)
      holder.rotation.set(0, 0.24 * Math.sin(now * 0.84), 0)
      holder.scale.setScalar(flag.returnAt ? 0.8 : 1)
    }
    animate(now, !!carrier)
  }
}

export function flags(scene, game) {
  let standards
  return (state, now, p) => {
    const team = state.team
    if (team?.mode !== 'ctf') return
    standards ??= team.flags.map((_, side) => buildFlag(scene, side, game === 'orbit'))
    for (let i = 0; i < 2; i++) standards[i](team.flags[i], state, now, state.follow || p)
  }
}

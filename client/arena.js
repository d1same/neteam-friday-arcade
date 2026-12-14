import {
  T,
  retireModels,
  pi,
  group,
  mesh,
  box,
  ball,
  cyl,
  ring,
  light,
  surface,
  glow,
  batch,
  textPlane,
  texture,
} from './graphics.js'
import { velocity } from './velocity.js'
import { airgap, grapples } from './airgap.js'
import { gauntlet } from './gauntlet.js'
import { radius, sites } from '../shared/maps.mjs'
import { shipyard } from './port.js'
import { stadium } from './stadium.js'
import { buildSpan } from './bridge.js'

import { colleague } from './crew.js'
export function arena({ scene, camera, burst }, me, level) {
  const { pads } = level,
    blocks = level.blocks.filter((b) => !b[6])
  const stage = group(scene),
    steel = surface(0x34414e, 0.72, 0.32),
    ice = surface(0xd7e5ea, 0.37, 0.38)
  const black = surface(0x101b28, 0.65, 0.32),
    cyan = light(0x20ddff, 3.4),
    amber = light(0xff741c, 2.8),
    white = light(0xdffaff, 4.2)
  const halos = []
  let animateStadium = () => {}
  if (level.gap) airgap(scene, stage, level, halos)
  else if (level.sky === 'harbor') shipyard(scene, stage, level)
  else {
    const tiles = texture('paving', 16, 16)
    const floor = surface(0xb7d2e4, 0.38, 0.4, { map: tiles, bumpMap: tiles, bumpScale: 0.08 })
    box(stage, floor, 0, -0.23, 0, radius * 2, 0.46, radius * 2)
    for (const s of [-1, 1])
      for (const i of [5, 18, 26]) {
        box(stage, steel, s * i, 0.005, 0, 0.2, 0.01, 56)
        box(stage, steel, 0, 0.005, s * i, 56, 0.01, 0.2)
        for (let j = -26; j < 26; j += 4) {
          box(stage, cyan, s * i, 0.014, j, 0.055, 0.008, 2.4)
          box(stage, cyan, j, 0.014, s * i, 2.4, 0.008, 0.055)
        }
      }
    const panelMap = texture('alloy'),
      wall = surface(0x98adc1, 0.37, 0.44, { map: panelMap, bumpMap: panelMap, bumpScale: 0.19 })
    for (const [x, z, w, d, h] of blocks) {
      const a = group(stage, x, 0, z)
      if (h > 6) {
        for (let i = 0; i < 4; i++) {
          const sign = group(a)
          sign.rotation.y = (i * pi) / 2
          box(sign, black, 0, h * 0.49, d * 0.5 + 0.05, w * 0.75, 1.81, 0.076, 0.036)
          textPlane(
            sign,
            'ICE   //   0' + (1 + (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)),
            0,
            h * 0.49,
            d * 0.5 + 0.095,
            w * 0.735,
            0.89,
            '#b2fbff',
            '#0b1726',
          )
          box(sign, cyan, 0, h * 0.49 - 0.81, d * 0.5 + 0.097, 2.6, 0.047, 0.02)
          for (let j = -2; j <= 2; j++)
            box(sign, steel, j * 0.47, 1.24, d * 0.5 + 0.067, 0.24, 0.97, 0.13).rotation.z = -0.29
        }
      }
      box(a, black, 0, h / 2, 0, w, h, d, 0.105)
      box(a, wall, 0, h * 0.49, 0, w + 0.012, h - 0.5, d + 0.012, 0.1)
      box(a, ice, 0, h - 0.15, 0, w + 0.08, 0.24, d + 0.08, 0.06)
      box(a, h > 4 ? amber : cyan, 0, h - 0.33, 0, w + 0.05, 0.1, d + 0.05)
      box(a, steel, 0, 0.19, 0, w + 0.09, 0.37, d + 0.09)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          box(a, ice, i * (w / 2 - 0.17), h / 2, j * (d / 2 - 0.17), 0.46, h - 0.18, 0.46, 0.06)
          box(
            a,
            h > 4 ? amber : cyan,
            i * (w / 2 - 0.17),
            h * 0.58,
            j * (d / 2 + 0.073),
            0.073,
            h * 0.45,
            0.03,
          )
        }
      if (h > 4 && Math.max(w, d) > 8) {
        for (const j of [-1, 1]) {
          const side = group(a)
          side.rotation.y = (w > d ? 0 : pi / 2) + (j === 1 ? pi : 0)
          for (let n = -3; n <= 3; n++) {
            box(side, wall, n * 1.08, 2.48, 1.56, 0.88, 3.76, 0.12, 0.03)
            box(side, amber, n * 1.08, 1.04, 1.63, 0.33, 0.08, 0.025)
          }
        }
      }
    }
    for (let n = 0; n < 4; n++) {
      const side = group(stage)
      side.scale.set(radius / 28, 1, radius / 28)
      side.rotation.y = (n * pi) / 2
      box(side, steel, 0, 1.34, -28.55, 57, 2.68, 1.1)
      box(side, cyan, 0, 2.71, -28.55, 57, 0.08, 1.1)
      box(side, black, 0, 0.4, -28.55, 57, 0.8, 1.14)
      for (let k = -26; k <= 26; k += 4) box(side, wall, k, 1.57, -28.36, 3.92, 1.85, 0.77)
      for (const i of [-1, 1]) {
        box(side, ice, i * 16, 5, -29, 1.2, 10, 2)
        box(side, black, i * 16, 5, -28, 0.8, 10, 0.28)
        box(side, cyan, i * 16, 5, -27.83, 0.16, 9.2, 0.06)
        box(side, steel, i * 26, 3, -30, 4.2, 6, 5)
        box(side, cyan, i * 26, 5.95, -30, 4.3, 0.17, 5.1)
        for (let j = -1; j < 2; j++) box(side, amber, i * 26 + j * 0.8, 3, -27.46, 0.44, 4, 0.08)
      }
      box(side, black, 0, 6, -30.1, 13, 2.4, 0.5)
      textPlane(side, n % 2 ? 'NETEAM  //  09' : 'PULSE  ARENA', 0, 6, -29.83, 12.8, 2.3, '#69ffff')
      box(side, steel, 0, 7.28, -30, 32, 0.4, 0.6)
      box(side, white, 0, 7.2, -29.65, 30, 0.1, 0.08)
    }

    for (const [x, z] of pads) {
      const p = group(stage, x, 0, z)
      p.rotation.y = Math.atan2(
        level.blocks[0][6] === 'bridge' && Math.abs(x) > 10 ? Math.sign(x) * 18 - x : -x,
        -z,
      )
      cyl(p, steel, 0, 0.05, 0, 2.1, 2.27, 0.115, 32)
      cyl(p, black, 0, 0.11, 0, 1.87, 1.95, 0.1, 32)
      ring(p, cyan, 0, 0.17, 0, 1.85, 0.082)
      for (const s of [-1, 1])
        for (const j of [-1, 0, 1])
          box(p, cyan, s * 0.52, 0.19, j * 0.81, 1.29, 0.06, 0.33).rotation.y = s * 0.51
      halos.push(ring(scene, cyan, x, 0.5, z, 1.98, 0.026))
      glow(scene, 0x0bdeff, x, 0.28, z, 5, 0.48)
    }
    ring(stage, steel, 0, 20, 0, (34 * radius) / 28, 0.75)
    ring(stage, cyan, 0, 19.4, 0, (33.7 * radius) / 28, 0.18)
    const palette = { steel, ice, black, cyan, amber, white }
    buildSpan(stage, level, palette)
    animateStadium = stadium(scene, stage, palette, blocks, pads, radius * 2)
  }
  if (level.mode === 'relay') {
    for (const [i, { x, z, name }] of (level.sites || sites).entries()) {
      const mat = i === 0 ? cyan : amber
      ring(stage, mat, x, 0.078, z, 4.5, 0.053)
      ring(stage, mat, x, 0.079, z, 4.22, 0.032)
      for (let n = 0; n < 12; n++) {
        const pad = group(stage, x, 0.043, z)
        pad.rotation.y = (n * pi) / 6
        box(pad, mat, 0, 0, 4.37, 0.34, 0.016, 0.2)
      }
      textPlane(
        stage,
        'RELAY   ' + name,
        x,
        0.062,
        z,
        5.7,
        1.62,
        i === 0 ? '#6df9ff' : '#ffa35a',
      ).rotation.x = -pi / 2
    }
  }
  batch(stage)
  const glove = gauntlet(camera)
  const updateHooks = grapples(scene, glove)
  const rush = velocity(camera, 0x80faff)
  const models = new Map(),
    rays = []
  let kick = 0
  return (state, p, now, delta, events) => {
    retireModels(models, state.players)
    animateStadium(now)
    const eye = state.follow || p
    camera.position.set(eye.x, eye.y + 1.57, eye.z)
    camera.rotation.set(eye.pitch, eye.yaw + pi, 0, 'YXZ')
    glove.animate(eye, now, Math.max(kick, state.kick || 0))
    updateHooks(state.players, eye, now)
    rush(now, eye.dead ? 0 : eye.hook ? 0.83 : eye.launch ? 0.59 : 0, delta)
    kick = Math.max(0, kick - delta * 8)
    for (const [n, h] of halos.entries()) {
      const phase = (1 + Math.sin(now * 3 + n * 0.26)) * 0.5
      h.position.y = 0.25 + 0.49 * phase
      h.scale.setScalar(0.94 + phase * 0.096)
    }
    for (const q of state.players) {
      if (q.id === me) continue
      if (!models.has(q.id)) models.set(q.id, colleague(scene, q.color, q.avatar))
      const { root, pose, shield } = models.get(q.id)
      root.visible = !q.dead && !q.left && eye !== q
      root.position.set(q.x, q.y, q.z)
      root.rotation.y = q.yaw
      shield.visible = q.shield > 0
      if (root.visible) pose(q, delta, now)
    }
    for (const e of events) {
      if (e.type === 'ray') {
        const mine = e.id === eye.id
        if (mine && !state.kick) kick = 0.64
        const a = mine ? glove.origin() : new T.Vector3(...e.from)
        const b = new T.Vector3(...e.to),
          ray = group(scene)
        ray.position.copy(a)
        ray.lookAt(b)
        const d = a.distanceTo(b)
        for (const [w, c, opacity] of [
          [0.035, 0xffffff, 1],
          [0.12, mine ? 0x22ffff : 0xff376e, 0.45],
          [0.28, mine ? 0x22ffff : 0xff3777, 0.12],
        ]) {
          const m = new T.MeshBasicMaterial({
            color: c,
            blending: T.AdditiveBlending,
            transparent: true,
            opacity,
            depthWrite: false,
          })
          cyl(ray, m, 0, 0, d / 2, w * 0.54, mine ? w * 0.063 : w * 0.54, d, 8).rotation.x = pi / 2
        }
        burst(...e.to, mine ? 0x44ffff : 0xff4070, 10, 5)
        rays.push({ ray, life: 0.165 })
      }
      if (e.type === 'tag') burst(e.x, e.y + 1, e.z, 0x55ffff, 42)
    }
    for (const r of [...rays]) {
      r.life -= delta
      r.ray.scale.x = r.ray.scale.y = Math.max(0.02, r.life * 6)
      if (r.life < 0) {
        r.ray.removeFromParent()
        r.ray.children.forEach((o) => {
          o.geometry.dispose()
          o.material.dispose()
        })
        rays.splice(rays.indexOf(r), 1)
      }
    }
  }
}

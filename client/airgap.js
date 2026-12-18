import {
  T,
  retireModels,
  box,
  group,
  surface,
  texture,
  light,
  ring,
  glow,
  pi,
  cyl,
  mesh,
  ball,
} from './graphics.js'

// A single strip of varied offices tiles down the wall. Glass reflections
// stay in the material, while interior luminance is independent of the sun.
function floorplate() {
  const map = texture('facade', 4.5, 4.5)
  return surface(0xd3eaff, 0.48, 0.21, { map, emissiveMap: map, emissive: 0xbbc5d2 })
}

// The two roof groups face each other. Nothing spans the gulf, even at street level.
export function airgap(scene, stage, level, halos, textPlane) {
  const facade = floorplate()
  const concrete = texture('deck', 11, 4)
  const plates = texture('cladding', 1, 0.4)
  const roof = surface(0xc9d6de, 0.36, 0.36, { map: concrete, bumpMap: concrete, bumpScale: 0.12 })
  const panel = surface(0xc4d2e4, 0.44, 0.35, { map: plates, bumpMap: plates, bumpScale: 0.12 })
  const ink = surface(0x111d30, 0.59, 0.27)
  const glass = surface(0x234460, 0.75, 0.16)
  const frame = surface(0x71859a, 0.85, 0.29)
  const white = light(0xeaffff, 1.65),
    warm = light(0xffdbae, 1.35)
  for (const s of [-1, 1]) {
    const side = group(stage)
    if (s > 0) side.rotation.y = pi
    const hue = s < 0 ? 0x04dfff : 0xff7315
    const neon = light(hue, 3.3)
    const paint = surface(hue, 0.29, 0.42)
    const fg = s < 0 ? '#58ebff' : '#ff993f'
    box(side, roof, 0, -0.32, -29, 88, 0.64, 30)
    box(side, glass, 0, -38, -29, 88, 75, 29.8)
    mesh(side, new T.PlaneGeometry(88, 72), facade, 0, -37, -14.07)
    // Outer towers provide parallax when crossing the gap. Their silhouettes
    // stay beyond both roof edges and clear of every grapple target.
    for (const [x, z, h] of [
      [-60, -39, 18],
      [74, -42, 31],
      [57, -29, 9],
    ]) {
      const tower = group(side, x, h, z)
      tower.rotation.y = (x < 0 ? 1 : -1) * 1.23
      box(tower, glass, 0, -36, 0, 15, 72, 14)
      // Wrap the interiors around each tower with the same bay spacing as the HQ.
      for (let n = 0; n < 4; n++) {
        const side = group(tower)
        side.rotation.y = (n * pi) / 2
        const pane = new T.PlaneGeometry(n % 2 ? 14 : 15, 72)
        const uv = pane.attributes.uv
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.168)
        mesh(side, pane, facade, 0, -36, n % 2 ? 7.52 : 7.02)
      }
      for (let k = 0; k < 9; k++) {
        box(tower, ink, 0, -k * 8, 0, 15.6, 0.69, 14.56)
        if (!(k % 3)) box(tower, neon, 0, -k * 8 - 0.33, 0, 15.64, 0.085, 14.66)
      }
      for (const edge of [-1, 1]) {
        box(tower, panel, edge * 7.4, -35, 7, 0.75, 74, 0.75)
        box(tower, frame, edge * 6, -35, 7.14, 0.18, 74, 0.28)
      }
      box(tower, frame, 0, 1, 0, 9, 2, 6)
      cyl(tower, frame, 0, 6, 0, 0.083, 0.39, 8, 8)
      cyl(tower, neon, 0, 10, 0, 0.16, 0.16, 0.46, 8)
    }
    for (let i = 0; i < 18; i++) {
      box(side, ink, 0, -1 - i * 4, -14, 88, 0.52, 0.48)
      if (i % 3 === 0) box(side, neon, 0, -1.4 - i * 4, -13.96, 88, 0.075, 0.17)
    }
    for (let x = -44; x <= 44; x += 2) {
      box(side, frame, x, -37, -14, 0.115, 73, 0.28)
      if (x % 8 === 0) box(side, panel, x, -37, -14, 0.77, 73, 0.75)
    }
    for (const x of [-35, -21, -7, 7, 21, 35]) {
      box(side, ink, x, 0.006, -29, 0.052, 0.009, 28)
      for (let n = 0; n < 10; n++) box(side, frame, x, 0.017, -16 - n * 2.7, 0.31, 0.014, 0.081)
    }
    for (const x of [-42.5, 42.5]) {
      box(side, ink, x, 0.008, -29, 1.3, 0.013, 30)
      box(side, neon, x, 0.019, -29, 0.13, 0.01, 30)
    }
    for (const z of [-14.36, -38.8]) {
      box(side, ink, 0, 0.014, z, 88, 0.023, 0.62)
      box(side, neon, 0, 0.032, z + 0.21, 88, 0.012, 0.09)
      for (let x = -43; x < 44; x += 1.2)
        box(side, paint, x, 0.033, z - 0.06, 0.53, 0.012, 0.42).rotation.y = 0.55
    }
    // Server racks and glazed offices, including a continuous solid anchor wall.
    for (const [x, z, w, d, h, , kind] of level.blocks) {
      if (z >= 0) continue
      const g = group(side, x, 0, z)
      const front = d / 2
      box(g, ink, 0, h / 2, 0, w, h, d, 0.07)
      if (kind === 'case') {
        for (const s of [-1, 1]) {
          const corner = group(g, 0, 0, s * (front + 0.06))
          if (s < 0) corner.rotation.y = pi
          box(corner, ink, 0, h * 0.48, 0, w * 0.46, h * 0.44, 0.05, 0.02)
          for (let n = 0; n < 7; n++) {
            box(corner, frame, (n - 3) * 0.245, h * 0.48, 0.041, 0.135, h * 0.32, 0.055).rotation.z = -0.28
          }
          for (const i of [-1, 1]) {
            box(corner, paint, i * w * 0.38, h * 0.49, 0.04, 0.102, h * 0.71, 0.07)
            box(corner, white, i * w * 0.38, h * 0.79, 0.077, 0.104, 0.049, 0.016)
          }
        }
        box(g, panel, 0, h * 0.5, 0, w + 0.03, h * 0.68, d + 0.03, 0.065)
        for (const n of [-1, 1]) box(g, frame, n * 1.2, h * 0.5, 0, 0.19, h, d + 0.095)
        box(g, neon, 0, h - 0.16, 0, w + 0.05, 0.081, d + 0.05)
        for (let n = -3; n <= 3; n++)
          box(g, ink, n * 0.22, 0.86, front + 0.036, 0.13, 0.52, 0.08).rotation.z = -0.3
        continue
      }
      box(g, panel, 0, h - 0.24, 0, w + 0.15, 0.46, d + 0.13, 0.055)
      box(g, neon, 0, h - 0.54, 0, w + 0.17, 0.09, d + 0.15)
      box(g, frame, 0, 0.37, 0, w + 0.1, 0.74, d + 0.1)
      const bays = kind === 'office' ? 44 : 4
      for (let j = 0; j < bays; j++) {
        const cx = w * ((j + 0.5) / bays - 0.5)
        const rows = kind === 'office' ? 3 : 2
        for (let k = 0; k < rows; k++) {
          const height = (h - 1.6) / rows
          const y = 0.83 + (k + 0.5) * height
          if (kind !== 'office') box(g, glass, cx, y, front, w / bays - 0.105, height - 0.15, 0.07)
          box(
            g,
            (j + 2 * k) % 4 === 0 ? warm : frame,
            cx,
            y + height * 0.39,
            front + 0.045,
            w / bays - 0.39,
            0.068,
            0.04,
          )
        }
        if (j % 5 === 0) box(g, paint, cx, h * 0.5, front + 0.05, 0.157, h - 1.1, 0.22)
      }
      if (kind === 'office') {
        // Inset windows share the same illuminated skyline atlas. Crop the UVs
        // to the three occupied floors and keep posts and sight marks in front.
        const sheet = new T.PlaneGeometry(w, h - 1.58)
        const uv = sheet.getAttribute('uv')
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 6)
        mesh(g, sheet, facade, 0, h / 2 + 0.06, front + 0.032)
        textPlane(g, 'Neteam Solutions', 0, 8.45, front + 0.36, 11, 1.45)
        const brand = s < 0 ? 'N   /   CLOUD  OPERATIONS' : 'N   /   NETWORK  SERVICES'
        box(g, ink, 0, 6.2, front + 0.15, 21, 3.2, 0.33)
        textPlane(g, brand, 0, 6.2, front + 0.34, 20, 2.93, fg)
        for (const j of [-28, 0, 28]) {
          box(g, ink, j, 2.9, front + 0.13, 5.26, 4.8, 0.2)
          const target = group(g, j, 3.28, front + 0.26)
          for (const r of [0.53, 1.24]) ring(target, neon, 0, 0, 0, r, 0.047).rotation.x = 0
          for (let k = 0; k < 4; k++) {
            const arm = group(target)
            arm.rotation.z = k * pi * 0.5
            box(arm, white, 0, 1.3, 0.01, 0.09, 0.59, 0.06)
          }
          box(g, neon, j, 9.74, front + 0.08, 7, 0.19, 0.21)
        }
      } else {
        for (const edge of [-1, 1]) {
          box(g, panel, (edge * w) / 2, h / 2, 0, 0.09, h - 1, d - 0.3)
          box(g, neon, edge * (w / 2 + 0.08), h / 2, 0, 0.07, 0.11, d - 0.3)
          for (let n = -2; n <= 2; n++) box(g, ink, edge * (w / 2 + 0.08), 1.6, n * 0.49, 0.094, 1.12, 0.22)
        }
      }
    }
    // Service balconies, cooling fins and beacons behind the office roofline.
    for (const x of [-34, -21, 21, 34]) {
      const deck = group(side, x, 10, -46)
      box(deck, ink, 0, 1.43, 0, 8, 2.86, 2.15)
      box(deck, panel, 0, 2.91, 0, 8.4, 0.22, 2.4)
      for (let k = -6; k <= 6; k++) box(deck, frame, k * 0.575, 1.45, 1.12, 0.17, 2.76, 0.34)
      box(deck, neon, 0, 2.52, 1.34, 7.41, 0.059, 0.13)
      for (const sign of [-1, 1]) {
        const mast = group(deck, sign * 3, 3, 0)
        cyl(mast, frame, 0, 2.43, 0, 0.047, 0.145, 4.86, 8)
        for (const h of [1.1, 2.7, 3.1]) box(mast, panel, 0, h, 0.085, 0.84, 0.12, 0.35)
        ball(mast, neon, 0, 4.86, 0, 0.12)
      }
    }
    // Three flush launch strips per bank, with matching lane codes.
    for (const [x, z] of level.pads) {
      if (z >= 0) continue
      const pad = group(side, x, 0, z)
      for (const edge of [-1, 1]) {
        box(pad, ink, edge * 2.54, 0.012, -6, 0.26, 0.021, 17)
        for (let n = 0; n < 10; n++) box(pad, neon, edge * 2.54, 0.038, 1 - n * 1.6, 0.085, 0.022, 1.12)
      }
      for (let j = 0; j < 6; j++)
        for (const i of [-1, 1])
          box(pad, j > 2 ? paint : neon, i * 0.51, 0.036, -4 - j * 1.39, 1.27, 0.015, 0.22).rotation.y =
            i * 0.57
      cyl(pad, ink, 0, 0.048, 0, 2.27, 2.46, 0.096, 48)
      ring(pad, white, 0, 0.107, 0, 2.13, 0.037)
      ring(pad, neon, 0, 0.128, 0, 1.91, 0.09)
      for (const e of [-1, 1])
        for (const n of [-1, 0, 1])
          box(pad, neon, e * 0.53, 0.131, n * 0.77, 1.32, 0.07, 0.3).rotation.y = e * 0.56
      const number = '0' + (x / 28 + 2)
      textPlane(pad, 'LAUNCH   //   ' + number, 0, 0.044, -12.43, 4.51, 0.84, fg).rotation.set(-pi / 2, 0, pi)
      textPlane(pad, number, 0, -2.6, 4.45, 3.4, 1.49, fg)
      halos.push({ x, z: z * -s, color: neon.color })
      glow(scene, hue, x, 0.26, z * -s, 5, 0.4)
    }
  }
}

// One reusable cable per runner, aimed from the visible glove at the shared anchor.
export function grapples(scene, glove) {
  const cables = new Map()
  const tip = new T.Vector3()
  return (players, eye, now) => {
    retireModels(cables, players)
    for (const q of players) {
      let cable = cables.get(q.id)
      if (!q.hook || q.dead || q.left) {
        if (cable) cable.root.visible = false
        continue
      }
      if (!cable) {
        const root = group(scene),
          core = light(0xffca58, 3.1)
        const cord = cyl(root, core, 0, 0, 0, 0.024, 0.0021, 1, 7)
        cord.rotation.x = pi / 2
        const band = ring(root, light(0xffffff, 2), 0, 0, 0, 0.24, 0.032)
        band.rotation.x = 0
        const anchor = group(root)
        for (let j = 0; j < 3; j++) {
          const claw = group(anchor)
          claw.rotation.z = (j * 2 * pi) / 3
          box(claw, core, 0, 0.22, 0, 0.058, 0.24, 0.068).rotation.x = 0.53
          box(claw, core, 0, 0.31, 0.074, 0.066, 0.068, 0.114)
        }
        glow(anchor, 0xffab22, 0, 0, -0.12, 1.8, 0.67)
        const bead = ball(root, core, 0, 0, 0, 0.074)
        cables.set(q.id, (cable = { root, cord, band, bead, anchor }))
      }
      const { root, cord, band, bead, anchor } = cable
      root.visible = true
      if (q === eye) root.position.copy(glove.origin())
      else root.position.set(q.x, q.y + 1.33, q.z)
      tip.set(...q.hook)
      const length = root.position.distanceTo(tip)
      root.lookAt(tip)
      cord.position.z = length * 0.5
      cord.scale.y = length
      band.position.z = Math.max(0, length - 0.09)
      bead.position.z = length * (0.12 + 0.88 * ((now * 1.6) % 1))
      anchor.position.z = length - 0.16
      anchor.rotation.z = now * 4
      anchor.scale.setScalar(0.93 + Math.sin(now * 14) * 0.07)
      bead.scale.z = 0.24
      band.scale.setScalar(1 + 0.21 * Math.sin(now * 14))
    }
  }
}

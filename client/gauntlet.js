import {
  T,
  pi,
  group,
  mesh,
  ball,
  cyl,
  box,
  light,
  surface,
  ring,
  batch,
  glow,
  textPlane,
} from './graphics.js'

// Local -Z runs from the player's wrist toward the fingertips.
export function gauntlet(camera) {
  const hand = group(camera),
    shell = group(hand)
  const carbon = surface(0x1b2435, 0.31, 0.43),
    alloy = surface(0x45556d, 0.79, 0.24),
    rubber = surface(0x070a12, 0.13, 0.72),
    pearl = surface(0xf1f6ff, 0.32, 0.24),
    glass = surface(0x062338, 0.69, 0.11, { emissive: 0x001528 }),
    neon = light(0x13edff, 2.4),
    core = light(0xbdffff, 5),
    charge = light(0x10deff)
  charge.name = 'animated capacitor'
  const fingerJoints = []
  // Overlapping ceramic plates on the upper arm with an inset energy channel.
  const cuff = (mat, z, r, length, flare = 0) => {
    cyl(shell, mat, 0, 0, z, r + flare, r, length, 32).rotation.x = pi / 2
  }
  cuff(carbon, 0.145, 0.119, 0.46, 0.053)
  for (let n = 0; n < 6; n++) cuff(n === 2 ? neon : alloy, -0.067 + n * 0.014, 0.13, 0.007)
  cuff(pearl, 0.03, 0.143, 0.074, 0.006)
  cuff(rubber, 0.079, 0.15, 0.018)
  cuff(neon, 0.09, 0.151, 0.009)
  for (let i = 0; i < 8; i++) {
    const vane = group(shell)
    vane.rotation.z = (i * pi) / 4
    const plate = group(vane, 0, 0.151, 0.236)
    plate.rotation.x = -0.13
    box(plate, alloy, 0, 0, 0, 0.133, 0.043, 0.29, 0.018)
    box(plate, pearl, 0, 0.021, 0.01, 0.125, 0.047, 0.28, 0.018)
    box(plate, carbon, 0, 0.043, -0.018, 0.075, 0.012, 0.18, 0.005)
    box(plate, neon, 0, 0.05, -0.036, 0.021, 0.004, 0.13)
    for (const sign of [-1, 1]) {
      cyl(plate, alloy, sign * 0.044, 0.043, -0.089, 0.007, 0.007, 0.005, 6)
      for (let j = 0; j < 4; j++)
        box(plate, rubber, sign * 0.024, 0.051, 0.006 + j * 0.015, 0.014, 0.004, 0.007)
    }
  }
  // Glove, wrist seal and individual finger armour.
  ball(shell, rubber, 0, -0.012, -0.155, 0.139, 0.091, 0.144)
  box(shell, carbon, 0, -0.008, -0.206, 0.277, 0.14, 0.203, 0.052)
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4
    const x = thumb ? -0.109 : (i - 1.5) * 0.065
    const tip = group(hand, x, thumb ? -0.021 : -0.016, thumb ? -0.145 : -0.287 + (i === 3 ? 0.025 : 0))
    const length = [0.221, 0.232, 0.22, 0.192, 0.188][i]
    tip.rotation.y = thumb ? 0.99 : (1.48 - i) * 0.246
    tip.rotation.z = thumb ? 0.65 : 0
    fingerJoints.push(tip)
    let last = tip
    for (let j = 0; j < 3; j++) {
      const size = length * [0.45, 0.31, 0.24][j],
        r = (thumb ? 0.037 : 0.031) - j * 0.0025
      last.rotation.x = j === 0 ? 0 : j === 1 ? -0.37 : -0.46
      ball(last, rubber, 0, 0, 0, r * 1.04, r * 1.08, r)
      box(last, carbon, 0, 0, -size * 0.52, r * 1.94, r * 1.99, size + r, 0.021)
      box(last, j === 0 ? alloy : carbon, 0, r * 0.87, -size * 0.43, r * 1.72, 0.018, size * 0.78, 0.008)
      if (j === 1) box(last, alloy, 0, r + 0.003, -size * 0.62, r * 1.4, 0.012, size * 0.41, 0.004)
      if (j === 0) {
        box(last, pearl, 0, r, 0.003, r * 1.75, 0.023, r * 1.48, 0.008)
        box(last, neon, 0, r + 0.012, 0.004, r, 0.004, 0.008)
      }
      last = group(last, 0, 0, -size)
    }
    batch(tip)
  }
  for (const sign of [-1, 1]) {
    const trim = group(shell, sign * 0.102, 0.059, -0.164)
    trim.rotation.z = -sign * 0.52
    box(trim, alloy, 0, 0, 0, 0.087, 0.045, 0.202, 0.016)
    box(trim, pearl, 0, 0.016, 0, 0.076, 0.044, 0.186, 0.017)
    for (let i = 0; i < 4; i++)
      box(trim, carbon, 0, 0.039, -0.027 + i * 0.023, 0.051, 0.005, 0.011).rotation.y = sign * 0.32
    box(trim, neon, sign * 0.037, 0.024, 0, 0.007, 0.01, 0.132)
  }

  // Sloped lens, rotating halo and twelve tick marks that fill up between shots.
  const socket = group(shell, 0, 0.118, -0.118)
  socket.rotation.x = 0.11
  socket.scale.setScalar(0.76)
  // A raised spine runs along the back of the glove, as on the cover.
  const beam = group(shell, 0, 0.139, -0.247)
  for (const [z, r, len, m] of [
    [0, 0.078, 0.194, carbon],
    [-0.09, 0.081, 0.034, alloy],
    [-0.11, 0.076, 0.009, neon],
    [-0.136, 0.073, 0.043, carbon],
    [-0.162, 0.063, 0.012, charge],
    [-0.172, 0.048, 0.012, core],
  ]) {
    cyl(beam, m, 0, 0, z, r, r, len, 16).rotation.x = pi / 2
  }
  for (let i = 0; i < 7; i++) {
    const spine = group(beam)
    spine.rotation.z = ((i - 3) * pi) / 5
    box(spine, alloy, 0, 0.073, -0.014, 0.047, 0.024, 0.128, 0.008)
    box(spine, i % 2 ? pearl : carbon, 0, 0.086, -0.018, 0.039, 0.012, 0.104, 0.005)
    if (i % 2 === 0) box(spine, charge, 0, 0.093, -0.018, 0.009, 0.005, 0.086)
    if (i % 2 === 1) {
      for (let n = 0; n < 4; n++)
        box(spine, carbon, 0, 0.093, -0.056 + n * 0.013, 0.029, 0.005, 0.007).rotation.y = 0.32
      cyl(spine, alloy, 0, 0.093, 0.014, 0.006, 0.006, 0.004, 6)
    }
    for (let j = 0; j < 3; j++) box(spine, carbon, 0, 0.078, -0.124 - j * 0.012, 0.027, 0.008, 0.006)
    // The polished tip catches sky reflections around the recessed light.
    box(spine, pearl, 0, 0.069, -0.143, 0.031, 0.014, 0.042, 0.004)
    box(spine, charge, 0, 0.078, -0.147, 0.012, 0.003, 0.026)
  }
  cyl(socket, carbon, 0, 0, 0, 0.122, 0.132, 0.077, 8)
  cyl(socket, pearl, 0, 0.043, 0, 0.113, 0.119, 0.024, 12)
  cyl(socket, alloy, 0, 0.058, 0, 0.102, 0.11, 0.015, 48)
  cyl(socket, rubber, 0, 0.068, 0, 0.094, 0.095, 0.014, 48)
  ring(socket, neon, 0, 0.076, 0, 0.088, 0.003)
  ball(socket, glass, 0, 0.075, 0, 0.067, 0.026, 0.067)
  ring(socket, charge, 0, 0.087, 0, 0.062, 0.004)
  ring(socket, neon, 0, 0.099, 0, 0.03, 0.003)
  ball(socket, core, 0, 0.102, 0, 0.019, 0.007, 0.019)
  const dial = group(hand, 0, 0.118, -0.118)
  dial.rotation.x = 0.11
  dial.scale.setScalar(0.76)
  const halo = group(dial)
  const ticks = new T.InstancedMesh(new T.BoxGeometry(0.027, 0.005, 0.008), neon, 12)
  dial.add(ticks)
  for (let n = 0; n < 12; n++) {
    const angle = (n * pi) / 6
    const marker = new T.Matrix4().makeRotationY(angle)
    marker.setPosition(Math.sin(angle) * 0.079, 0.077, Math.cos(angle) * 0.079)
    ticks.setMatrixAt(n, marker)
    const pin = group(socket)
    pin.rotation.y = angle
    box(pin, alloy, 0, 0.075, 0.079, 0.031, 0.005, 0.012)
    cyl(pin, carbon, 0, 0.057, 0.108, 0.004, 0.004, 0.009, 6)
    for (let i = 0; i < 3; i++) {
      const mark = group(pin)
      mark.rotation.y = (i - 1) * 0.098
      box(mark, i === 1 ? pearl : alloy, 0, 0.068, 0.097, 0.004, 0.005, i === 1 ? 0.01 : 0.006)
    }
  }
  ticks.computeBoundingSphere()
  for (let n = 0; n < 3; n++) {
    const arc = mesh(halo, new T.TorusGeometry(0.047, 0.004, 8, 32, pi * 0.51), charge, 0, 0.099, 0)
    arc.rotation.set(-pi / 2, 0, (n * pi * 2) / 3)
  }
  batch(halo)
  for (let i = -5; i <= 5; i++) {
    box(shell, alloy, i * 0.008, 0.152, 0.013, 0.003, 0.003, 0.007)
  }
  textPlane(shell, 'N  /  09', 0, 0.152, 0.04, 0.12, 0.038, '#c9f8ff', '#131c26').rotation.x = -pi / 2
  batch(shell)
  hand.traverse((o) => {
    o.castShadow = o.receiveShadow = false
  })
  const flash = glow(dial, 0x00eaff, 0, 0.12, 0, 0.31, 0.55)
  const source = group(hand, 0, 0.139, -0.433)
  const flare = glow(hand, 0x29cfff, 0, 0.19, -0.417, 0.26, 0.5)
  const scale = 0.24
  hand.scale.setScalar(scale)
  const tipPosition = new T.Vector3()
  function animate(p, time, kick) {
    const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 11)
    const energy = Math.max(0, 1 - p.cool / 0.57)
    hand.position
      .set(
        0.449 + Math.sin(time * 6) * speed * 0.013,
        -0.404 + Math.sin(time * 12) * speed * 0.01 + Math.sin(time * 2) * 0.004,
        -0.603 + kick * 0.042,
      )
      .multiplyScalar(scale)
    hand.rotation.set(0.452 + kick * 0.12, 0.343, 0.39 + Math.sin(time * 3) * 0.016)
    hand.visible = !p.dead
    for (let i = 0; i < 5; i++)
      fingerJoints[i].rotation.x = (i === 4 ? 0.02 : 0.19 - i * 0.06) + kick * 0.29 - (1 - energy) * 0.23
    halo.rotation.y = time * 2 + energy * pi
    charge.color.setHex(0x12eaff).multiplyScalar(0.28 + energy * 1.95)
    ticks.count = Math.floor(energy * 12)
    flash.material.opacity = 0.08 + energy * 0.13 + kick * 0.65 + Math.sin(time * 7) * 0.055
    flash.scale.setScalar(0.235 + kick * 0.45)
    flare.material.opacity = 0.14 + energy * 0.25 + kick
    flare.scale.setScalar(0.205 + kick * 0.74)
  }
  return { animate, origin: () => source.getWorldPosition(tipPosition) }
}

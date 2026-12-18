import { T, pi, group, mesh, box, cyl, ball, ring, batch, light, surface, glow, texture } from './graphics.js'

// NX-27. A short camera-space model keeps even the muzzle inside the player's collision radius.
// Moving parts have independent transforms. The ray always comes from the eye.
export function gauntlet(camera) {
  const rig = group(camera),
    shell = group(rig),
    slide = group(rig)
  const ink = surface(0x111a28, 0.41, 0.39),
    rubber = surface(0x080e18, 0.08, 0.79),
    steel = surface(0x728599, 0.73, 0.25),
    china = surface(0xfaf6e9, 0.24, 0.27),
    blue = surface(0x165176, 0.42, 0.31),
    copper = surface(0xff6826, 0.46, 0.32),
    ice = light(0x83ffff, 2.8),
    plasma = light(0x03dfff, 1.5)
  plasma.name = 'reactor'
  const axial = (g, m, x, y, z, r, len, n = 12) => {
    const c = cyl(g, m, x, y, z, r, r, len, n)
    c.rotation.x = pi / 2
    return c
  }
  const bolt = (g, x, y, z) => {
    cyl(g, rubber, x, y, z, 0.011, 0.011, 0.004, 12)
    cyl(g, steel, x, y + 0.003, z, 0.008, 0.008, 0.005, 6)
    cyl(g, ink, x, y + 0.006, z, 0.004, 0.004, 0.002, 6)
  }
  // Ceramic split casing, heat-shield ribs, machined fasteners and protected data rails.
  box(shell, rubber, 0, -0.041, 0.012, 0.224, 0.235, 0.593, 0.052)
  box(shell, steel, 0, 0.021, -0.17, 0.217, 0.16, 0.63, 0.028)
  box(shell, ink, 0, 0.096, 0.018, 0.202, 0.054, 0.486, 0.014)
  box(shell, ink, 0, 0.022, -0.43, 0.175, 0.147, 0.37, 0.029)
  for (const s of [-1, 1]) {
    const h = group(shell, s * 0.106, 0, 0)
    h.rotation.z = -s * 0.21
    box(h, ink, 0, 0, 0.05, 0.087, 0.216, 0.496, 0.03)
    box(h, china, 0, 0.024, 0.077, 0.09, 0.19, 0.434, 0.028)
    box(h, blue, 0, 0.023, 0.202, 0.095, 0.195, 0.074, 0.013)
    box(h, copper, 0, 0.024, 0.152, 0.095, 0.194, 0.015, 0.004)
    box(h, ink, 0, 0.12, 0.011, 0.05, 0.008, 0.21, 0.004)
    for (let n = 0; n < 6; n++)
      box(h, steel, 0, 0.126, -0.067 + n * 0.03, 0.043, 0.009, 0.014, 0.002).rotation.y = s * 0.25
    for (const z of [-0.117, 0.26]) bolt(h, 0, 0.121, z)
    box(h, ink, s * 0.043, 0.032, 0.029, 0.012, 0.08, 0.277, 0.006)
    box(h, plasma, s * 0.05, 0.045, 0.023, 0.007, 0.016, 0.24)
    for (let n = 0; n < 4; n++) box(h, steel, s * 0.053, 0.016, -0.08 + n * 0.034, 0.007, 0.019, 0.011)
    box(h, china, 0, 0.005, -0.353, 0.088, 0.164, 0.38, 0.023)
    box(h, ink, 0, 0.087, -0.355, 0.05, 0.009, 0.288, 0.004)
    box(h, plasma, 0, 0.094, -0.355, 0.016, 0.006, 0.266)
    box(h, blue, 0, 0.008, -0.524, 0.091, 0.168, 0.05, 0.01)
    for (let n = 0; n < 5; n++)
      box(h, rubber, s * 0.043, 0.002, -0.46 + n * 0.044, 0.005, 0.105, 0.016).rotation.x = -0.35
    for (const z of [-0.505, -0.195]) bolt(h, 0, 0.088, z)
    box(slide, steel, s * 0.084, 0.004, -0.656, 0.06, 0.116, 0.302, 0.016)
    box(slide, china, s * 0.088, 0.038, -0.677, 0.063, 0.076, 0.262, 0.012)
    box(slide, plasma, s * 0.088, 0.075, -0.674, 0.02, 0.009, 0.214)
    box(slide, ink, s * 0.086, 0.011, -0.79, 0.073, 0.145, 0.054, 0.012)
    box(slide, copper, s * 0.086, 0.01, -0.773, 0.074, 0.146, 0.009)
    axial(shell, steel, s * 0.076, 0.119, -0.302, 0.013, 0.32)
  }
  axial(slide, plasma, 0, 0.033, -0.64, 0.056, 0.416, 32)
  for (let i = 0; i < 7; i++) axial(slide, i % 3 ? ink : steel, 0, 0.033, -0.542 - i * 0.04, 0.071, 0.025)
  for (const [z, r, m, d] of [
    [-0.82, 0.083, ink, 0.08],
    [-0.854, 0.082, steel, 0.021],
    [-0.874, 0.076, plasma, 0.018],
    [-0.893, 0.074, ink, 0.022],
    [-0.908, 0.052, ice, 0.013],
  ])
    axial(slide, m, 0, 0.033, z, r, d, 16)
  // Recessed linear accelerator with a reciprocating shroud.
  axial(slide, plasma, 0, 0.11, -0.287, 0.04, 0.335, 24)
  for (let n = 0; n < 9; n++)
    axial(slide, n % 4 === 0 ? steel : ink, 0, 0.11, -0.421 + n * 0.031, 0.05, 0.017, 12)
  box(slide, ice, 0, 0.157, -0.312, 0.009, 0.005, 0.259)
  for (let i = 0; i < 8; i++) box(shell, steel, 0, 0.127, 0.041 + i * 0.023, 0.122, 0.019, 0.013, 0.002)
  // Open reflex sight with anti-glare glass and a fine floating reticle.
  const sight = group(shell, 0, 0.131, -0.04)
  box(sight, ink, 0, 0, 0, 0.171, 0.048, 0.141, 0.012)
  for (const s of [-1, 1]) {
    box(sight, ink, s * 0.071, 0.06, 0, 0.025, 0.119, 0.063, 0.012).rotation.z = s * 0.14
    box(sight, steel, s * 0.072, 0.059, 0.033, 0.013, 0.09, 0.006).rotation.z = s * 0.14
    box(sight, plasma, s * 0.076, 0.03, 0.04, 0.009, 0.023, 0.008)
  }
  box(sight, ink, 0, 0.111, 0, 0.148, 0.026, 0.064, 0.011)
  box(sight, china, 0, 0.124, 0, 0.139, 0.009, 0.063, 0.004)
  const lens = new T.MeshBasicMaterial({
    color: 0x29bfff,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
  })
  mesh(sight, new T.PlaneGeometry(0.118, 0.086), lens, 0, 0.058, 0)
  const mark = light(0xff6133, 2.2)
  ring(sight, mark, 0, 0.059, 0.003, 0.015, 0.0018).rotation.x = 0
  ball(sight, ice, 0, 0.059, 0.004, 0.003)
  // A real instrument behind the receiver, with a live charge strip.
  const pad = group(shell, 0, 0.066, 0.293)
  pad.rotation.x = -0.55
  box(pad, ink, 0, 0, 0, 0.212, 0.146, 0.061, 0.018)
  box(pad, steel, 0, 0, 0.027, 0.193, 0.125, 0.018, 0.008)
  const map = texture('visor')
  mesh(
    pad,
    new T.PlaneGeometry(0.178, 0.108),
    surface(0xffffff, 0.32, 0.36, { map, emissiveMap: map, emissive: 0x9eb8ca }),
    0,
    0,
    0.037,
  )
  const bars = new T.InstancedMesh(new T.BoxGeometry(0.011, 0.016, 0.002), plasma, 12)
  rig.add(bars)
  pad.updateMatrix()
  for (let j = 0; j < 12; j++)
    bars.setMatrixAt(
      j,
      pad.matrix.clone().multiply(new T.Matrix4().makeTranslation((j - 5.5) * 0.014, -0.055, 0.039)),
    )
  // Supporting left hand, individually plated fingers and elastic cuff.
  const glove = group(shell, -0.151, -0.122, -0.328)
  glove.rotation.z = -0.72
  box(glove, rubber, 0, 0, 0, 0.141, 0.178, 0.238, 0.046)
  for (let j = 0; j < 4; j++) {
    const z = -0.094 + j * 0.056
    box(glove, ink, 0.005, 0.087, z, 0.15, 0.099, 0.054, 0.017)
    box(glove, steel, -0.056, 0.102, z, 0.037, 0.053, 0.043, 0.011)
  }
  box(glove, rubber, -0.038, 0.105, 0.084, 0.083, 0.219, 0.076, 0.026).rotation.z = -0.27
  box(glove, china, -0.072, 0.102, 0.084, 0.028, 0.109, 0.069, 0.012).rotation.z = -0.27
  cyl(glove, blue, 0, -0.233, 0, 0.108, 0.16, 0.386)
  for (let n = 0; n < 5; n++)
    cyl(glove, n === 2 ? copper : ink, 0, -0.087 - n * 0.018, 0, 0.125, 0.126, 0.015)
  batch(shell)
  batch(slide)
  rig.traverse((o) => {
    o.castShadow = o.receiveShadow = false
  })
  const source = group(slide, 0, 0.033, -0.92),
    tip = new T.Vector3()
  const flare = glow(source, 0x49e7ff, 0, 0.025, -0.024, 0.4)
  const star = glow(source, 0xdcffff, 0, 0.022, -0.025, 0.26)
  rig.scale.setScalar(0.18)
  let lift = 0,
    previous = 0
  function animate(p, time, kick, optic = 0) {
    const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 11)
    const energy = T.MathUtils.clamp(1 - p.cool / 0.57, 0, 1)
    const t = Math.min(0.05, time - previous)
    previous = time
    lift = T.MathUtils.damp(lift, p.hook ? 1 : 0, 11, t)
    const recoil = kick * kick
    rig.visible = !p.dead
    rig.position
      .set(
        0.322 + Math.sin(time * 6) * speed * 0.014,
        -0.33 + Math.cos(time * 12) * speed * 0.011 + Math.sin(time * 2) * 0.005 + lift * 0.027,
        -0.752 + recoil * 0.075,
      )
      .multiplyScalar(0.18)
    rig.rotation.set(
      0.066 + recoil * 0.118,
      0.11,
      0.058 + Math.sin(time * 5) * speed * 0.024 + lift * 0.34 + kick * 0.049,
    )
    // Bring the physical optic onto the true view axis, even while strafing.
    if (optic > 0) {
      rig.position.x *= 1 - optic
      rig.position.y = T.MathUtils.lerp(rig.position.y, -0.19 * 0.18, optic)
      rig.position.z = T.MathUtils.lerp(rig.position.z, (-0.55 + 0.027 * recoil) * 0.18, optic)
      rig.rotation.x = T.MathUtils.lerp(rig.rotation.x, 0.036 * recoil, optic)
      rig.rotation.y *= 1 - optic
      rig.rotation.z *= 1 - optic
    }
    slide.position.z = kick * 0.113
    bars.count = Math.round(energy * 12)
    plasma.color.setHex(0x09dafa).multiplyScalar(0.35 + energy * 1.44 + kick * 2)
    flare.scale.setScalar(0.153 + kick * 0.83)
    flare.material.opacity = 0.19 + recoil
    star.scale.set(0.88 * recoil, 0.12 * recoil, 1)
    star.material.opacity = recoil
  }
  return { animate, origin: () => source.getWorldPosition(tip) }
}

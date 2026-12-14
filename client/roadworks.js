import { T, group, cyl, light, batch, surface, canvasMap } from './graphics.js'
import { box } from './trackside.js'
import { obstacleLane } from '../shared/maps.mjs'

export function roadworks(scene, track) {
  const charcoal = surface(0x272535, 0.42, 0.37),
    yellow = light(0xffbe10, 1.55),
    cone = surface(0xff5420),
    red = light(0xff3e21, 3.2),
    white = light(0xfff5dd, 1.29)
  const stripes = new T.MeshBasicMaterial({
    map: canvasMap(512, 128, (c) => {
      c.fillStyle = '#ebedef'
      c.fillRect(0, 0, 512, 128)
      c.transform(1, 0, -0.7, 1, 0, 0)
      c.fillStyle = '#e42f14'
      for (let x = 0; x < 680; x += 91) c.fillRect(x, 0, 48, 128)
    }),
  })
  const fixed = group(scene),
    moving = []
  function locate(parent, s, lane) {
    const p = track.road(s, lane),
      g = group(parent, p.x, 0, p.z)
    g.rotation.y = p.angle
    return g
  }
  for (const obstacle of track.hazards) {
    const [f, lane, kind] = obstacle,
      s = f * track.length
    const mount = locate(kind === 'sweep' ? scene : fixed, s, 0)
    const wall = group(mount, -lane, 0, 0)
    box(wall, charcoal, 0, 0.31, 0, 4.48, 0.62, 0.96, 0.08)
    box(wall, charcoal, 0, 0.91, 0, 4.34, 0.94, 0.44, 0.07)
    box(wall, stripes, 0, 0.89, -0.234, 4.18, 0.71, 0.063)
    box(wall, red, 0, 0.23, -0.49, 4.23, 0.083, 0.03)
    for (const side of [-1, 1]) {
      cyl(wall, charcoal, side * 1.94, 1.39, 0, 0.125, 0.141, 0.25)
      cyl(wall, yellow, side * 1.94, 1.61, 0, 0.106, 0.122, 0.26)
      box(wall, white, side * 1.86, 0.49, -0.512, 0.48, 0.096, 0.03)
    }
    if (kind === 'sweep') {
      batch(wall)
      moving.push({ wall, obstacle })
      const trackbar = locate(fixed, s, 0)
      box(trackbar, charcoal, 0, 0.044, 0, 16, 0.061, 1.63)
      for (let j = -7; j <= 7; j++) box(trackbar, yellow, j, 0.08, 0, 0.36, 0.028, 1.49).rotation.y = -0.48
    } else if (kind === 'work') {
      for (let j = 0; j < 4; j++)
        for (const side of [-1, 1]) {
          const barrel = locate(fixed, s - 1.9 - j * 2.11, lane + side * (1.82 - j * 0.47))
          box(barrel, charcoal, 0, 0.069, 0, 0.69, 0.14, 0.69)
          cyl(barrel, cone, 0, 0.563, 0, 0.056, 0.332, 0.96, 12)
          cyl(barrel, white, 0, 0.563, 0, 0.179, 0.226, 0.154, 12)
        }
    } else {
      const ramp = locate(fixed, s - 17, lane)
      box(ramp, charcoal, 0, 0.202, 0, 4.97, 0.39, 4.7).rotation.x = -0.08
      for (const side of [-1, 1]) {
        box(ramp, yellow, side * 2.34, 0.416, 0, 0.26, 0.065, 4.7).rotation.x = -0.08
        for (let j = 0; j < 3; j++) {
          const arrow = locate(fixed, s - 18.6 + j * 1.38, lane)
          box(arrow, yellow, side * 1.01, 0.38 + 0.106 * j, 0, 2.34, 0.045, 0.32).rotation.set(
            -0.08,
            side * 0.48,
            0,
          )
        }
      }
    }
  }
  batch(fixed)
  return (tick) => {
    for (const { wall, obstacle } of moving) wall.position.x = -obstacleLane(obstacle, tick)
  }
}

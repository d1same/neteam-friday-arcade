// Offline waiting-room covers. Render the game itself, with a fixed spectator
// position for each map. This entry point isn't shipped to players.
import { maps, flightField } from '../shared/maps.mjs'
import { colors } from '../shared/world.mjs'
import { createMatch } from '../server/match.mjs'
import { world, seeded, warmMap } from '../client/graphics.js'
import { arena } from '../client/arena.js'
import { space } from '../client/space.js'
import { race } from '../client/race.js'

const cameras = {
  gap: [39, 21, 12, -12, 0, -4],
  bridge: [-14, 15, 33, 4, 3, -2],
  plaza: [21, 15, -22, -3, 2, 3],
  reactor: [9, 14, 26, -4, 2, 0],
  port: [-26, 16, -29, 0, 3, 0],
}

window.photograph = async (game, key) => {
  Math.random = seeded(27)
  const canvas = document.createElement('canvas')
  document.body.querySelector('canvas')?.remove()
  document.body.append(canvas)
  const level = game === 'orbit' ? flightField(key, 4) : { ...maps[game][key], mode: 'solo' }
  warmMap(game, level)
  await document.fonts.load('italic 900 126px Brand')
  const state = createMatch(
    game,
    colors.slice(0, 4).map((color, id) => ({ id, color, avatar: id })),
    key,
  )
  state.tick = state.renderTick = 120
  const p = state.players[0]
  if (game === 'apex') {
    for (const [i, car] of state.players.entries()) {
      car.s = [15, 25, 39, 48][i]
      car.lane = [0, 4, -3, 0][i]
      car.speed = 42
    }
  }
  if (game === 'orbit') {
    for (const [i, ship] of state.players.entries()) {
      ship.x = [0, 9, -10, 13][i]
      ship.z = [-6, -5, 6, 10][i]
      ship.yaw = 0.8 + i * 1.4
      ship.shield = 0
      ship.launch = i % 2
      ship.charge = i === 2 ? 58 : 0
    }
  }
  const env = world(canvas, game, level)
  const { camera } = env
  const scene = { pulse: arena, apex: race, orbit: space }[game](env, p.id, level)
  if (game === 'pulse') {
    for (const child of camera.children) if (child !== env.scene.userData.dome) child.visible = false
    camera.fov = 66
  }
  if (game === 'orbit') camera.zoom = 1.4
  camera.updateProjectionMatrix()
  const ready = []
  env.scene.traverse((o) => {
    const map = o.material?.map
    if (map?.image instanceof HTMLImageElement) ready.push(map.image.decode())
  })
  await Promise.all(ready)
  for (let n = 0; n < 8; n++) {
    await new Promise(requestAnimationFrame)
    scene(state, p, 2 + n / 60, 1 / 60, [])
    if (cameras[key]) {
      const [x, y, z, a, b, c] = cameras[key]
      for (const child of camera.children) if (child !== env.scene.userData.dome) child.visible = false
      camera.position.set(x, y, z)
      camera.lookAt(a, b, c)
    }
    if (game === 'apex') {
      const { x, z } = level.road(p.s - 9, -3.9)
      const ahead = level.road(p.s + 4)
      camera.position.set(x, 3.2, z)
      camera.lookAt(ahead.x, -0.84, ahead.z)
    }
    env.draw(1 / 60)
  }
  const data = canvas.toDataURL('image/webp', 0.89).split(',')[1]
  env.dispose()
  return data
}

// Dedicated worker. Practice uses exactly the same map, collision, AI and timing as the LAN server.
import { createMatch, step, standings } from '../server/match.mjs'
import { maps } from '../shared/maps.mjs'
import { empty } from '../shared/world.mjs'
import { sampleInput } from '../shared/input.mjs'
let me, room, match, timer, last, acc
const inputs = new Map()
function lobby() {
  postMessage({ type: 'lobby', online: [me], rooms: room ? [room] : [] })
}
function stop() {
  clearInterval(timer)
  inputs.clear()
  match = null
}
function tick() {
  const now = performance.now()
  acc += Math.min(150, now - last)
  last = now
  while (acc >= 1000 / 60) {
    acc -= 1000 / 60
    const m = match
    if (step(m, inputs)) {
      postMessage({ type: 'end', game: m.game, mapId: m.mapId, mode: m.mode, rows: standings(m) })
      stop()
      lobby()
      return
    }
    if (m.tick % 2 === 0) {
      const { team, respawns, tick, end, players, events, cores, bolts } = m
      postMessage({ type: 'frame', team, respawns, tick, end, players, events, cores, bolts })
      m.events = []
    }
  }
}
onmessage = ({ data: d }) => {
  switch (d.type) {
    case 'ping':
      return postMessage({ type: 'pong', now: d.now })
    case 'hello':
    case 'profile':
      me = { id: 'local', name: d.name, avatar: d.avatar }
      if (room) room.members = [me]
      if (d.type === 'hello') postMessage({ type: 'welcome', id: me.id })
      break
    case 'join':
      room = {
        game: d.game,
        bots: 5,
        difficulty: 'casual',
        mode: 'solo',
        mapId: Object.keys(maps[d.game])[0],
        waiting: [],
        members: [me],
      }
      break
    case 'leave':
      stop()
      room = null
      break
    case 'bots':
      room.bots = Math.max(0, Math.min(8, d.count))
      break
    case 'map':
      room.mapId = d.mapId
      break
    case 'mode':
      room.mode = d.mode
      if (d.mode === 'relay') room.mapId = 'port'
      break
    case 'difficulty':
      room.difficulty = d.difficulty
      break
    case 'input':
      if (match) inputs.set(me.id, sampleInput(d, inputs.get(me.id)))
      return
    case 'start': {
      if (match) return
      const { game, mapId, mode, bots, difficulty } = room
      if (mode !== 'solo' && !bots)
        return postMessage({ type: 'error', message: 'Add at least one bot for team practice.' })
      const roster = [
        me,
        ...Array.from({ length: bots }, (_, i) => ({
          id: 'bot' + i,
          bot: true,
          avatar: (me.avatar + i + 1) % 9,
          name: ['Cache', 'Reboot', 'Kernel', 'Pixel', 'Cloud', 'Patch', 'Proxy', 'Debug'][i],
        })),
      ]
      match = createMatch(game, roster, mapId, mode, difficulty)
      const yaw = match.players.find((p) => p.id === me.id).yaw
      inputs.set(me.id, { ...empty(), yaw })
      postMessage({ type: 'start', game, mapId, mode, seats: match.seats, yaw })
      last = performance.now()
      acc = 0
      timer = setInterval(tick, 6)
      return
    }
    default:
      return
  }
  lobby()
}

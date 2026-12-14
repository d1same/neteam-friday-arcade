import http from 'node:http'
import { mkdirSync, createReadStream, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { games, clamp, empty } from '../shared/world.mjs'
import { createMatch, step, standings } from './match.mjs'
import { maps } from '../shared/maps.mjs'
import { Scores } from './scores.mjs'

const dir = process.env.DATA_DIR || 'data'
mkdirSync(dir, { recursive: true })
const scores = new Scores(join(dir, 'arcade.db'))
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0]
  if (url === '/health') return res.end('ok')
  const file = url === '/' ? 'index.html' : url.slice(1)
  const mime = types[extname(file)]
  if (
    !mime ||
    !/^[a-zA-Z0-9_.-]+$/.test(file) ||
    !statSync('dist/' + file, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control':
      mime.startsWith('image') || mime.startsWith('font') ? 'public,max-age=86400' : 'no-cache',
  })
  createReadStream('dist/' + file)
    .on('error', () => res.destroy())
    .pipe(res)
})
const wss = new WebSocketServer({ server, maxPayload: 2048 })
const users = new Map(),
  rooms = new Map(
    Object.keys(games).map((game) => [
      game,
      { game, mapId: Object.keys(maps[game])[0], members: [], bots: 3, inputs: new Map(), match: null },
    ]),
  )
const send = (u, data) => {
  if (u?.ws?.readyState === 1) u.ws.send(JSON.stringify(data))
}
const profile = ({ id, name, avatar, game }) => ({ id, name, avatar, game })
const bots = ['Flux', 'Dash', 'Glitch', 'Bit', 'Echo', 'Nova', 'Switch', 'Pixel']
function lobby() {
  const online = [...users.values()].filter((u) => u.ws).map(profile)
  const info = [...rooms.values()].map((r) => ({
    game: r.game,
    mapId: r.mapId,
    playing: !!r.match,
    bots: Math.min(9 - r.members.length, r.bots),
    members: r.members.map(profile),
  }))
  for (const u of users.values()) send(u, { type: 'lobby', online, rooms: info })
}
function leave(u) {
  const r = rooms.get(u.game)
  if (r) {
    r.members = r.members.filter((x) => x !== u)
    r.inputs.delete(u.id)
    const p = r.match?.players.find((x) => x.id === u.id)
    if (p) p.left = true
    if (!r.members.length) {
      r.match = null
      r.bots = 3
    }
    u.game = null
  }
}
function enter(u, game) {
  const r = rooms.get(game)
  if (!r || u.game) return
  if (r.match || r.members.length >= 9)
    return send(u, { type: 'error', message: 'This room is busy. Try again after the round.' })
  r.members.push(u)
  u.game = game
  lobby()
}
function start(r) {
  if (r.match || !r.members.length) return
  const roster = r.members.map(profile)
  for (let i = 0; i < Math.min(r.bots, 9 - r.members.length); i++)
    roster.push({ name: bots[i], id: 'bot' + i, bot: true, avatar: i + 1 })
  r.match = createMatch(r.game, roster, r.mapId)
  r.inputs.clear()
  for (const p of r.match.players) {
    r.inputs.set(p.id, { ...empty(), yaw: p.yaw })
    send(users.get(p.id), { type: 'start', game: r.game, mapId: r.mapId, yaw: p.yaw })
  }
  lobby()
}
function number(v, min, max) {
  return Number.isFinite(v) ? clamp(v, min, max) : 0
}
function update(u, d) {
  const name =
    typeof d.name === 'string'
      ? d.name
          .trim()
          .replace(/[^\p{L}\p{N} ._\-]/gu, '')
          .slice(0, 16)
      : ''
  u.name = name || 'Player ' + u.id.slice(0, 3).toUpperCase()
  u.avatar = Math.round(number(d.avatar, 0, 8))
}
wss.on('connection', (ws) => {
  let u
  ws.alive = true
  ws.on('pong', () => {
    ws.alive = true
  })
  ws.on('error', () => ws.terminate())
  ws.on('message', (buf) => {
    let d
    try {
      d = JSON.parse(buf)
    } catch {
      return
    }
    if (!d || typeof d !== 'object') return
    if (!u) {
      if (d.type !== 'hello' || typeof d.key !== 'string' || !/^[a-f0-9]{32}$/.test(d.key)) return ws.close()
      const id = createHash('sha256').update(d.key).digest('hex').slice(0, 14)
      u = users.get(id) || { id }
      if (u.ws) {
        send(u, { type: 'replaced' })
        u.ws.close()
      }
      clearTimeout(u.timeout)
      u.ws = ws
      users.set(id, u)
      if (!u.game) update(u, d)
      send(u, { type: 'welcome', id, url: process.env.ARCADE_URL || '' })
      const match = rooms.get(u.game)?.match
      if (match)
        send(u, {
          type: 'start',
          game: u.game,
          mapId: match.mapId,
          yaw: match.players.find((p) => p.id === id).yaw,
        })
      lobby()
      return
    }
    if (u.ws !== ws) return
    const r = rooms.get(u.game)
    if (d.type === 'ping') send(u, { type: 'pong', now: d.now })
    if (d.type === 'profile' && !r?.match) {
      update(u, d)
      lobby()
    }
    if (d.type === 'join') enter(u, d.game)
    if (d.type === 'leave') {
      leave(u)
      lobby()
    }
    if (d.type === 'scores')
      send(u, {
        type: 'scores',
        ...scores.read(
          rooms.has(d.game) ? d.game : '',
          !!d.week,
          !!d.practice,
          typeof d.mapId === 'string' ? d.mapId : '',
        ),
      })
    if (!r) return
    if (
      d.type === 'map' &&
      !r.match &&
      r.members[0] === u &&
      typeof d.mapId === 'string' &&
      Object.hasOwn(maps[r.game], d.mapId)
    ) {
      r.mapId = d.mapId
      lobby()
    }
    if (d.type === 'bots' && r.members[0] === u && !r.match) {
      r.bots = Math.round(number(d.count, 0, 8))
      lobby()
    }
    if (d.type === 'start' && r.members[0] === u) start(r)
    if (d.type === 'input' && r.match) {
      const old = r.inputs.get(u.id)
      r.inputs.set(u.id, {
        x: number(d.x, -1, 1),
        z: number(d.z, -1, 1),
        yaw: number(d.yaw, -1e5, 1e5),
        pitch: number(d.pitch, -1.54, 1.54),
        jump: !!d.jump,
        dash: !!d.dash,
        fire: !!d.fire,
        tap: !!old?.tap || (!!d.fire && !old?.fire),
        view: d.view,
        at: performance.now(),
      })
    }
  })
  ws.on('close', () => {
    if (!u || u.ws !== ws) return
    u.ws = null
    const r = rooms.get(u.game)
    if (r) r.inputs.delete(u.id)
    const drop = () => {
      leave(u)
      users.delete(u.id)
      lobby()
    }
    if (r?.match) {
      u.timeout = setTimeout(drop, 12000)
      lobby()
    } else drop()
  })
})
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate()
      continue
    }
    ws.alive = false
    ws.ping()
  }
}, 15000).unref()
let last = performance.now(),
  acc = 0
setInterval(() => {
  const now = performance.now()
  acc += Math.min(250, now - last)
  last = now
  while (acc >= 1000 / 60) {
    acc -= 1000 / 60
    for (const r of rooms.values()) {
      const m = r.match
      if (!m) continue
      for (const i of r.inputs.values())
        if (now - i.at > 450) Object.assign(i, empty(), { yaw: i.yaw, pitch: i.pitch, tap: false })
      if (step(m, r.inputs)) {
        const rows = standings(m)
        scores.save(r.game, rows, Date.now(), m.mapId)
        for (const u of r.members) send(u, { type: 'end', game: r.game, mapId: m.mapId, rows })
        r.match = null
        lobby()
      } else if (m.tick % 3 === 0) {
        const { tick, end, players, events, cores, bolts } = m
        const msg = JSON.stringify({ type: 'frame', tick, end, players, events, cores, bolts }, (_, v) =>
          typeof v === 'number' ? Math.round(v * 10000) / 10000 : v,
        )
        for (const { ws } of r.members) if (ws?.readyState === 1 && ws.bufferedAmount < 150000) ws.send(msg)
        m.events = []
      }
    }
  }
}, 5)
server.listen(Number(process.env.PORT || 4802), '0.0.0.0', () =>
  console.log('Neteam Arcade listening on ' + server.address().port),
)

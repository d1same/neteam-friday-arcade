import { fixture,makeCup,finishRound,mapFor } from './cup.mjs'
import { series } from '../shared/season.mjs'
import { sampleInput } from '../shared/input.mjs'
import http from 'node:http'
import { writeFileSync, mkdirSync, createReadStream, statSync } from 'node:fs'
import { pipeline } from 'node:stream'
import { extname, join } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { checkpoint } from './continuity.mjs'
import { lineup } from '../shared/breach.mjs'
import { WebSocketServer } from 'ws'
import { clamp, empty } from '../shared/world.mjs'
import { createMatch, step, standings, joinLive, departedHumans } from './match.mjs'
import { maps, gameModes, defaultMode } from '../shared/maps.mjs'
import { Scores } from './scores.mjs'

import {TeamRadio} from './voice.mjs'
import {monitorEventLoopDelay} from 'node:perf_hooks'
const lag=monitorEventLoopDelay({resolution:10})
lag.enable()
let packets=0,skips=0,peak=0,honorsAt=0,honors={}

const defaultMaps={pulse:'gap',apex:'neon',orbit:'belt',breach:'port'}
const practice = process.argv[2] === '--practice'
const dir = practice ? process.argv[5] : process.env.DATA_DIR || 'data'
mkdirSync(dir, { recursive: true })
const scores = new Scores(join(dir, 'arcade.db'))
const streamFile = (path, res) => pipeline(createReadStream(path), res, () => {})
const types = {
  '.html': 'text/html',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.pck': 'application/octet-stream',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const installer = 'NeteamArcadeSetup.exe'
const desktop = !practice && statSync('downloads/' + installer, { throwIfNoEntry: false })?.isFile()
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0]
  if (url === '/favicon.ico') {res.writeHead(204);return res.end()}
  if (url === '/health') return res.end('ok')
  if (!practice && url === '/arcade.json') {
    const params = new URLSearchParams(req.url.slice(url.length))
    const game = params.get('game')
    const online = [...users.values()].filter(u=>u.ws?.readyState===1).length
    const state = [...rooms.values()].map(r=>({game:r.game, playing:!!r.match, seats:r.members.length}))
    const result = { online, rooms:state }
    if (game==='all' || rooms.has(game)) {
      const week = params.get('period')==='month'?'month':params.get('period')==='week'
      result.board = scores.board(game==='all'?'':game,week,false,10)
        .map(({name,played,wins,xp})=>({name,played,wins,xp}))
    }
    res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store'})
    return res.end(JSON.stringify(result))
  }
  if (!practice && url === '/clients.json') {
    const available = name => !!statSync('downloads/' + name, {throwIfNoEntry:false})?.size
    res.writeHead(200, {'Content-Type':'application/json', 'Cache-Control':'no-store'})
    return res.end(JSON.stringify({
      browser: ['html','js','wasm','pck'].every(ext=>available('play/index.'+ext)),
      windows: !!(desktop && available('release.json') && available('NeteamArcade.msi')),
    }))
  }
  if (!practice && url === '/play') {
    res.writeHead(302,{Location:'/play/'})
    return res.end()
  }
  if (!practice && url.startsWith('/play/')) {
    const asset = url.slice(6) || 'index.html'
    if (!/^index(?:\.audio(?:\.position)?\.worklet)?\.(?:js|wasm|html|pck|png)$/.test(asset)) {
      res.writeHead(404)
      return res.end()
    }
    const raw='downloads/play/'+asset
    const zipped=/\bgzip\b/i.test(req.headers['accept-encoding'] || '') && statSync(raw+'.gz',{throwIfNoEntry:false})?.isFile()
    const path=zipped?raw+'.gz':raw
    const info=statSync(path,{throwIfNoEntry:false})
    if (!info?.isFile()) { res.writeHead(404);return res.end() }
    const etag='W/"'+info.size+'-'+info.mtimeMs+'"'
    res.setHeader('Cache-Control','no-cache')
    res.setHeader('Vary','Accept-Encoding')
    res.setHeader('ETag',etag)
    if (req.headers['if-none-match']===etag) {res.writeHead(304);return res.end()}
    if (zipped) res.setHeader('Content-Encoding','gzip')
    res.writeHead(200,{'Content-Type':types[extname(asset)],'Content-Length':info.size})
    if(req.method==='HEAD')return res.end()
    return streamFile(path, res)
  }
  if(!practice && url==='/operations.json'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
    if(Date.now()>honorsAt){honors=scores.honors();honorsAt=Date.now()+5000}
    return res.end(JSON.stringify({version:'8.2.3',peak,honors,rss:Math.round(process.memoryUsage().rss/1048576),
      online:[...users.values()].filter(u=>u.ws).length,lag99:Math.round(lag.percentile(99)/1e6),uptime:Math.floor(process.uptime()),lag:Math.round(lag.percentile(95)/1e6),packets,skips,
      rooms:[...rooms.values()].map(r=>({game:r.game,playing:!!r.match,mode:r.match?.mode||r.mode,map:r.match?.mapId||r.mapId,
        modeName:gameModes[r.match?.breach?'breach':r.match?.game||r.game]?.[r.match?.mode||r.mode]?.name,mapName:(maps[r.match?.game||r.game]||maps.pulse)?.[r.match?.mapId||r.mapId]?.name,
        players:r.members.filter(u=>u.ws).length,watching:r.spectators.size,waiting:r.waiting.length,
        votes:r.votes.size,recovered:!!r.recovered,cup:r.cup?r.cup.round+1:0,bots:r.match?.players.filter(p=>p.bot&&!p.left).length||0,
        ping:Math.max(0,...r.members.map(u=>u.ping||0)),slow:r.members.filter(u=>u.ping>100||u.ws?.bufferedAmount>24576).length,
        fps:r.members.filter(u=>u.fps).reduce((n,u)=>n?Math.min(n,u.fps):u.fps,0),
        seconds:r.match?Math.ceil((r.match.end-r.match.tick)/60):0}))}))
  }
  const file = url === '/' ? 'index.html' : url==='/admin'?'admin.html':url.slice(1)
  if(!practice && file==='ultra-v8.zip'){
    const path='downloads/'+file
    const size=statSync(path,{throwIfNoEntry:false})?.size
    if(!size){res.writeHead(404);return res.end()}
    res.writeHead(200,{'Content-Length':size,'Content-Type':'application/zip','Cache-Control':'no-cache'})
    if(req.method==='HEAD')return res.end()
    return streamFile(path, res)
  }
  if (desktop && (file === installer || file === "NeteamArcade.msi" || file === 'release.json')) {
    const path = 'downloads/' + file
    const size = statSync(path, { throwIfNoEntry: false })?.size
    if (!size) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, {
      'Content-Length': size,
      'Cache-Control': 'no-store',
      'Content-Type': file !== 'release.json' ? 'application/octet-stream' : 'application/json',
      ...(file !== 'release.json' ? { 'Content-Disposition': 'attachment; filename="' + file + '"' } : {}),
    })
    if (req.method === 'HEAD') return res.end()
    return streamFile(path, res)
  }
  const mime = types[extname(file)]
  if (practice || (!/^map-[a-z0-9]+\.webp$/.test(file) && !['admin.html','voice.html','voice.js','index.html','credits.txt','company.png','breach.webp','vanguard.webp','apex.webp','orbit.webp','condensed.woff2','inter.woff2','home.css','home.js'].includes(file)) || !mime || !/^[a-zA-Z0-9_.-]+$/.test(file)) {
    res.writeHead(404)
    return res.end()
  }
  const gzip =
    mime.startsWith('text/') &&
    /\bgzip\b/i.test(req.headers['accept-encoding'] || '') &&
    statSync('dist/' + file + '.gz', { throwIfNoEntry: false })?.isFile()
  const path = 'dist/' + file + (gzip ? '.gz' : '')
  const info = statSync(path, { throwIfNoEntry: false })
  if (!info?.isFile()) {
    res.writeHead(404)
    return res.end()
  }
  const etag = 'W/"' + info.size + '-' + info.mtimeMs + '"'
  res.setHeader('Vary', 'Accept-Encoding')
  res.setHeader('ETag', etag)
  res.setHeader('Cache-Control', (mime.startsWith('text/') || file==='home.js') ? 'no-cache' : 'public,max-age=86400')
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304)
    return res.end()
  }
  if (gzip) res.setHeader('Content-Encoding', 'gzip')
  res.writeHead(200, { 'Content-Type': mime, 'Content-Length': info.size })
  if (req.method === 'HEAD') return res.end()
  streamFile(path, res)
})
const wss = new WebSocketServer({ server, maxPayload: 2048 })
const users = new Map(),
  rooms = new Map(
    Object.keys(lineup).map((game) => [
      game,
      {
        game,
        mode: defaultMode[game],
        mapId: defaultMaps[game],
        members: [],
        spectators: new Set(),
        votes:new Map(),
        waiting: [],
        bots: 3,
        difficulty: 'mixed',
        inputs: new Map(),
        match: null,
      },
    ]),
  )
const radio=new TeamRadio(rooms)
const send = (u, data) => {
  if (u?.ws?.readyState === 1) u.ws.send(JSON.stringify(data))
}
const profile = ({ id, name, avatar, game, car, style, hair, kit, rim,spoiler,glow,plate,badge,plane,livery,title,paint,bodykit }) => ({ id, name, avatar, game, car, style, hair, kit,rim,spoiler,glow,plate,badge,plane,livery,title,paint,bodykit })
const bots = ['Flux', 'Dash', 'Glitch', 'Bit', 'Echo', 'Nova', 'Switch', 'Pixel']
function lobby() {
  const online = [...users.values()]
    .filter((u) => u.ws)
    .map((u) => ({ ...profile(u), watching: u.watching, queued: u.queued }))
  peak=Math.max(peak,online.length)
  const info = [...rooms.values()].map((r) => ({
    game: r.game,
    mode: r.mode,
    mapId: r.mapId,
    playing: !!r.match,
    ballots:r.members.filter(v=>r.votes.has(v.id)).map(v=>r.votes.get(v.id)),
    cup:r.cup?r.cup.round+1:0,total:r.cup?.schedule.length,
    audience: [...r.spectators].filter((u) => u.ws).length,
    bots: Math.min(9 - r.members.length, ['departments','packets'].includes(r.mode)?9:r.mode==='range'?0:r.bots),
    difficulty: r.difficulty,
    members: r.members.map(profile),
    waiting: r.waiting.map(profile),
  }))
  const packet = JSON.stringify({ type: 'lobby', online, rooms: info })
  for (const u of users.values()) if(u.compatible && u.ws?.readyState===1)u.ws.send(packet)
}
// Spectators receive the existing broadcast, never a player, input slot or score.
function sendStart(u, r) {
  const match = r.match
  if(u){u.firstFrame=true;u.preparing=u.readySignal?performance.now()+25000:0}
  send(u, {
    type: 'start',
    saboteur:match.secret===u.id,game: match.breach?'breach':match.game, room:r.game, air:match.air, cup:r.cup?r.cup.round+1:0,total:r.cup?.schedule.length,
    seats: match.seats,
    mode: match.mode,
    mapId: match.mapId,
    spectating: !!u.watching,
    pitch: match.players.find((p) => p.id === u.id)?.pitch ?? 0,
    yaw: match.players.find((p) => p.id === u.id)?.yaw ?? 0,
  })
}
function watch(u, game) {
  if (u.game || u.watching || (u.queued && u.queued !== game)) return
  const r = rooms.get(game)
  if (!r?.match) return send(u, { type: 'error', message: 'This match is no longer live.' })
  r.spectators.add(u)
  u.watching = game
  sendStart(u, r)
  lobby()
}
function closeAudience(r, result) {
  for (const u of r.spectators) {
    u.watching = null
    send(u, result ? { ...result, spectating: true } : { type: 'watchStopped' })
  }
  r.spectators.clear()
}
function admit(r) {
  if (r.match) return
  while (r.waiting.length && r.members.length < 9) {
    const next = r.waiting.shift()
    next.queued = null
    next.game = r.game
    r.members.push(next)
  }
}
function queue(u, game) {
  const r = rooms.get(game)
  if (!r || u.game || u.queued || (u.watching && u.watching !== game)) return
  u.queued = game
  r.waiting.push(u)
  admit(r)
  lobby()
}
function unwatch(u) {
  if (u.watching) {
    rooms.get(u.watching).spectators.delete(u)
    u.watching = null
  }
}
function leave(u) {
  radio.drop(u)
  unwatch(u)
  rooms.get(u.game)?.votes.delete(u.id)
  if (u.queued) {
    const room = rooms.get(u.queued)
    room.waiting = room.waiting.filter((other) => other !== u)
    u.queued = null
  }
  const r = rooms.get(u.game)
  if (r) {
    r.members = r.members.filter((x) => x !== u)
    r.inputs.delete(u.id)
    r.match?.loading?.delete(u.id)
    const p = r.match?.players.find((x) => x.id === u.id)
    if (p) p.left = true
    if (!r.members.length) {
      closeAudience(r)
      r.match = null
      r.cup=null
      saveRound()
      if (!r.waiting.length) {
        r.bots = 3
        r.difficulty = 'mixed'
        r.mode = defaultMode[r.game]
        r.mapId=defaultMaps[r.game]
      }
    }
    u.game = null
    admit(r)
  }
}
function enter(u, game, quick=false) {
  const r = rooms.get(game)
  if (!r || u.game || (u.watching && u.watching !== game) || (u.queued && u.queued !== game)) return
  if(quick && r.members.length>=9)return r.match?watch(u,game):queue(u,game)
  if (r.match && r.members.length < 9) {
    const p = joinLive(r.match, profile(u))
    if (!p) return send(u, { type: 'error', message: 'The last spot was taken. Try Join next.' })
    leave(u)
    r.members.push(u)
    u.game = game
    r.inputs.set(u.id, { ...empty(), yaw: p.yaw, pitch: p.pitch })
    sendStart(u, r)
    lobby()
    return
  }
  if (u.queued || u.watching)
    return send(u, { type: 'error', message: 'The room is full. Join next to wait for a seat.' })
  if (r.members.length >= 9)
    return send(u, { type: 'error', message: 'This room is busy. Try again after the round.' })
  r.members.push(u)
  u.game = game
  // Only the first arrival can start an empty room. Never start someone else's lobby.
  if(quick&&r.members.length===1&&!r.cup){
    r.difficulty='casual'
    r.bots=3
    return start(r, u.readySignal ? u.id : null)
  }
  lobby()
}
function start(r, quickOwner = null) {
  if (r.match || !r.members.length) return
  if(!r.cup&&r.votes.size){
    const tally=new Map([[r.mapId,0]])
    for(const id of r.votes.values())if(mapFor(r.game,r.mode,id)===id)tally.set(id,(tally.get(id)||0)+1)
    r.mapId=[...tally].sort((a,b)=>b[1]-a[1])[0][0]
  }
  r.votes.clear()
  const {game,mode,mapId}=r.cup?fixture(r.cup):r
  const roster = r.members.map(profile)
  if(['teams','ctf','relay','squad','siege','carrier','vault','coffee','attack','control','cargo','soccer'].includes(mode)){
    const ranks=roster.map(p=>({...p,rate:scores.rating(p.id)})).sort((a,b)=>b.rate-a.rate)
    // Snake draft for alternating team slots, preserving the host in the lobby.
    for(let i=2;i+1<ranks.length;i+=4)[ranks[i],ranks[i+1]]=[ranks[i+1],ranks[i]]
    roster.splice(0,roster.length,...ranks.map(({rate,...p})=>p))
  }
  if(mode==='vault'&&roster.length%2){
    if(r.swapVault)roster.push(roster.shift())
    r.swapVault=!r.swapVault
  }
  if(['departments','packets'].includes(mode)){
    const ranked=roster.sort((a,b)=>scores.rating(b.id)-scores.rating(a.id))
    roster.splice(0,roster.length,...[0,1,2,5,4,3,6,7,8].map(i=>ranked[i]).filter(Boolean))
  }
  for (let i = 0; i < Math.min((['departments','packets'].includes(mode)?9:mode==='range'?0:Math.max(r.cup?1:0,r.bots)), 9 - r.members.length); i++)
    roster.push({ name: bots[i], id: 'bot' + i, bot: true, avatar: i + 1,car:i%7,style:i%5,hair:i%6,kit:i%5,plane:i%3,livery:i%4 })
  if (['teams','relay','ctf','departments','hide','props','infected','escort','last','derby','chase','knockout','squad','control','siege','cargo','carrier','soccer','impostor','potato','attack','coffee','vault','juggernaut','royale'].includes(mode) && roster.length < 2)
    return send(r.members[0], {
      type: 'error',
      message: 'Add at least one bot or another player for a team match.',
    })
  if(mode==='departments'){
    try{roster.splice(0,roster.length,...scores.draft(roster))}
    catch(e){console.error('Department draft failed',e.message)}
  }
  r.recovered=false
  r.match = createMatch(game,roster,mapId,mode,r.difficulty)
  r.match.quickOwner = quickOwner
  if(r.cup){r.match.hardEnd=60*90;r.match.end=Math.min(r.match.end,r.match.hardEnd)}
  // A cold WebGL scene can take longer to compile than the countdown.
  // Only wait for original players, never an observer or a live join.
  r.match.loading = new Set(r.members.filter(u=>u.web && u.ws?.readyState===1).map(u=>u.id))
  r.match.deadline = performance.now()+25000
  r.inputs.clear()
  for (const p of r.match.players) {
    r.inputs.set(p.id, { ...empty(), yaw: p.yaw, pitch: p.pitch })
    if (!p.bot) sendStart(users.get(p.id), r)
  }
  saveRound()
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
  for(const [k,max] of Object.entries({car:6,style:4,hair:5,kit:4,rim:2,spoiler:2,glow:3,plane:2,livery:3}))u[k]=Math.round(number(d[k],0,max))
  u.badge=typeof d.badge==='string'&&/^[0-6]{64}$/.test(d.badge)?d.badge:''
  u.title=scores.title(u.id,u.badge)
  u.paint=Math.round(number(d.paint,0,6))
  u.bodykit=Math.round(number(d.bodykit,0,2))
  u.plate=typeof d.plate==='string'?d.plate.toUpperCase().replace(/[^0-9A-Z -]/g,'').slice(0,8):''
  u.avatar = Math.round(number(d.avatar, 0, 8))
}
const deviceId = (key) => createHash('sha256').update(key).digest('hex').slice(0, 14)
// Only the issuing socket can grant access. Never share its long-lived secret.
function pair(u, d) {
  const now = Date.now()
  if (u.game || u.watching || u.queued)
    return send(u, { type: 'error', message: 'Return to the lobby before linking.' })
  if (d.type === 'pairCode') {
    const code = randomBytes(6).toString('hex').toUpperCase()
    u.pair = { code, until: now + 120000 }
    return send(u, { type: 'pairCode', code })
  }
  if (now < (u.nextLink || 0))
    return send(u, { type: 'error', message: 'Wait a moment before trying another code.' })
  u.nextLink = now + 1500
  const source = [...users.values()].find(
    (p) => p !== u && p.ws && p.pair?.until > now && p.pair.code === d.code,
  )
  if (!source || source.game || source.watching || source.queued)
    return send(u, {
      type: 'error',
      message: 'Invalid or expired code. Keep the browser lobby open and try again.',
    })
  source.pair = null
  const key = randomBytes(16).toString('hex')
  scores.link(deviceId(key), source.id)
  send(u, { type: 'linked', key, name: source.name, avatar: source.avatar })
}
const ipSockets = new Map()
const allowedOrigin = (req) => {
  const origin = req.headers.origin
  if (!origin) return true
  try {
    const host = new URL(origin).host
    const forwarded = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim()
    return host === req.headers.host || (!!forwarded && host === forwarded)
  } catch {
    return false
  }
}
wss.on('connection', (ws, req) => {
  if (!allowedOrigin(req)) return ws.close(1008)
  const ip = req.socket?.remoteAddress || ''
  const active = (ipSockets.get(ip) || 0) + 1
  if (active > 24) return ws.close(1008)
  ipSockets.set(ip, active)
  let released = false
  const releaseIp = () => {
    if (released) return
    released = true
    const n = (ipSockets.get(ip) || 1) - 1
    if (n <= 0) ipSockets.delete(ip)
    else ipSockets.set(ip, n)
  }
  let u
  let speaker
  const helloTimer = setTimeout(() => {
    if (!u && !speaker) ws.close(1008)
  }, 5000)
  helloTimer.unref()
  ws.alive = true
  ws.on('pong', () => {
    ws.alive = true
  })
  ws.on('error', () => ws.terminate())
  ws.on('message', (buf,binary) => {
    if(speaker)return binary&&radio.talk(speaker,ws,buf)
    if(binary)return ws.close(1008)
    let d
    try {
      d = JSON.parse(buf)
    } catch {
      return
    }
    if (!d || typeof d !== 'object') return
    if (!u) {
      if(!practice&&d.type==='voice'){
        speaker=radio.connect(ws,d.ticket)
        if(speaker)clearTimeout(helloTimer)
        return
      }
      if (d.type !== 'hello' || typeof d.key !== 'string' || !/^[a-f0-9]{32}$/.test(d.key)) return ws.close()
      clearTimeout(helloTimer)
      const devId = deviceId(d.key)
      const id = scores.linkedPlayer(devId)

      const compatible = d.protocol === 82
      const existing = users.get(id)
      if (!compatible && (existing?.game || existing?.watching || existing?.queued)) {
        ws.send(JSON.stringify({ type: 'error', message: 'Open Settings and check for updates to play on this LAN.' }))
        return
      }
      u = existing || { id }
      u.compatible = compatible
      u.web = d.web === true
      u.readySignal = u.web && d.readySignal===true
      if (u.ws) {
        radio.drop(u)
        send(u, { type: 'replaced' })
        u.ws.close()
      }
      clearTimeout(u.timeout)
      u.pair = null
      u.ws = ws
      users.set(id, u)
      if (!u.game && !u.watching) {
        update(u, d)
        if (d.auto) {
          const inUse = new Set(
            [...users.values()].filter((other) => other !== u && other.ws).map((other) => other.avatar),
          )
          u.avatar = Array.from({ length: 9 }, (_, n) => n).find((n) => !inUse.has(n)) ?? u.avatar
        }
      }
      send(u, { type: 'welcome', desktop, id, avatar: u.avatar, url: process.env.ARCADE_URL || '' })
      if(!compatible && d.protocol!=null)return send(u,{type:'error',message:'Refresh the browser or check for updates in Settings to play Arcade 8.2.'})
      const current = rooms.get(u.game || u.watching)
      if(current?.match){
        if(current.recovered&&!u.web)current.match.loading.delete(u.id)
        sendStart(u,current)
      }
      lobby()
      return
    }
    if (u.ws !== ws) return
    const r = rooms.get(u.game)
    if (d.type === 'pairCode' || d.type === 'pair') return pair(u, d)
    if (d.type === 'devices') return send(u, { type: 'devices', devices: scores.linkedDevices(u.id) })
    if (d.type === 'unlink') {
      if (u.game || u.watching || u.queued)
        return send(u, { type: 'error', message: 'Return to the lobby before managing linked devices.' })
      const removed = scores.unlink(u.id, typeof d.device === 'string' ? d.device : '')
      return send(u, { type: 'unlinked', removed, devices: scores.linkedDevices(u.id) })
    }
    if(!practice&&d.type==='voiceTicket'){
      const ticket=radio.request(u)
      return send(u,ticket?{type:'voiceTicket',ticket}:{type:'error',message:'Team voice requires a live team or co-op match.'})
    }
    if (d.type === 'loaded'){
      u.preparing=0
      const m=r?.match
      // Only shorten a fresh solo browser launch after its first rendered frame.
      // Keep the usual three seconds if another player joined while loading.
      if(m?.loading.delete(u.id) && m.quickOwner===u.id && r.members.length===1 &&
         m.tick===-180 && performance.now()<m.deadline) m.tick=-60
    }
    if(d.type==='ping'){
      u.ping=Math.round(number(d.ms,0,9999));u.fps=Math.round(number(d.fps,0,1000))
      send(u,{type:'pong',now:Number.isFinite(d.now)?d.now:0})
    }
    if(d.type==='invite'&&r&&!r.match&&u.compatible&&performance.now()>(u.invited||0)){
      const other=users.get(d.id)
      if(other&&other!==u&&!other.game&&!other.queued&&!other.watching){
        send(other,{type:'invite',game:r.game,name:u.name})
        u.invited=performance.now()+3500
      }
    }
    if (d.type === 'profile' && !r?.match && performance.now() >= (u.nextProfile || 0)) {
      u.nextProfile = performance.now() + 500
      update(u, d)
      lobby()
    }
    if (!u.compatible && ['join', 'watch', 'queue'].includes(d.type))
      return send(u, { type: 'error', message: 'Open Settings and check for updates to play on this LAN.' })
    if(['join','queue','watch'].includes(d.type)&&!rooms.has(d.game))return send(u,{type:'error',message:'This game is no longer in the arcade.'})
    if (d.type === 'watch') watch(u, d.game)
    if (d.type === 'queue') queue(u, d.game)
    if (d.type === 'unwatch') {
      unwatch(u)
      lobby()
    }
    if (d.type === 'join') enter(u, d.game, d.quick===true)
    if (d.type === 'leave') {
      leave(u)
      lobby()
    }
    if (d.type === 'scores' && performance.now() >= (u.nextScores || 0)) {
      u.nextScores = performance.now() + 1000
      send(u, {
        type: 'scores', profile:scores.profile(u.id),cups:scores.cups(!!d.practice),
        ...scores.read(
          rooms.has(d.game) ? d.game : '',
          d.month?'month':!!d.week,
          !!d.practice,
          typeof d.mapId === 'string' ? d.mapId : '',
          typeof d.mode === 'string' ? d.mode : '',
        ),
      })
    }
    if (!r) return
    if(d.type==='cup'&&!r.match&&!r.cup&&r.game==='pulse'&&r.members[0]===u){
      r.cup=makeCup(d.preset,d.picks)
      return start(r)
    }
    if(r.cup&&!r.match){
      if(d.type==='vote'&&r.cup.schedule[r.cup.round].slice(2).includes(d.mapId))r.cup.votes[u.id]=d.mapId
      return
    }
    if(d.type==='mapVote'&&!r.match&&!r.cup&&typeof d.mapId==='string'&&mapFor(r.game,r.mode,d.mapId)===d.mapId){
      r.votes.set(u.id,d.mapId)
      lobby()
      return
    }
    if (
      d.type === 'map' &&
      !r.match &&
      r.members[0] === u &&
      typeof d.mapId === 'string' &&
      mapFor(r.game,r.mode,d.mapId)===d.mapId
    ) {
      r.mapId = d.mapId
      if(r.members.length>1)r.votes.set(u.id,d.mapId)
      if (r.mode === 'roam' && d.mapId !== 'neon') r.mode = 'clash'
      lobby()
    }
    if (
      d.type === 'mode' &&
      !r.match &&
      r.members[0] === u &&
      typeof d.mode === 'string' &&
      Object.hasOwn(gameModes[r.game], d.mode)
    ) {
      r.votes.clear()
      r.mode = d.mode
      r.mapId=mapFor(r.game,d.mode,r.mapId)
      if (r.game==='pulse' && d.mode === 'relay') r.mapId = 'port'
      lobby()
    }
    if (
      d.type === 'difficulty' &&
      r.members[0] === u &&
      !r.match &&
      ['casual', 'mixed', 'sharp'].includes(d.difficulty)
    ) {
      r.difficulty = d.difficulty
      lobby()
    }
    if (d.type === 'bots' && r.members[0] === u && !r.match) {
      r.bots = Math.round(number(d.count, 0, 8))
      lobby()
    }
    if (d.type === 'start' && r.members[0] === u) start(r)
    if (d.type === 'input' && r.match) {
      const old = r.inputs.get(u.id)
      r.inputs.set(u.id, sampleInput(d, old))
    }
  })
  ws.on('close', () => {
    clearTimeout(helloTimer)
    releaseIp()
    if (!u || u.ws !== ws) return
    radio.drop(u)
    u.ws = null
    const r = rooms.get(u.game)
    if (r) {
      r.inputs.delete(u.id)
      // Keep the seat for reconnect without freezing the other players.
      r.match?.loading?.delete(u.id)
    }
    const drop = () => {
      leave(u)
      users.delete(u.id)
      lobby()
    }
    if (r?.match || r?.cup || u.watching || u.queued) {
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
      if (!m) {
        if(r.cup&&now>=r.cup.next)start(r)
        continue
      }
      for (const i of r.inputs.values())
        if (now - i.at > 450)
          Object.assign(i, empty(), {
            yaw: i.yaw,
            pitch: i.pitch,
            tap: false,slide:false,flare:false,emote:false,useTap:false,reload:false,
            hookTap: false, jumpTap: false, dashTap: false,
            use: false,
            charge: false,
            cancelCharge: true,
          })
      const loading = m.loading.size > 0 && performance.now() < m.deadline
      if (loading) {
        if (performance.now() < m.nextPreview) continue
        m.nextPreview = performance.now()+250
      }
      if (!loading && step(m, r.inputs)) {
        // Send the decisive shot even when the final tick falls between snapshots.
        if(m.events.some(e=>e.type==='tag'))for(const u of [...r.members,...r.spectators]){
          const {tick,end,players,events,cores,bolts,shattered,traffic,team,flux,respawns,event}=m
          send(u,{type:'frame',tick,end,players,events,cores,bolts,shattered,traffic,team,flux,respawns,event})
        }
        const rows = standings(m)
        if (m.mode !== 'roam') {
          try { scores.save(m.breach?'breach':m.game, rows, Date.now(), m.mapId, m.mode, departedHumans(m, rows)) }
          catch (e) { console.error('Failed to save match scores', e.message) }
        }
        const result = { type: 'end', game: m.breach?'breach':m.game,room:r.game, mapId: m.mapId, mode: m.mode, rows }
        if(r.cup){
          result.cup=finishRound(r.cup,rows)
          if(result.cup.final){
            try { scores.saveCup(result.cup) }
            catch (e) { console.error('Failed to save cup results', e.message) }
            r.cup=null
          }else r.cup.next=now+12000
        }
        for (const u of r.members){radio.drop(u);send(u, result)}
        closeAudience(r, result)
        r.match = null
        r.recovered=false
        saveRound()
        admit(r)
        lobby()
      } else if (loading || m.tick % (m.game === 'apex' ? 3 : 2) === 0) {
        const { tick, end, players, events, cores, bolts } = m
        const msg = JSON.stringify(
          { type: 'frame', seq:m.seq=(m.seq||0)+1, event:m.event, loading, shattered: m.shattered, traffic: m.traffic, team: m.team, flux: m.flux, respawns: m.respawns, tick, end, players, events, cores, bolts },
          (_, v) => (typeof v === 'number' ? Math.round(v * 10000) / 10000 : v),
        )
        for (const u of [...r.members, ...r.spectators]){
          // A cold browser needs one snapshot to build actors. Coalesce the rest
          // until its first draw, including spectators joining mid-round.
          if(!u.firstFrame&&u.preparing>now)continue
          const ws=u.ws
          if(ws?.readyState!==1)continue
          if(ws.bufferedAmount>=24576){skips++;continue}
          ws.send(msg);packets++;u.firstFrame=false
        }
        m.events = []
      }
    }
  }
}, 5)
const saveRound=practice?()=>{}:checkpoint(dir,rooms,users,profile,leave,lobby)
if(!practice)for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{saveRound();scores.close();process.exit(0)})
server.listen(practice ? 0 : Number(process.env.PORT || 4802), practice || process.env.LOOPBACK_ONLY === '1' ? '127.0.0.1' : '0.0.0.0', () => {
  if (practice) {
    writeFileSync(process.argv[4], String(server.address().port))
    const parent = Number(process.argv[3])
    setInterval(() => {
      try { process.kill(parent, 0) } catch { process.exit(0) }
    }, 900).unref()
  }
  console.log('Neteam Arcade listening on ' + server.address().port)
})

import './style.css'
import './edition.css'
import { native, version, offline, server, switchMode, practiceSession } from './desktop.js'
let installer = false
import { mouseControls, bindMouseControls } from './mouse.js'
import {
  Download,
  Monitor,
  Gamepad2,
  Trophy,
  History,
  Settings,
  Volume2,
  VolumeX,
  ChevronDown,
  Users,
  UserPlus,
  Plus,
  Signal,
  ArrowRight,
  X,
  Check,
  Copy,
  ChevronLeft,
  Play,
  Crosshair,
  Flag,
  Orbit,
  Info,
  Crown,
  Minus,
  Timer,
  Eye,
} from 'lucide'
import { maps, gameModes, teamNames } from '../shared/maps.mjs'
import { mapPicker, courseFilter } from './levels.js'
import { colors, games, lapTime } from '../shared/world.mjs'
import { config, save, unlock, tone } from './audio.js'
import { warmMap } from './graphics.js'
import { play } from './play.js'
const $ = (s) => document.querySelector(s)
const main = $('main'),
  modal = $('dialog')
const icon = (shapes, size = 19) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes
    .map(
      ([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs)
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ')}/>`,
    )
    .join('')}</svg>`
const symbols = { pulse: Crosshair, apex: Flag, orbit: Orbit },
  pages = { Lobby: Gamepad2, Leaderboard: Trophy, 'Match history': History }
const key = (localStorage.arcadeKey ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
  b.toString(16).padStart(2, '0'),
).join(''))
let name = localStorage.arcadeName || 'Player ' + key.slice(0, 3).toUpperCase(),
  color = Number(localStorage.arcadeAvatar || 0)
let id,
  ws,
  online = [],
  rooms = [],
  page = 'Lobby',
  joined,
  queued,
  controller,
  connected = false,
  replaced = false,
  ping,
  url,
  results,
  filter = '',
  mapFilter = '',
  modeFilter = '',
  week = false,
  practice = !!offline,
  scores = { board: [], history: [] }
let toastTimer
function toast(message) {
  $('#toast').textContent = message
  $('#toast').classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 3200)
}
const roles = [
  'Help desk',
  'Developer',
  'Field tech',
  'Project lead',
  'Support',
  'IT director',
  'Analyst',
  'Sysadmin',
  'Operations',
]
const portrait = (n = 0) =>
  `<span class="portrait" title="${roles[n]}" style="--hue:${colors[n]};background-position:${(n % 3) * 50}% ${Math.floor(n / 3) * 50}%"></span>`
const profile = (p) =>
  `<div class="who">${portrait(p.avatar)}<strong>${p.name}</strong>${p.id === id ? '<small>You</small>' : p.bot ? '<small>BOT</small>' : ''}</div>`
const action = (label, i, op, cls = 'btn') =>
  `<button class="${cls}" data-act="${op}" title="${label}" aria-label="${label}">${icon(i)}${cls.includes('square') ? '' : label}</button>`
const label = (k) => `<span class="genre">${icon(symbols[k], 17)}${games[k].genre}</span>`
const theme = (k) => `--accent:${games[k].color};--art:url(/${k === 'pulse' ? 'vanguard' : k}.webp)`
const invite = () =>
  offline ? '<small>Offline</small>' : action('Invite players', UserPlus, 'invite', 'btn invite')
const title = (t) => `<h1>${t}<span class="slashes"><i></i><i></i><i></i></span></h1>`
const controls = (k, mode) =>
  `<div class="controls">${games[k].controls
    .concat(mode === 'relay' ? [['E', 'Upload']] : [])
    .map(([a, b]) => `<span><kbd>${a}</kbd>${b}</span>`)
    .join('')}</div>`
function status() {
  const html = `<b class="dot ${connected ? '' : 'off'}"></b>${offline ? 'Offline practice' : connected ? 'LAN online' : replaced ? 'Inactive tab' : 'Connecting…'}${!offline && connected && ping != null ? `<span class="latency">${icon(Signal, 16)}${ping} ms</span>` : ''}`
  document.querySelectorAll('.server').forEach((el) => (el.innerHTML = html))
}
function header() {
  $('nav').innerHTML = Object.entries(pages)
    .map(([t, i]) => `<button data-page="${t}" class="${page === t ? 'active' : ''}">${icon(i)}${t}</button>`)
    .join('')
  $('.options').innerHTML =
    `${action(config.sound ? 'Mute sound' : 'Enable sound', config.sound ? Volume2 : VolumeX, 'sound', 'square')}${action('Settings', Settings, 'settings', 'square')}<button data-act="profile" class="me" title="Edit profile">${portrait(color)}<strong>${name}</strong>${icon(ChevronDown, 15)}</button>`
}
function lobby() {
  return `<div class="head">${title(offline ? 'Practice studio' : 'Game lobby')}<div class="edition">${version ? action(offline ? 'Back to LAN' : 'Offline practice', Monitor, 'switch') : installer ? `<a class="install btn" href="/NeteamArcadeSetup.exe" download>${icon(Download, 17)}Install for Windows</a>` : ''}<span class="server"></span></div></div>
  <section class="games">${Object.entries(games)
    .map(([k, g]) => {
      const r = rooms.find((r) => r.game === k),
        n = r?.members.length || 0
      const detail =
        k === 'pulse' ? '5 arenas · 4 modes' : k === 'apex' ? '3 circuits · 3 laps' : '3 sectors · 2 modes'
      const busy = n === 9
      const live = r?.playing
      return `<article style="${theme(k)}" class="poster ${live ? 'is-live' : ''}">
      <div class="art"></div>
      <div class="poster-top"><span class="capacity">${live ? `<b class="on-air">Live</b>${icon(Eye, 16)} ${r.audience} watching` : icon(Users, 16) + (n ? `${n} / 9` : '1–9 players')}</span>
      <button class="square" aria-label="How to play ${g.name}" data-act="info" data-game="${k}">${icon(Info, 18)}</button></div>
      <div class="caption">${live ? `<span class="genre">${icon(symbols[k], 17)}${maps[k][r.mapId].name}${k !== 'apex' ? ' · ' + gameModes[k][r.mode].name : ''}</span>` : label(k)}<h2>${g.name}</h2><div class="game-detail">${live ? `${n} / 9 players${r.waiting.length ? ' · ' + r.waiting.length + ' waiting' : ''}` : n ? `Waiting room · ${maps[k][r.mapId].name}` : detail}</div>
      ${live ? `${busy ? '' : `<button class="launch enter-live" data-act="join" data-game="${k}" aria-label="Join ${g.name} live">Join live ${icon(ArrowRight)}</button>`}<div class="live-actions"><button class="launch" data-act="watch" data-game="${k}" aria-label="Watch ${g.name} live">${icon(Eye, 19)}Watch live</button><button class="btn" data-act="queue" data-game="${k}" aria-label="Join next ${g.name} match">${icon(Timer, 17)}Join next</button></div>` : `<button class="launch" data-act="${busy ? 'queue' : 'join'}" data-game="${k}" aria-label="${busy ? 'Wait for' : n ? 'Join' : 'Play'} ${g.name}" ${!connected ? 'disabled' : ''}>${busy ? 'Join waitlist' : n ? 'Join room' : 'Play now'}${icon(busy ? Timer : ArrowRight, 21)}</button>`}</div>
    </article>`
    })
    .join('')}</section>
  ${
    offline
      ? '<p class="hint">Local practice · Results stay on this computer. Return to LAN for multiplayer and team rankings.</p>'
      : `<section class="people"><div class="row"><h3>${icon(Users, 22)}Online players <small>${online.length}</small></h3>${invite()}</div>
    <div class="players">${online.map((p) => `<div class="person">${portrait(p.avatar)}<div><div class="who"><strong>${p.name}</strong>${p.id === id ? '<small>You</small>' : ''}</div><span><b class="dot"></b>${p.watching ? 'Watching ' + games[p.watching].name : p.queued ? 'Waiting for ' + games[p.queued].name : p.game ? games[p.game].name : 'In lobby'}</span></div></div>`).join('')}</div>
  </section>`
  }`
}
function waitingRoom() {
  const { game, waiting, members, playing, mapId } = queued
  const position = waiting.findIndex((p) => p.id === id) + 1
  const within = members.length + position <= 9
  return `<section class="panel results queue" style="${theme(game)}">
    ${label(game)}${title('Waiting room')}
    <h3>${games[game].name} · ${maps[game][mapId].name}</h3>
    <p>${members.length} / 9 players · ${playing ? 'Match live' : 'Room full'} · #${position} in line</p>
    <p class="hint">${within ? 'Your seat is reserved for the next match.' : 'You’ll move up as seats open.'} ${playing ? 'Watch while you wait. Your place stays saved.' : ''}</p>
    <div class="roster">${waiting.map((p, i) => `<div class="row"><small>#${i + 1}</small>${profile(p)}</div>`).join('')}</div>
    ${playing && members.length < 9 ? `<button class="launch enter-live" data-act="join" data-game="${game}">Join live ${icon(ArrowRight)}</button>` : ''}
    ${playing ? `<button class="launch" data-act="watch" data-game="${game}">${icon(Eye)}Watch live</button>` : ''}
    <div class="row endnav">${action('Leave queue', ChevronLeft, 'leave')}${invite()}</div>
  </section>`
}
function room() {
  const k = joined.game,
    g = games[k],
    host = joined.members[0]?.id === id
  warmMap(k, maps[k][joined.mapId])
  return `<button class="back" data-act="leave">${icon(ChevronLeft, 17)} Back to lobby</button>
  <section class="waiting" style="${theme(k)}">
  <article class="poster brief" style="--art:url(/map-${joined.mapId}.webp)">
    <div class="art"></div>
    <div class="location"><span>${icon(symbols[k], 18)}${g.name}</span><span>${k === 'apex' ? '3 laps' : gameModes[k][joined.mode].name}</span></div>
    <div class="caption"><span class="genre">${icon(Flag, 16)}${k === 'apex' ? 'Circuit' : k === 'orbit' ? 'Sector' : 'Arena'} 0${Object.keys(maps[k]).indexOf(joined.mapId) + 1}</span><h2>${maps[k][joined.mapId].name}</h2><p>${offline ? 'Choose your map, mode and computer rivals. Practice scores stay on this PC.' : host ? 'Start when your team is ready. Late arrivals can take a bot’s place or watch live.' : 'You’re in. The host will start the match when everyone has joined.'}${joined.waiting.length ? ' · ' + joined.waiting.length + ' waiting for a seat' : ''}</p></div></article>
  <div class="panel">
    <div class="row"><h3>Waiting room <small>${joined.members.length}/9</small></h3>${invite()}</div>
    ${mapPicker(joined, host)}
    <div class="roster ${joined.members.length > 3 ? 'compact' : ''}">${joined.members.map((p, i) => `<div class="row">${profile(p)}${i === 0 ? `<span class="host">${icon(Crown, 15)} Host</span>` : ''}</div>`).join('')}</div>
    <div class="row botrow"><strong>Computer rivals</strong><select aria-label="Bot difficulty" id="difficulty" ${host ? '' : 'disabled'}>${[
      ['casual', 'Casual'],
      ['mixed', 'Mixed skill'],
      ['sharp', 'Competitive'],
    ]
      .map(
        ([value, text]) =>
          `<option value="${value}" ${joined.difficulty === value ? 'selected' : ''}>${text}</option>`,
      )
      .join('')}</select><div class="counter">
    <button class="square" data-act="minus" aria-label="Remove bot" ${!host || !joined.bots ? 'disabled' : ''}>${icon(Minus)}</button>${joined.bots}<button class="square" data-act="plus" aria-label="Add bot" ${!host || joined.members.length + joined.bots >= 9 ? 'disabled' : ''}>${icon(Plus)}</button></div></div>
    <h4>Controls</h4>${controls(k, joined.mode)}
    <p class="hint">${offline ? 'Offline · No network required' : joined.members.length === 1 ? 'Solo results go to Practice. A second player makes it a LAN match.' : 'LAN match · Results count toward the leaderboard.'}</p>
    <button class="launch" data-act="start" ${host ? '' : 'disabled'}>${host ? 'Start match' : 'Waiting for host'}${icon(Play, 18)}</button>
  </div></section>`
}
const format = (n, s) => `${n} ${s}${n !== 1 ? 's' : ''}`
function resultRows(rows, k, mode) {
  return `<div class="scorelist">${rows.map((p) => `<div class="row"><div class="place">${p.win ? icon(Trophy, 16) : '#' + p.place}</div>${profile(p)}<span>${p.team != null ? teamNames[p.team] + ' · ' : ''}${k === 'apex' ? (p.finish ? lapTime(p.finish) : format(p.score, 'lap')) : format(p.score, k === 'pulse' && (mode === 'solo' || mode === 'teams') ? 'tag' : 'pt')}</span><b>${p.bot ? '' : `+${p.xp} XP`}</b></div>`).join('')}</div>`
}
function resultPage() {
  const { rows, game } = results
  return `<section class="panel results" style="${theme(game)}">${label(game)}${title('Match results')}<p>${games[game].name} · ${maps[game][results.mapId].name} · ${game !== 'apex' ? gameModes[game][results.mode].name + ' · ' : ''}${rows.filter((p) => !p.bot).length > 1 ? 'LAN match' : 'Practice'}</p>${rows[0]?.team != null ? `<h3>${rows[0].win ? teamNames[rows[0].team] + ' wins' : 'Draw'} · ${rows[0].teamPoints} – ${rows.at(-1).teamPoints}</h3>` : ''}${resultRows(rows, game, results.mode)}
    <div class="row endnav">${action('Lobby', ChevronLeft, 'leave')}${results.spectating ? '' : action('Play again', Play, 'again', 'btn primary')}</div></section>`
}
function stats() {
  const list = page === 'Leaderboard',
    rows = list ? scores.board : scores.history
  const segment = (a, b, active, act) =>
    `<div class="switch"><button class="${!active ? 'selected' : ''}" data-act="${act}0">${a}</button><button class="${active ? 'selected' : ''}" data-act="${act}1">${b}</button></div>`
  return `<div class="head">${title(page)}</div>
    <div class="filters"><select aria-label="Game" id="gamefilter"><option value="">All games</option>${Object.entries(
      games,
    )
      .map(([k, g]) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${g.name}</option>`)
      .join('')}</select>${courseFilter(filter, mapFilter)}${
      filter && filter !== 'apex'
        ? `<select id="modefilter" aria-label="Mode"><option value="">All modes</option>${Object.entries(
            gameModes[filter],
          )
            .map(
              ([key, m]) =>
                `<option value="${key}" ${modeFilter === key ? 'selected' : ''}>${m.name}</option>`,
            )
            .join('')}</select>`
        : ''
    }${offline ? 'Local practice · Last 250 matches' : segment('LAN matches', 'Practice', practice, 'practice')}${segment('All time', 'Last 7 days', week, 'week')}</div>
    ${rows.length ? (list ? board(rows) : historyList(rows)) : `<div class="panel blank">${icon(pages[page], 44)}<h3>No ${practice ? 'practice' : 'LAN'} matches yet</h3><p>${practice ? 'Finish a solo round to see your results here.' : 'Finish a round with two or more players to earn a place here.'}</p><button class="btn primary" data-page="Lobby">Go to lobby ${icon(ArrowRight)}</button></div>`}
    <p class="hint">${list ? 'Earn 10 XP per match, 25 per win and 2 per point or 10 per lap. Bots never enter the leaderboard.' : 'Showing the latest 40 matches. Select a match to see the full results.'}</p>`
}
function board(rows) {
  return `<div class="panel board"><table><thead><tr><th>Rank</th><th>Player</th><th>Played</th><th>Wins</th>${filter === 'apex' ? (mapFilter ? '<th>Best lap</th>' : '<th>Laps</th>') : filter ? '<th>Points</th><th>Streak</th><th>Accuracy</th>' : ''}<th>XP</th></tr></thead>
    <tbody>${rows.map((p, n) => `<tr><td>${n ? n + 1 : icon(Trophy, 20)}</td><td>${profile(p)}</td><td>${p.played}</td><td>${p.wins}</td>${filter === 'apex' ? `<td>${mapFilter ? lapTime(p.best) : p.score}</td>` : filter ? `<td>${p.score}</td><td>${p.streak}</td><td>${p.shots ? Math.round((p.hits * 100) / p.shots) + '%' : '—'}</td>` : ''}<td>${p.xp}</td></tr>`).join('')}</tbody></table></div>`
}
function historyList(rows) {
  return rows
    .map(
      ({ ended, game: k, mapId, mode, results: r }) =>
        `<details class="panel" style="${theme(k)}"><summary><span class="thumb" style="--art:url(/map-${mapId}.webp?v=2)"></span><strong>${games[k].name} · ${maps[k][mapId].name}${k !== 'apex' ? ' · ' + gameModes[k][mode].name : ''}</strong><span>${new Date(ended).toLocaleString()}</span><b>${r[0]?.win ? 'Winner · ' + (r[0].team == null ? r[0].name : teamNames[r[0].team]) : 'Round complete'}</b>${icon(ChevronDown)}</summary>${resultRows(r, k, mode)}</details>`,
    )
    .join('')
}
function render() {
  if (controller) return
  header()
  main.innerHTML =
    page !== 'Lobby' ? stats() : results ? resultPage() : joined ? room() : queued ? waitingRoom() : lobby()
  status()
}
function show(title, body) {
  modal.innerHTML = `<div class="row"><h3>${title}</h3>${action('Close', X, 'close', 'square')}</div>${body}`
  modal.showModal()
}
function requestScores() {
  send({ type: 'scores', game: filter, mapId: mapFilter, mode: modeFilter, week, practice })
}
function send(d) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(d))
}
function connect() {
  ws = offline ? practiceSession() : new WebSocket(server.replace(/^http/, 'ws') + '/ws')
  ws.onopen = () => send({ type: 'hello', name, avatar: color, auto: localStorage.arcadeAvatar == null, key })
  ws.onmessage = (e) => {
    const d = JSON.parse(e.data)
    switch (d.type) {
      case 'pairCode':
        show(
          'Link to Windows',
          `<p>In the Windows app, open Settings and select Link browser profile. Enter this private code within two minutes and keep this tab open.</p><h1>${d.code.match(/.{4}/g).join(' ')}</h1><p>Only enter this code on your own PC. Your session moves to Windows after linking.</p>`,
        )
        break
      case 'linked':
        localStorage.arcadeKey = d.key
        localStorage.arcadeName = d.name
        localStorage.arcadeAvatar = d.avatar
        location.reload()
        break
      case 'welcome':
        connected = true
        installer = !!d.desktop
        id = d.id
        if (d.avatar != null) color = Number((localStorage.arcadeAvatar = d.avatar))
        url = d.url || server
        send({ type: 'ping', now: performance.now() })
        if (page !== 'Lobby') requestScores()
        break
      case 'pong':
        ping = Math.round(performance.now() - d.now)
        controller?.latency(ping)
        status()
        break
      case 'lobby':
        online = d.online
        rooms = d.rooms
        queued = rooms.find((r) => r.waiting?.some((p) => p.id === id))
        controller?.audience(rooms, queued)
        joined = rooms.find((r) => r.members.some((p) => p.id === id))
        if (page === 'Lobby') render()
        else requestScores()
        break
      case 'scores':
        scores = d
        if (page !== 'Lobby') render()
        break
      case 'replaced':
        replaced = true
        toast('Arcade opened in another tab. Reload to play here.')
        break
      case 'error':
        toast(d.message)
        break
      case 'start':
        if (controller) stop()
        queued = null
        results = null
        modal.close()
        try {
          controller = play({ ...d, initialPing: ping }, id, send, () => {
            stop()
            send({ type: d.spectating ? 'unwatch' : 'leave' })
            render()
          })
        } catch (err) {
          console.error(err)
          stop()
          send({ type: d.spectating ? 'unwatch' : 'leave' })
          toast('Graphics unavailable. Enable WebGL 2 and hardware acceleration.')
        }
        break
      case 'frame':
        controller?.frame(d)
        break
      case 'watchStopped':
        stop()
        render()
        toast('All players left the match.')
        break
      case 'end':
        stop()
        results = d.spectating && queued ? null : d
        render()
        tone(430, 990, 0.45)
        break
    }
  }
  ws.onclose = () => {
    connected = false
    stop()
    if (!version) modal.close()
    rooms = []
    online = []
    joined = queued = null
    render()
    if (!replaced) setTimeout(connect, 1300)
  }
}
function stop() {
  controller?.destroy()
  controller = null
  $('#stage').hidden = true
  document.body.classList.remove('playing')
}
setInterval(() => send({ type: 'ping', now: performance.now() }), 3000)
function go(t) {
  window.scrollTo(0, 0)
  if (joined || queued) send({ type: 'leave' })
  joined = queued = results = null
  page = t
  if (t !== 'Lobby') requestScores()
  render()
}
function join(game, type = 'join') {
  window.scrollTo(0, 0)
  modal.close()
  send({ type, game })
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button')
  if (!b || controller) return
  unlock()
  tone(500, 700, 0.07, 'sine', 0.045)
  const { act, page: to, game } = b.dataset
  if (to) return go(to)
  if (act === 'switch') return switchMode()
  if (act === 'pairCode') return send({ type: 'pairCode' })
  if (act === 'pair') {
    show(
      'Link browser profile',
      `<p>Open Settings in your browser lobby and select Link to Windows. This switches to that player's leaderboard entry. Existing results stay separate.</p><form><label>One-time code<input id="pair" autocomplete="off" required maxlength="14" /></label><button class="launch">Link and reconnect</button></form>`,
    )
    $('#pair').focus()
    $('form').onsubmit = (e) => {
      e.preventDefault()
      send({ type: 'pair', code: $('#pair').value.toUpperCase().replace(/\s/g, '') })
    }
    return
  }
  if (act === 'updates') return native('updates')
  if (act === 'fullscreen') return native('fullscreen')
  if (act === 'close') modal.close()
  if (act === 'join' || act === 'watch' || act === 'queue') join(game, act)
  if (act === 'leave') go('Lobby')
  if (act === 'again') {
    results = null
    render()
  }
  if (act === 'minus' || act === 'plus')
    send({ type: 'bots', count: joined.bots + (act === 'plus' ? 1 : -1) })
  if (act === 'mode') send({ type: 'mode', mode: b.dataset.mode })
  if (act === 'map') send({ type: 'map', mapId: b.dataset.map })
  if (act === 'start') send({ type: 'start' })
  if (act === 'sound') {
    config.sound = !config.sound
    save()
    header()
  }
  if (act === 'info') {
    const g = games[game]
    const live = rooms.find((r) => r.game === game)?.playing
    show(
      g.name,
      `<div style="${theme(game)}"><p>${g.description}</p>${controls(game)}<button class="launch" data-game="${game}" data-act="${live ? 'watch' : 'join'}">${live ? 'Watch live' : 'Enter room'} ${icon(live ? Eye : ArrowRight)}</button></div>`,
    )
  }
  if (act === 'profile') {
    show(
      'Player profile',
      `<form><label>Display name<input type="text" maxlength="16" id="nickname" autocomplete="off" required value="${name}"></label><h4>Choose your character</h4><div class="palette">${colors.map((c, i) => `<label><input type="radio" name="color" value="${i}" ${color === i ? 'checked' : ''}>${portrait(i)}<span>${roles[i]}</span></label>`).join('')}</div><button class="launch">Save profile ${icon(Check)}</button></form>`,
    )
    $('#nickname').select()
    $('form').onsubmit = (e) => {
      e.preventDefault()
      const n = $('#nickname')
        .value.trim()
        .replace(/[^\p{L}\p{N} ._\-]/gu, '')
      if (!n) {
        $('#nickname').setCustomValidity('Enter a player name.')
        $('#nickname').reportValidity()
        $('#nickname').oninput = () => $('#nickname').setCustomValidity('')
        return
      }
      name = localStorage.arcadeName = n
      color = Number((localStorage.arcadeAvatar = $('input:checked').value))
      send({ type: 'profile', name, avatar: color })
      modal.close()
      render()
    }
  }
  if (act === 'invite') {
    const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(url)
    show(
      'Invite players',
      `<p>Share this link with teammates on your LAN. Open the same game to join a room.</p><input readonly id="link" aria-label="Lobby link"><button class="launch" data-act="copy">${icon(Copy, 17)} Copy link</button>${local ? '<p>Replace localhost with the server’s LAN address before sharing.</p>' : ''}`,
    )
    $('#link').value = url
    $('#link').select()
  }
  if (act === 'copy') {
    $('#link').select()
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      if (!document.execCommand('copy')) {
        b.textContent = 'Press Ctrl+C to copy'
        return
      }
    }
    b.textContent = 'Link copied'
  }
  if (act === 'settings') {
    show(
      'Settings',
      `${version ? `<div class="desktop-settings"><strong>Neteam Arcade · v${version}</strong>${action('Check for updates', Download, 'updates')}${action('Fullscreen', Monitor, 'fullscreen')}</div>` : ''}<label>Graphics quality<select id="quality">${['High', 'Balanced', 'Performance'].map((q) => `<option ${q === config.quality ? 'selected' : ''}>${q}</option>`).join('')}</select></label>${mouseControls()}<p>Press F for fullscreen, M for sound and Tab for scores during a match. Use a keyboard and mouse to play.</p>${!offline && connected && !joined && !queued && (version || installer) ? (version ? action('Link browser profile', Users, 'pair') : action('Link to Windows', Monitor, 'pairCode')) : ''} ${action('Done', Check, 'close', 'btn primary')}`,
    )
    $('#quality').onchange = (e) => {
      config.quality = e.target.value
      save()
    }
    bindMouseControls(modal)
  }
  if (act?.startsWith('practice')) {
    practice = act.endsWith('1')
    requestScores()
  }
  if (act?.startsWith('week')) {
    week = act.endsWith('1')
    requestScores()
  }
})
document.addEventListener('change', (e) => {
  if (e.target.id === 'difficulty') send({ type: 'difficulty', difficulty: e.target.value })
  if (e.target.id === 'gamefilter') {
    modeFilter = ''
    mapFilter = ''
    filter = e.target.value
    requestScores()
  } else if (e.target.id === 'modefilter') {
    modeFilter = e.target.value
    requestScores()
  } else if (e.target.id === 'mapfilter') {
    mapFilter = e.target.value
    requestScores()
  }
})
modal.onclick = (e) => {
  if (e.target === modal && e.target.getBoundingClientRect().top > e.clientY) modal.close()
}
render()
connect()
if (!offline) native('startup')

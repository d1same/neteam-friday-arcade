import { instruments } from './instruments.js'
import { flags } from './flags.js'
import { steer } from './steering.js'
import { watchBar, spectatorCamera } from './spectate.js'
import { teamHud } from './objectives.js'
import { teamColors, teamNames } from '../shared/maps.mjs'
import { items } from './pickups.js'
import { drawRadar } from './radar.js'
import { maps, nextGate, flightField, nextObstacle } from '../shared/maps.mjs'
import { interpolate, predictPlayer } from '../shared/view.mjs'
import { trace } from '../shared/trace.mjs'
import { world, T } from './graphics.js'
import { arena } from './arena.js'
import { race } from './race.js'
import { space } from './space.js'
import {
  direction,
  chargeTicks,
  compare,
  colors,
  games,
  lapTime,
  clamp,
  empty,
  motion,
  dt,
  cornerSpeed,
} from '../shared/world.mjs'
import { discharge, config, save, motor, tone, unlock } from './audio.js'
import './play.css'
import { mouseControls, bindMouseControls } from './mouse.js'

const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
function courseLayer({ road, gates, slicks, length, hazards }) {
  const cached = document.createElement('canvas')
  cached.width = cached.height = 400
  const c = cached.getContext('2d')
  const miniTrack = Array.from({ length: 240 }, (_, i) => road((i * length) / 240))
  c.clearRect(0, 0, 400, 400)
  c.save()
  c.translate(200, 200)
  c.scale(0.61, -0.61)
  c.beginPath()
  for (const v of miniTrack) c.lineTo(-v.x, v.z)
  c.closePath()
  c.lineJoin = 'round'
  c.lineWidth = 15
  c.strokeStyle = '#000b'
  c.stroke()
  c.lineWidth = 7
  c.strokeStyle = '#ffffffc9'
  c.stroke()
  for (const [marks, color] of [
    [gates, '#6dffa8'],
    [slicks, '#00c8ff'],
    [hazards, '#ff6044'],
  ]) {
    c.fillStyle = color
    for (const [fraction] of marks) {
      const { x, z } = road(fraction * length)
      c.fillRect(-x - 6, z - 6, 12, 12)
    }
  }
  c.restore()
  return cached
}
function minimap(c, players, id, layer, { road }) {
  c.clearRect(0, 0, 400, 400)
  c.drawImage(layer, 0, 0)
  c.save()
  c.translate(200, 200)
  c.scale(0.61, -0.61)
  for (const q of players) {
    const a = road(q.s),
      own = q.id === id
    c.beginPath()
    c.arc(-a.x, a.z, own ? 14 : 9, 0, Math.PI * 2)
    c.fillStyle = own ? '#ff740c' : q.color
    c.fill()
    c.strokeStyle = own ? 'white' : '#111'
    c.lineWidth = 3
    c.stroke()
  }
  c.restore()
}
export function play({ game, yaw, mapId, seats, initialPing, mode, spectating = false }, id, send, exit) {
  const g = games[game],
    fps = game === 'pulse',
    driving = game === 'apex',
    spaceGame = game === 'orbit'
  const level = spaceGame ? flightField(mapId, seats) : { ...maps[game][mapId], mode },
    { road } = level
  const miniTrack = driving ? courseLayer(level) : null
  const root = document.querySelector('#stage')
  document.body.classList.add('playing')
  root.hidden = false
  root.style.setProperty('--accent', g.color)
  root.className = game + (spectating ? ' watching' : '')
  root.innerHTML = `<canvas class="scene"></canvas><div class="vignette"></div>
  ${mode && mode !== 'solo' ? '<div class="mission"></div><div class="site-prompt"></div><div class="markers"></div>' : ''}
  <div class="clock"></div><div class="standing"></div><div class="feed"></div>
  <div class="readout"></div><div class="names"></div>
  <div class="message"></div><div class="popup"></div><div class="bindings">${g.controls.map(([k, v]) => `<span><kbd>${k}</kbd> ${v}</span>`).join('')}<span><kbd>Tab</kbd> Scores</span></div>
  ${fps ? '<div class="aim"></div><div class="lock">Click to capture mouse · Esc to release</div>' : ''}
  ${driving ? '<div class="course-alert"></div><canvas class="map" width="400" height="400"></canvas>' : ''}
  ${spaceGame ? '<canvas class="radar" aria-label="Full flight map" width="384" height="240"></canvas>' : ''}
  ${spectating ? watchBar : ''}
  <div class="performance"></div><div class="gamebuttons"><span class="audience" hidden></span>${spectating ? '<button class="join-live">Join live</button><button class="join-next">Join next</button><button class="stop-watch">Stop watching</button>' : ''}<button class="fullscreen" title="Fullscreen (F)" aria-label="Fullscreen">⛶</button><button class="menuBtn">Menu</button></div>
  <div class="overlay" hidden><div class="panel"><h3>${g.name}</h3><p>The match continues while this menu is open.</p>${fps && !spectating ? mouseControls() : ''}<button class="launch resume">Resume</button><button class="btn sound">Toggle sound</button><button class="btn exit">${spectating ? 'Stop watching' : 'Leave match'}</button></div></div>`
  const $ = (s) => root.querySelector(s),
    canvas = $('.scene')
  if (fps && !spectating) bindMouseControls(root)
  const watch = spectating ? spectatorCamera(root, mode) : null
  if (watch) {
    $('.stop-watch').onclick = exit
    $('.join-live').onclick = () => send({ type: 'join', game })
    $('.join-next').onclick = () => send({ type: 'queue', game })
  }
  const pointer = document.createElement('div')
  if (spaceGame && !watch) {
    pointer.className = 'heading-arrow'
    pointer.hidden = true
    root.append(pointer)
  }
  const env = world(canvas, game, level)
  const draw = { pulse: arena, apex: race, orbit: space }[game](env, id, level)
  const updateFlags = mode === 'ctf' ? flags(env.scene, game) : null
  const dashboard = instruments($('.readout'), game, mode, watch)
  const keys = new Set(),
    i = empty(),
    abort = new AbortController()
  const on = (target, event, fn) => target.addEventListener(event, fn, { signal: abort.signal })
  let snap,
    prev,
    received,
    events = [],
    pitch = 0,
    mouseX = innerWidth / 2,
    mouseY = innerHeight / 2,
    pilot,
    pause = false
  let last = performance.now(),
    raf,
    notice = 0,
    feed = [],
    lastCount,
    view,
    shownYaw,
    shownPitch,
    ping = initialPing,
    samples = 0,
    sampleStart = last,
    refresh = 0,
    markerUntil = 0,
    optic = 0,
    localFlash = -Infinity,
    hooked = false,
    fire = false,
    charging = false,
    lastCharge = 0,
    damage = 0,
    lastDrive = 0,
    lastClean = 0,
    lastMiss = 0,
    lastIce = 0,
    lastDash = 0
  const lock = () => document.pointerLockElement === canvas
  function capture() {
    if (!spectating && fps && !lock()) canvas.requestPointerLock?.()?.catch(() => {})
  }
  function clear() {
    keys.clear()
    if (watch) return
    i.use = false
    fire = charging = false
    Object.assign(i, empty(), { yaw, pitch, charge: false })
    lastSend = -Infinity
    send({ type: 'input', ...i, view, cancelCharge: true })
  }
  function menu(value) {
    pause = value
    $('.overlay').hidden = !value
    clear()
    if (value && lock()) document.exitPointerLock()
    if (!value) capture()
  }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else root.requestFullscreen?.()?.catch(() => {})
  }
  function mute() {
    config.sound = !config.sound
    save()
    $('.sound').textContent = config.sound ? 'Mute sound' : 'Enable sound'
  }
  $('.sound').textContent = config.sound ? 'Mute sound' : 'Enable sound'
  $('.menuBtn').onclick = () => menu(true)
  $('.resume').onclick = () => menu(false)
  $('.sound').onclick = mute
  $('.exit').onclick = exit
  $('.fullscreen').onclick = fullscreen
  on(window, 'resize', env.resize)
  on(window, 'blur', clear)
  on(window, 'keydown', (e) => {
    if (e.code === 'Escape' && !e.repeat) {
      menu(!pause)
      return
    }
    if (pause) return
    if (watch && e.target.tagName === 'SELECT') return
    watch?.key(e)
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
      e.preventDefault()
    if (!e.repeat && e.code === 'KeyF') fullscreen()
    if (!e.repeat && e.code === 'KeyM') mute()
    keys.add(e.code)
    if (!e.repeat && !watch) input()
  })
  on(window, 'keyup', (e) => {
    if (keys.delete(e.code) && !watch) input()
  })
  if (!watch && !driving) on(canvas, 'contextmenu', (e) => e.preventDefault())
  on(canvas, 'pointerdown', (e) => {
    if (pause || watch) return
    unlock()
    mouseX = e.clientX
    mouseY = e.clientY
    if (spaceGame && e.button === 2) {
      e.preventDefault()
      charging = true
      input()
      return
    }
    if (fps && e.button === 2) {
      e.preventDefault()
      capture()
      i.hook = true
      input()
      return
    }
    if (fps && !lock() && document.pointerLockElement !== undefined) {
      capture()
      return
    }
    if (!e.button) {
      fire = true
      input()
    }
  })
  on(window, 'pointerup', (e) => {
    if (e.button === 2) {
      i.hook = false
      charging = false
    }
    if (e.button === 0) fire = false
    input()
  })
  on(document, 'pointerlockchange', () => {
    if (!lock()) {
      fire = false
      i.hook = false
    }
    if (fps) $('.lock').hidden = lock()
  })
  on(window, 'mousemove', (e) => {
    if (pause || watch) return
    mouseX = e.clientX
    mouseY = e.clientY
    if (fps && (lock() || !canvas.requestPointerLock)) {
      yaw -= e.movementX * 0.0022 * config.sensitivity * (1 - 0.46 * optic)
      pitch = clamp(
        pitch + (config.invertY ? 1 : -1) * e.movementY * 0.0022 * config.sensitivity * (1 - 0.46 * optic),
        -1.51,
        1.51,
      )
    }
  })
  let lastSend = -Infinity
  const lastInput = empty()
  function input() {
    if (watch || pause || !snap) return
    const down = (a, b) => Number(keys.has(a) || keys.has(b))
    i.x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    i.z = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')
    i.use = keys.has('KeyE')
    i.jump = !spaceGame && keys.has('Space')
    i.charge = spaceGame && (charging || keys.has('Space'))
    i.dash = !!down('ShiftLeft', 'ShiftRight')
    i.fire = !i.charge && (fire || (!driving && keys.has('Enter')))
    i.pitch = pitch
    if (spaceGame) {
      const m = pilot || snap.players.find((p) => p.id === id),
        cam = env.camera
      const x = ((mouseX / innerWidth) * 2 - 1) * cam.right + cam.position.x,
        z = ((mouseY / innerHeight) * 2 - 1) * cam.top + cam.position.z
      if (!m) return
      yaw = steer(i, m, x, z, yaw)
    }
    i.yaw = yaw
    if (fps && (i.fire || i.hook) && view) {
      lastSend = -Infinity
      send({ type: 'input', ...i, yaw: shownYaw, pitch: shownPitch, view })
      if (i.fire && !pilot?.dead && !pilot?.cool && snap.tick > 0 && performance.now() - localFlash > 570)
        localFlash = performance.now()
    } else {
      // TCP delivers changes in order. Refresh a held control well within
      // the 450 ms timeout. Never suppress a click's camera sample.
      const now = performance.now()
      if (
        now - lastSend < 100 &&
        i.x === lastInput.x &&
        i.z === lastInput.z &&
        i.yaw === lastInput.yaw &&
        i.pitch === lastInput.pitch &&
        i.jump === lastInput.jump &&
        i.dash === lastInput.dash &&
        i.fire === lastInput.fire &&
        i.use === lastInput.use &&
        i.hook === lastInput.hook &&
        i.charge === lastInput.charge
      )
        return
      lastSend = now
      Object.assign(lastInput, i)
      send({ type: 'input', ...i })
    }
  }
  const timer = watch ? null : setInterval(input, 1000 / 60)
  function flash(msg, now) {
    $('.popup').textContent = msg
    notice = now + 1.35
  }
  function effects(state, p, now, ev) {
    const nameOf = (id) => state.players.find((q) => q.id === id)?.name || 'Player'
    for (const e of ev) {
      const mine = e.id === p.id
      if (e.type === 'spawn' && mine) {
        yaw = e.yaw
        pitch = 0
      }
      if (e.type === 'flag') {
        const flag = teamNames[e.team] + ' flag'
        const verb = { capture: 'captured', take: 'took', drop: 'dropped', return: 'returned' }[e.action]
        feed.push({
          text: e.id ? nameOf(e.id) + ' ' + verb + ' the ' + flag : flag + ' returned',
          until: now + 4,
        })
        if (e.action === 'capture') {
          flash(teamNames[1 - e.team] + ' scores!', now)
          tone(430, 1430, 0.47, 'triangle', 0.18)
        } else if (e.action === 'take') {
          const warning = e.team === p.team
          if (mine || warning) flash(warning ? 'Your flag was taken' : 'Bring the flag home', now)
          tone(warning ? 610 : 460, warning ? 230 : 920, 0.32, 'sine', 0.1)
        } else if (e.action === 'return' && mine) flash('Flag returned', now)
      }
      if (e.type === 'ray') {
        if (mine && fps) discharge()
        tone(1460, 85, 0.19, 'sawtooth', mine ? 0.068 : 0.014)
        if (mine) {
          if (e.shield) flash('Shielded', now)
          tone(266, 48, 0.17, 'triangle', 0.155)
          tone(690, 1840, 0.39, 'sine', 0.037)
        }
      }
      if (e.type === 'tag') {
        feed.push({ text: nameOf(e.id) + '  ›  ' + nameOf(e.target), until: now + 4 })
        if (mine) {
          markerUntil = now + 0.19
          tone(750, 1550, 0.28)
          flash(e.streak >= 3 ? e.streak + ' TAG STREAK' : 'Tagged ' + nameOf(e.target), now)
        }
      }
      if ((e.type === 'hit' || e.type === 'tag') && e.target === p.id) {
        damage = 1
        tone(135, 24, 0.32, 'triangle', 0.29)
      }
      if (e.type === 'pickup' && mine) {
        tone(435, 1420, 0.41, 'triangle', 0.12)
        flash(items[e.kind].name, now)
      }
      if (e.type === 'core' && mine) {
        tone(790, 1430, 0.16)
        flash('+1 CORE', now)
      }
      if (e.type === 'lap' && mine) {
        tone(490, 900, 0.27)
        flash('Lap · ' + lapTime(e.time), now)
      }
    }
    if (spaceGame) {
      if (p.charge && !lastCharge) tone(150, 860, 1.1, 'sine', 0.055)
      if (p.charge === chargeTicks && lastCharge < chargeTicks) tone(1050, 1940, 0.21)
      if (lastCharge && !p.charge && p.cool) tone(455, 46, 0.36, 'triangle', 0.19)
      lastCharge = p.charge
    }
    if (p.launch > lastDash && p.launch > 0.2) tone(130, 720, 0.34, 'triangle', 0.14)
    if (driving && p.turbo > lastDrive) tone(125, 590, 0.39, 'triangle', 0.12)
    if (driving) {
      if (p.clean && !lastClean) tone(560, 1210, 0.28, 'triangle', 0.14)
      if (p.miss && !lastMiss) tone(215, 61, 0.21, 'sawtooth', 0.08)
      if (p.ice && !lastIce) tone(884, 350, 0.4, 'sine', 0.06)
      lastClean = p.clean
      lastMiss = p.miss
      lastIce = p.ice
    }
    lastDrive = p.turbo
    lastDash = p.launch
  }
  const markup = new Map()
  function replaceIfChanged(selector, html) {
    if (markup.get(selector) === html) return
    markup.set(selector, html)
    $(selector).innerHTML = html
  }
  const nameTags = [],
    projected = new T.Vector3()
  let lastHud = -Infinity
  function hud(state, p, now) {
    const players = state.players.filter((q) => !q.left).sort((a, b) => compare(game, a, b))
    const pos = players.indexOf(p) + 1
    const seconds = Math.ceil((state.end - Math.max(0, state.tick)) / 60)
    replaceIfChanged('.clock', `<span>${level.name}</span>${clock(seconds)}`)
    $('.bindings').style.opacity = state.tick > 420 && !keys.has('Tab') ? '0' : '1'
    $('.clock').classList.toggle('ending', seconds <= 15)
    const count = Math.ceil(-state.tick / 60)
    if (lastCount !== count && count >= 0 && count <= 3) tone(count ? 450 : 900, count ? 440 : 1180, 0.17)
    lastCount = count
    const message =
      state.tick < 0
        ? count
        : state.tick < 36
          ? 'GO!'
          : p.dead
            ? `<small>Respawning</small>${Math.ceil(p.dead)}`
            : p.finish
              ? 'Finished'
              : ''
    if (mode === 'relay') $('.message').innerHTML = message
    else replaceIfChanged('.message', String(message))
    if (notice && now > notice) {
      $('.popup').textContent = ''
      notice = 0
    }
    feed = feed.filter((f) => f.until > now).slice(-3)
    replaceIfChanged('.feed', feed.map((f) => `<div>${f.text}</div>`).join(''))
    const full = keys.has('Tab')
    $('.standing').classList.toggle('expanded', full)
    replaceIfChanged(
      '.standing',
      players
        .map((q, n) =>
          !full && n > 2 && q !== p
            ? ''
            : `<div class="${q === p ? 'self' : ''}"><i>${n + 1}</i><b style="color:${q.color}">◆</b><span>${q.name}</span><strong>${driving ? (q.finish ? lapTime(q.finish) : Math.min(q.score + 1, 3) + '/3') : q.score}</strong>${full && !driving ? `<span>${q.shots ? Math.round((100 * q.hits) / q.shots) : 0}% hits</span>` : ''}</div>`,
        )
        .join(''),
    )
    dashboard(p, pos, state.team)
    if (driving) {
      minimap($('.map').getContext('2d'), players, p.id, miniTrack, level)
      const next = nextGate(level, p.s)
      const obstacle = nextObstacle(level, p.s, state.renderTick, p.speed)
      const near = obstacle.distance < Math.min(next?.distance ?? Infinity, 94)
      const side = obstacle.lane > 1 ? 'RIGHT' : obstacle.lane < -1 ? 'LEFT' : 'CENTER'
      const corner = level.bend(p.s + Math.max(23, p.speed * 0.78)),
        limit = cornerSpeed(corner)
      const cue =
        obstacle.type === 'jump'
          ? 'RAMP ' + side
          : obstacle.type === 'sweep'
            ? 'MOVING BARRIER'
            : side + ' BLOCKED'
      const alert = $('.course-alert')
      alert.textContent = p.finish
        ? ''
        : p.crash
          ? 'BARRIER  ·  SLOWDOWN'
          : p.cleared
            ? 'JUMP CLEAR  + 22% NITRO'
            : p.flight
              ? 'AIRBORNE'
              : p.miss
                ? 'MISSED GATE  ·  SLOWDOWN'
                : p.clean
                  ? 'CLEAN PASS  + 30% NITRO'
                  : p.ice
                    ? 'ICE  ·  LOW GRIP'
                    : near
                      ? cue + '  /  ' + Math.round(obstacle.distance) + ' M'
                      : next?.distance < 90
                        ? (next.lane < 0 ? '◀  LEFT' : 'RIGHT  ▶') +
                          '   /   ' +
                          Math.ceil(next.distance) +
                          ' M'
                        : p.speed > limit + 2
                          ? 'BRAKE  ·  ' +
                            (corner > 0 ? '◀ LEFT' : 'RIGHT ▶') +
                            '  ' +
                            Math.floor(limit * 3.6) +
                            ' KM/H'
                          : ''
      alert.classList.toggle(
        'bad',
        !!p.miss ||
          !!p.crash ||
          (near && !p.flight && obstacle.type !== 'jump') ||
          alert.textContent.startsWith('BRAKE'),
      )
      alert.classList.toggle('cold', !!p.ice && !p.clean && !p.miss)
    }
    if (spaceGame)
      drawRadar(
        $('.radar'),
        level,
        env.camera,
        players,
        p,
        state.cores,
        state.respawns,
        state.tick,
        state.team,
      )
    if (fps) {
      const reticle = $('.aim')
      const anchor = !p.dead && !p.hook && !p.hookCool && trace(p, [], true)
      reticle.classList.toggle('grabbable', !!anchor)
      reticle.classList.toggle('tethered', !!p.hook)
      if (p.hook && !hooked) tone(275, 1140, 0.2, 'triangle', 0.11)
      if (!p.hook && hooked) tone(990, 270, 0.12, 'sine', 0.066)
      hooked = !!p.hook
      reticle.classList.toggle('cool', p.cool > 0)
      $('.aim').classList.toggle('confirmed', now < markerUntil)
    }
    if (state.team) {
      teamHud(root, env.camera, state, p)
      if (mode === 'relay') $('.bindings').hidden = true
      if (fps) $('.aim').hidden = !!p.dead
    }
    const eye = state.follow || p
    let used = 0
    const labels = []
    for (const q of players) {
      if (q.dead || (!spaceGame && q === eye)) continue
      if (driving && q.obscured) continue
      const a = driving ? road(q.s, q.lane) : q
      const loc = projected.set(a.x, fps ? q.y + 2.38 : driving ? q.y + 2.25 : 1, a.z).project(env.camera)
      if (loc.z > 1 || loc.z < -1 || Math.abs(loc.x) > 0.98 || Math.abs(loc.y) > 0.96) continue
      if (fps) {
        const range = Math.hypot(q.x - eye.x, q.z - eye.z)
        const pitch = Math.atan2(q.y - eye.y - 0.32, range)
        if (range > 55 || trace({ ...eye, team: undefined, yaw: direction(eye, q), pitch }, [q]).hit !== q.id)
          continue
      }
      const x = ((loc.x + 1) * innerWidth) / 2
      let y = ((1 - loc.y) * innerHeight) / 2
      const w = 20 + q.name.length * 8
      while (labels.some((l) => Math.abs(x - l.x) < (l.w + w) / 2 && Math.abs(y - l.y) < 25)) y -= 25
      labels.push({ x, y, w })
      let tag = nameTags[used]
      if (!tag) {
        tag = document.createElement('span')
        $('.names').append(tag)
        nameTags.push(tag)
      }
      tag.hidden = false
      const text = q === p && !watch ? 'YOU' : q.name
      if (tag.textContent !== text) tag.textContent = text
      if (tag.dataset.color !== q.color) {
        tag.style.color = q.color
        tag.dataset.color = q.color
      }
      tag.style.translate = Math.round(x) + 'px ' + Math.round(y) + 'px'
      used++
    }
    for (; used < nameTags.length; used++) nameTags[used].hidden = true
  }
  function animate(ms) {
    raf = requestAnimationFrame(animate)
    if (!snap) return
    const delta = clamp((ms - last) * 0.001, 0.001, 0.1),
      now = ms / 1000
    last = ms
    samples++
    if (ms - sampleStart >= 750) {
      refresh = Math.round((samples * 1000) / (ms - sampleStart))
      if (snap.tick > 30) env.budget(refresh)
      samples = 0
      sampleStart = ms
    }
    const late = ms - received > 190
    const perf = $('.performance')
    const label =
      (ping == null ? '…' : ping) +
      ' ms   /   ' +
      (refresh || '…') +
      ' FPS' +
      (late
        ? '   ·   Waiting for server'
        : ping > 90
          ? '   ·   High ping'
          : refresh && refresh < 35
            ? '   ·   Low FPS'
            : '')
    if (perf.textContent !== label) perf.textContent = label
    perf.classList.toggle('warn', !!(late || ping > 90 || (refresh && refresh < 35)))
    const age = clamp((performance.now() - received) / 1000, 0, 0.08)
    const t = clamp(age / (driving ? 0.05 : 1 / 30), 0, 1)
    const elapsed = snap.tick > 0 ? age / dt : 0
    const steps = Math.floor(elapsed)
    const ownIndex = snap.players.findIndex((r) => r.id === id)
    const rivals = driving ? [1, 3, 4, 5, 6, 7, 8, 0] : [1, 2, 3, 4, 5, 6, 7, 8]
    const state = {
      ...snap,
      spectating,
      // Smooth the flight bolts between authoritative updates. Never advance
      // a projectile by more than one packet interval.
      bolts: spaceGame
        ? snap.bolts.map((b) => ({
            ...b,
            x: b.x + b.vx * Math.min(age, 1 / 30),
            z: b.z + b.vz * Math.min(age, 1 / 30),
          }))
        : snap.bolts,
      renderTick: watch && prev ? prev.tick + (snap.tick - prev.tick) * t : snap.tick + steps,
      players: snap.players.map((q, n) => {
        const a = prev?.players[n]?.id === q.id ? prev.players[n] : null,
          b = { ...q, color: watch ? colors[n] : colors[rivals[n - (n > ownIndex ? 1 : 0)]] }
        if (!watch && q.id === id) {
          b.color = driving ? g.color : colors[0]
          if (!q.dead && snap.tick > 0 && fps) Object.assign(b, predictPlayer(b, i, elapsed))
          if (!q.dead && snap.tick > 0 && !fps) {
            for (let k = 0; k < steps; k++) motion[game](b, i, snap.tick + k + 1)
            if (elapsed > steps) {
              const next = { ...b }
              motion[game](next, i, snap.tick + steps + 1)
              for (const key of driving ? ['s', 'lane', 'y'] : ['x', 'z'])
                b[key] += (next[key] - b[key]) * (elapsed - steps)
            }
          }
          if (spaceGame) b.yaw = yaw
          if (fps) {
            b.yaw = yaw
            b.pitch = pitch
          }
        } else if (a && !q.dead && !a.dead) {
          if (driving) {
            for (const k of ['s', 'lane', 'y']) b[k] = a[k] + (q[k] - a[k]) * t
          } else {
            Object.assign(b, interpolate(a, q, t))
            if (watch && a.deaths === q.deaths) {
              const angle = q.yaw - a.yaw
              b.yaw = a.yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * t
              b.pitch = a.pitch + (q.pitch - a.pitch) * t
            }
          }
        }
        if (snap.team) b.color = teamColors[b.team]
        return b
      }),
    }
    const p = watch ? watch.subject(state) : state.players.find((q) => q.id === id)
    if (!p || p.left) return
    if (watch && p.id !== pilot?.id) {
      damage = markerUntil = notice = 0
      $('.popup').textContent = ''
    }
    pilot = p
    if (!watch && mode === 'relay' && p.dead)
      state.follow = state.players.find((q) => !q.dead && !q.left && q.team === p.team)
    if (fps && !watch) {
      view = {
        start: prev?.tick ?? snap.tick,
        end: snap.tick,
        t,
        steps: elapsed,
        x: i.x,
        z: i.z,
        jump: i.jump,
        dash: i.dash,
        hook: i.hook,
        yaw: i.yaw,
      }
      shownYaw = p.yaw
      shownPitch = p.pitch
      optic += ((keys.has('KeyQ') && !p.dead ? 1 : 0) - optic) * (1 - Math.exp(-delta * 19))
      state.optic = optic
      state.kick = Math.max(0, 1 - (ms - localFlash) / 205)
    }
    effects(state, p, now, events)
    draw(state, p, now, delta, events)
    updateFlags?.(state, now, p)
    events = []
    env.draw(delta)
    if (spaceGame && !watch) {
      pointer.hidden = !!p.dead
      const cam = env.camera
      const x = ((1 + (p.x - cam.position.x) / cam.right) * innerWidth) / 2
      const y = ((1 + (p.z - cam.position.z) / cam.top) * innerHeight) / 2
      const radius = Math.max(25, (innerWidth * 1.72) / (2 * cam.right)) + (p.charge ? 18 : 0)
      pointer.style.transform =
        'translate3d(' +
        x +
        'px,' +
        y +
        'px,0) rotate(' +
        (Math.PI - p.yaw) +
        'rad) translateY(-' +
        radius +
        'px)'
    }
    root.style.setProperty('--hit', damage * 0.66)
    damage = Math.max(0, damage - delta * 2.5)
    // Limit non-camera overlays to 30 Hz without throttling aiming or rendering.
    if (fps || ms - lastHud >= 31 || snap.tick <= 0) {
      hud(state, p, now)
      lastHud = ms
    }
  }
  raf = requestAnimationFrame(animate)
  return {
    audience(rooms, queued) {
      if (watch) {
        $('.join-live').hidden = rooms.find((r) => r.game === game).members.length >= 9
        $('.join-next').disabled = !!queued
        $('.join-next').textContent = queued
          ? 'Queued · #' + (queued.waiting.findIndex((q) => q.id === id) + 1)
          : 'Join next'
        $('.stop-watch').textContent = queued ? 'Waiting room' : 'Stop watching'
      }
      const count = rooms.find((r) => r.game === game)?.audience || 0
      const live = $('.audience')
      live.hidden = !count
      live.textContent = count + ' watching'
    },
    latency(value) {
      ping = value
    },
    frame(d) {
      prev = snap
      snap = d
      received = performance.now()
      events.push(...d.events)
    },
    destroy() {
      clearInterval(timer)
      abort.abort()
      cancelAnimationFrame(raf)
      if (lock()) document.exitPointerLock()
      if (document.fullscreenElement === root) document.exitFullscreen()
      motor(null)
      env.dispose()
      root.innerHTML = ''
    },
  }
}

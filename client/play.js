import { maps, nextGate } from '../shared/maps.mjs'
import { trace } from '../shared/trace.mjs'
import { world, T } from './graphics.js'
import { arena } from './arena.js'
import { race } from './race.js'
import { space } from './space.js'
import { direction, compare, colors, games, lapTime, clamp, empty, motion, dt } from '../shared/world.mjs'
import { config, save, motor, tone, unlock } from './audio.js'
import './play.css'
import { mouseControls, bindMouseControls } from './mouse.js'

const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
const rank = (n) => n + (['st', 'nd', 'rd'][n - 1] || 'th')
function minimap(c, players, id, miniTrack, { road, gates, slicks, length }) {
  c.clearRect(0, 0, 400, 400)
  c.save()
  c.translate(200, 200)
  c.scale(0.88, -0.88)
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
  ]) {
    c.fillStyle = color
    for (const [fraction] of marks) {
      const { x, z } = road(fraction * length)
      c.fillRect(-x - 6, z - 6, 12, 12)
    }
  }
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
export function play({ game, yaw, mapId }, id, send, exit) {
  const g = games[game],
    fps = game === 'pulse',
    driving = game === 'apex',
    spaceGame = game === 'orbit'
  const level = maps[game][mapId],
    { road } = level
  const miniTrack = driving ? Array.from({ length: 160 }, (_, i) => road((i / 160) * level.length)) : null
  const root = document.querySelector('#stage')
  document.body.classList.add('playing')
  root.hidden = false
  root.style.setProperty('--accent', g.color)
  root.className = game
  root.innerHTML = `<canvas class="scene"></canvas><div class="vignette"></div>
  <div class="clock"></div><div class="standing"></div><div class="feed"></div>
  <div class="readout"></div><div class="names"></div>
  <div class="message"></div><div class="popup"></div><div class="bindings">${g.controls.map(([k, v]) => `<span><kbd>${k}</kbd> ${v}</span>`).join('')}<span><kbd>Tab</kbd> Scores</span></div>
  ${fps ? '<div class="aim"></div><div class="lock">Click to capture mouse · Esc to release</div>' : ''}
  ${driving ? '<div class="course-alert"></div><canvas class="map" width="400" height="400"></canvas>' : ''}
  <div class="gamebuttons"><button class="fullscreen" title="Fullscreen (F)" aria-label="Fullscreen">⛶</button><button class="menuBtn">Menu</button></div>
  <div class="overlay" hidden><div class="panel"><h3>${g.name}</h3><p>The match continues while this menu is open.</p>${fps ? mouseControls() : ''}<button class="launch resume">Resume</button><button class="btn sound">Toggle sound</button><button class="btn exit">Leave match</button></div></div>`
  const $ = (s) => root.querySelector(s),
    canvas = $('.scene')
  if (fps) bindMouseControls(root)
  const env = world(canvas, game, level)
  const draw = { pulse: arena, apex: race, orbit: space }[game](env, id, level)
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
    pause = false
  let last = performance.now(),
    raf,
    notice = 0,
    feed = [],
    lastCount,
    view = 0,
    fire = false,
    damage = 0,
    lastDrive = 0,
    lastClean = 0,
    lastMiss = 0,
    lastIce = 0,
    lastDash = 0
  const lock = () => document.pointerLockElement === canvas
  function capture() {
    if (fps && !lock()) canvas.requestPointerLock?.()?.catch(() => {})
  }
  function clear() {
    keys.clear()
    fire = false
    Object.assign(i, empty(), { yaw, pitch })
    send({ type: 'input', ...i, view })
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
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
      e.preventDefault()
    if (!e.repeat && e.code === 'KeyF') fullscreen()
    if (!e.repeat && e.code === 'KeyM') mute()
    keys.add(e.code)
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(canvas, 'pointerdown', (e) => {
    if (pause) return
    unlock()
    if (fps && !lock() && document.pointerLockElement !== undefined) {
      capture()
      return
    }
    if (!e.button) {
      fire = true
      input()
    }
  })
  on(window, 'pointerup', () => {
    fire = false
    input()
  })
  on(document, 'pointerlockchange', () => {
    if (!lock()) fire = false
    if (fps) $('.lock').hidden = lock()
  })
  on(window, 'mousemove', (e) => {
    if (pause) return
    mouseX = e.clientX
    mouseY = e.clientY
    if (fps && (lock() || !canvas.requestPointerLock)) {
      yaw -= e.movementX * 0.0022 * config.sensitivity
      pitch = clamp(
        pitch + (config.invertY ? 1 : -1) * e.movementY * 0.0022 * config.sensitivity,
        -1.51,
        1.51,
      )
    }
  })
  function input() {
    if (pause || !snap) return
    const down = (a, b) => Number(keys.has(a) || keys.has(b))
    i.x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    i.z = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')
    i.jump = keys.has('Space')
    i.dash = !!down('ShiftLeft', 'ShiftRight')
    i.fire = fire || (!driving && keys.has('Enter'))
    i.pitch = pitch
    if (spaceGame) {
      i.z *= -1
      const m = snap.players.find((p) => p.id === id),
        cam = env.camera
      const x = ((mouseX / innerWidth) * 2 - 1) * cam.right,
        z = ((mouseY / innerHeight) * 2 - 1) * cam.top
      yaw = Math.atan2(x - m.x, z - m.z)
    }
    i.yaw = yaw
    send({ type: 'input', ...i, view })
  }
  const timer = setInterval(input, 1000 / 60)
  function flash(msg, now) {
    $('.popup').textContent = msg
    notice = now + 1.35
  }
  function effects(state, p, now, ev) {
    const nameOf = (id) => state.players.find((q) => q.id === id)?.name || 'Player'
    for (const e of ev) {
      const mine = e.id === id
      if (e.type === 'spawn' && mine) {
        yaw = e.yaw
        pitch = 0
      }
      if (e.type === 'ray') {
        tone(1460, 85, 0.19, 'sawtooth', mine ? 0.068 : 0.014)
        if (mine) {
          tone(266, 48, 0.17, 'triangle', 0.155)
          tone(690, 1840, 0.39, 'sine', 0.037)
        }
      }
      if (e.type === 'tag') {
        feed.push({ text: nameOf(e.id) + '  ›  ' + nameOf(e.target), until: now + 4 })
        if (mine) {
          tone(750, 1550, 0.28)
          flash(e.streak >= 3 ? e.streak + ' TAG STREAK' : 'Tagged ' + nameOf(e.target), now)
        }
      }
      if ((e.type === 'hit' || e.type === 'tag') && e.target === id) {
        damage = 1
        tone(135, 24, 0.32, 'triangle', 0.29)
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
  function hud(state, p, now) {
    const players = state.players.filter((q) => !q.left).sort((a, b) => compare(game, a, b))
    const pos = players.findIndex((q) => q.id === id) + 1
    const seconds = Math.ceil((state.end - Math.max(0, state.tick)) / 60)
    $('.clock').innerHTML = `<span>${level.name}</span>${clock(seconds)}`
    $('.bindings').style.opacity = state.tick > 420 && !keys.has('Tab') ? '0' : '1'
    const count = Math.ceil(-state.tick / 60)
    if (lastCount !== count && count >= 0 && count <= 3) tone(count ? 450 : 900, count ? 440 : 1180, 0.17)
    lastCount = count
    $('.message').innerHTML =
      state.tick < 0
        ? count
        : state.tick < 36
          ? 'GO!'
          : p.dead
            ? `<small>Respawning</small>${Math.ceil(p.dead)}`
            : p.finish
              ? 'Finished'
              : ''
    if (now > notice) $('.popup').textContent = ''
    feed = feed.filter((f) => f.until > now).slice(-3)
    $('.feed').innerHTML = feed.map((f) => `<div>${f.text}</div>`).join('')
    const full = keys.has('Tab')
    $('.standing').classList.toggle('expanded', full)
    $('.standing').innerHTML = players
      .map((q, n) =>
        !full && n > 2 && q !== p
          ? ''
          : `<div class="${q === p ? 'self' : ''}"><i>${n + 1}</i><b style="color:${q.color}">◆</b><span>${q.name}</span><strong>${driving ? (q.finish ? lapTime(q.finish) : Math.min(q.score + 1, 3) + '/3') : q.score}</strong>${full && !driving ? `<span>${q.shots ? Math.round((100 * q.hits) / q.shots) : 0}% hits</span>` : ''}</div>`,
      )
      .join('')
    const meter = (n, txt) =>
      `<label>${txt}</label><div class="meter"><div style="width:${clamp(n, 0, 1) * 100}%"></div></div>`
    if (driving) {
      minimap($('.map').getContext('2d'), players, id, miniTrack, level)
      const next = nextGate(level, p.s)
      const alert = $('.course-alert')
      alert.textContent = p.finish
        ? ''
        : p.miss
          ? 'MISSED GATE  ·  SLOWDOWN'
          : p.clean
            ? 'CLEAN PASS  + 30% NITRO'
            : p.ice
              ? 'ICE  ·  LOW GRIP'
              : next?.distance < 90
                ? (next.lane < 0 ? '◀  LEFT' : 'RIGHT  ▶') + '   /   ' + Math.ceil(next.distance) + ' M'
                : Math.abs(level.bend(p.s + 27)) > 0.04 && p.speed > 37
                  ? 'BRAKE  ·  HAIRPIN'
                  : ''
      alert.classList.toggle('bad', !!p.miss || alert.textContent.startsWith('BRAKE'))
      alert.classList.toggle('cold', !!p.ice && !p.clean && !p.miss)
      $('.readout').innerHTML =
        `<label>${rank(pos)} &nbsp; / &nbsp; LAP ${Math.min(3, p.score + 1)} OF 3</label><strong>${Math.round(p.speed * 3.6)} <em>KM/H</em></strong>${meter(p.fuel, p.turbo ? 'BOOST' : 'NITRO')}`
    } else {
      $('.readout').innerHTML =
        `<label>${rank(pos)} &nbsp; / &nbsp; ${spaceGame ? 'POINTS' : 'TAGS'}</label><strong>${p.score} <em>/ ${g.goal}</em></strong>${spaceGame ? `<div class="hp">${'◆'.repeat(Math.max(0, p.hp))}</div>` : ''}${meter(1 - p.dash / (fps ? 2.2 : 2.6), p.shield > 0 ? 'SHIELDED' : p.dash > 0 ? 'RECHARGING' : 'DASH READY')}`
    }
    if (fps) $('.aim').classList.toggle('cool', p.cool > 0)
    const names = [],
      labels = []
    for (const q of players) {
      if (q.dead || (!spaceGame && q === p)) continue
      if (fps) {
        const range = Math.hypot(q.x - p.x, q.z - p.z)
        const pitch = Math.atan2(q.y - p.y - 0.32, range)
        if (range > 38 || trace({ ...p, yaw: direction(p, q), pitch }, [q]).hit !== q.id) continue
      }
      const a = driving ? road(q.s, q.lane) : q
      const loc = new T.Vector3(a.x, fps ? q.y + 2.38 : driving ? 2.25 : 1, a.z).project(env.camera)
      if (loc.z > 1 || loc.z < -1 || Math.abs(loc.x) > 0.98 || Math.abs(loc.y) > 0.96) continue
      const x = ((loc.x + 1) * innerWidth) / 2
      let y = ((1 - loc.y) * innerHeight) / 2
      const w = 20 + q.name.length * 8
      while (labels.some((l) => Math.abs(x - l.x) < (l.w + w) / 2 && Math.abs(y - l.y) < 25)) y -= 25
      labels.push({ x, y, w })
      names.push(`<span style="left:${x}px;top:${y}px;color:${q.color}">${q === p ? 'YOU' : q.name}</span>`)
    }
    $('.names').innerHTML = names.join('')
  }
  function animate(ms) {
    raf = requestAnimationFrame(animate)
    if (!snap) return
    const delta = clamp((ms - last) * 0.001, 0.001, 0.1),
      now = ms / 1000
    last = ms
    const t = clamp((ms - received) / 50, 0, 1)
    const ownIndex = snap.players.findIndex((r) => r.id === id)
    const rivals = driving ? [1, 3, 4, 5, 6, 7, 8, 0] : [1, 2, 3, 4, 5, 6, 7, 8]
    const state = {
      ...snap,
      players: snap.players.map((q, n) => {
        const a = prev?.players[n],
          b = { ...q, color: colors[rivals[n - (n > ownIndex ? 1 : 0)]] }
        if (q.id === id) {
          b.color = driving ? g.color : colors[0]
          if (!q.dead && snap.tick > 0) {
            const steps = Math.round(clamp((ms - received) / 1000, 0, 0.08) / dt)
            for (let k = 0; k < steps; k++) motion[game](b, i)
          }
          if (fps) {
            b.yaw = yaw
            b.pitch = pitch
          }
        } else if (a && !q.dead && !a.dead) {
          for (const k of driving ? ['s', 'lane'] : ['x', 'z', 'y']) b[k] = a[k] + (q[k] - a[k]) * t
        }
        return b
      }),
    }
    const p = state.players.find((q) => q.id === id)
    if (!p || p.left) return
    view = t < 0.5 && prev ? prev.tick : snap.tick
    effects(state, p, now, events)
    draw(state, p, now, delta, events)
    events = []
    env.draw(delta)
    root.style.setProperty('--hit', damage * 0.66)
    damage = Math.max(0, damage - delta * 2.5)
    hud(state, p, now)
  }
  raf = requestAnimationFrame(animate)
  return {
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

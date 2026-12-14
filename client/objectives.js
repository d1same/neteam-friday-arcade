import { T } from './graphics.js'
import { sites, teamNames, teamColors, arenas } from '../shared/maps.mjs'
import { distance, clamp } from '../shared/world.mjs'

export function teamHud(root, camera, state, p) {
  const t = state.team
  if (!t) return
  if (t.mode === 'ctf') return captureHud(root, camera, state, p)
  const relay = t.mode === 'relay',
    attack = t.attack === p.team
  const eye = state.follow || p
  const status = root.querySelector('.mission'),
    markers = root.querySelector('.markers')
  const phase = t.restart
    ? 'Round over'
    : relay
      ? 'Round ' + t.round + ' · ' + (attack ? 'Attack' : 'Defend')
      : 'Team tag · 35'
  status.innerHTML = `<b>${t.points[0]}</b><span>${phase}</span><b>${t.points[1]}</b>`
  if (!relay) return
  const message = root.querySelector('.message')
  const info = root.querySelector('.site-prompt')
  let line = attack ? 'Hold E inside A or B to upload' : 'Stop the upload at A and B'
  let busy = -1
  markers.innerHTML = (arenas[p.mapId].sites || sites)
    .map((site, k) => {
      const d = distance(site, eye),
        progress = t.charge[k] / 180
      if (progress > 0) busy = k
      if (d <= 4.5 && eye.y < 1) line = attack ? 'Hold E to upload' : 'Defending site ' + site.name
      const v = new T.Vector3(site.x, 3, site.z).project(camera)
      let x = clamp(v.x, -0.87, 0.87),
        y = clamp(v.y, -0.56, 0.47)
      if (v.z >= 1) {
        x = v.x > 0 ? -0.87 : 0.87
        y = -0.11
      }
      const inside = d <= 4.5 && eye.y < 1
      return `<div style="left:${(x + 1) * 50}%;top:${inside ? 33 : (1 - y) * 50}%;--zone:${k ? '#ffae61' : '#61edff'}"><b>${site.name}</b>${Math.round(d)} m</div>`
    })
    .join('')
  if (state.spectating) line = teamNames[t.attack] + ' attacking · ' + teamNames[1 - t.attack] + ' defending'
  if (busy >= 0)
    line =
      (t.contested[busy] ? 'Contested' : 'Uploading') +
      ' · ' +
      sites[busy].name +
      ' · ' +
      Math.floor((t.charge[busy] * 100) / 180) +
      '%'
  if (t.restart) {
    message.innerHTML = `<small>${t.last.reason}</small>${teamNames[t.last.won]} wins`
    line = 'Next round in ' + Math.ceil((t.restart - state.tick) / 60)
  } else if (p.dead) {
    message.innerHTML = ''
    line = state.follow
      ? 'Watching ' + state.follow.name + ' · Next round to rejoin'
      : 'Waiting for round end'
  }
  info.innerHTML = line + (busy < 0 || t.restart ? '' : `<i style="width:${t.charge[busy] / 1.8}%"></i>`)
}

const flagHuds = new WeakMap()
const point = new T.Vector3()

function change(node, value) {
  if (node.textContent !== value) node.textContent = value
}

function makeHud(root, bar) {
  root.classList.add('flag-game')
  const markers = root.querySelector('.markers')
  const info = root.querySelector('.site-prompt')
  const score = (n) => `<section style="--team:${teamColors[n]}">
    <span>${teamNames[n]}<small></small></span><b>0</b><div><i></i><i></i><i></i></div>
  </section>`
  bar.innerHTML = score(0) + '<span>CTF<small>First to 3</small></span>' + score(1)
  markers.innerHTML = teamColors.map(() => '<div><i></i><span></span><small></small></div>').join('')
  const hud = {
    info,
    scores: Array.from(bar.querySelectorAll('section'), (element) => ({
      score: element.querySelector('b'),
      status: element.querySelector('small'),
      pips: element.querySelectorAll('i'),
      count: -1,
    })),
    pins: Array.from(markers.children, (element) => ({
      element,
      label: element.querySelector('span'),
      range: element.querySelector('small'),
      arrow: element.querySelector('i'),
    })),
  }
  flagHuds.set(bar, hud)
  return hud
}

function aimPin(pin, camera, p, target, label, team, other, home = false) {
  const x = home ? target.homeX : target.x,
    z = home ? target.homeZ : target.z
  const d = Math.hypot(p.x - x, p.z - z)
  const w = innerWidth,
    h = innerHeight
  const orbital = camera.isOrthographicCamera
  const y = home ? 0 : target.y || 0
  point.set(x, y + (orbital ? 0 : 3.45), z).applyMatrix4(camera.matrixWorldInverse)
  const behind = !orbital && point.z >= -0.08
  const dir = point.x < 0 ? -1 : 1
  if (!behind) point.applyMatrix4(camera.projectionMatrix)
  // Behind-camera projections are mirrored. In that case direct a turn
  // toward the closest side instead of drawing the objective in front.
  let dx = behind ? w * dir : point.x * w * 0.5,
    dy = behind ? 0 : -point.y * h * 0.5
  const yaw = Math.atan2(dy, dx)
  const edge = w < 680 ? 68 : 78
  const top = Math.min(h * 0.42, w <= 570 ? 190 : 163)
  const bottom = Math.min(h * 0.66, Math.max(h * 0.56, h - (orbital && dx < 0 ? 263 : 186)))
  const sx = w * 0.5 + dx,
    sy = h * 0.5 + dy
  const off = behind || sx < edge || sx > w - edge || sy < top || sy > bottom
  if (off) {
    const scale = Math.min(
      (w * 0.5 - edge) / Math.max(0.01, Math.abs(dx)),
      (dy < 0 ? h * 0.5 - top : bottom - h * 0.5) / Math.max(0.01, Math.abs(dy)),
    )
    dx *= scale
    dy *= scale
  }
  let px = Math.round(clamp(w * 0.5 + dx, edge, w - edge))
  let py = Math.round(clamp(h * 0.5 + dy - (off ? 0 : orbital ? 52 : 27), top, bottom))
  if (orbital && !off) {
    const shipX = (1 + (p.x - camera.position.x) / camera.right) * w * 0.5
    const shipY = (1 + (p.z - camera.position.z) / camera.top) * h * 0.5
    const safe = 84 + Math.ceil(0.02 * w)
    if (Math.abs(px - shipX) < safe && Math.abs(py - shipY) < 62)
      px = Math.round(clamp(shipX + (px < shipX ? -safe : safe), edge, w - edge))
  }
  // Never put an objective over the crosshair or on top of the other pin.
  if (!orbital && Math.abs(px - w * 0.5) < 76 && Math.abs(py - h * 0.5) < 32) py = Math.round(h * 0.5 - 45)
  // Both pads line up when leaving spawn. Place the far pin beside the
  // foreground pennant so the fabric and sight line remain unobstructed.
  if (
    !orbital &&
    !off &&
    other &&
    other.metres < 13 &&
    d > 18 &&
    Math.abs(other.x - px) < 58 &&
    py >= other.y &&
    py - other.y < 255
  ) {
    px = Math.round(clamp(other.x + (p.team === 0 ? 85 : -85), edge, w - edge))
  }
  if (other && Math.abs(other.x - px) < edge * 2 && Math.abs(other.y - py) < 33)
    py = other.y + (other.y + 34 > bottom ? -34 : 34)
  const { element, arrow } = pin
  if (element.hidden) element.hidden = false
  if (pin.x !== px || pin.y !== py) {
    element.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0) translate(-50%,-50%)'
    pin.x = px
    pin.y = py
  }
  if (pin.team !== team) {
    element.style.setProperty('--zone', teamColors[team])
    pin.team = team
  }
  const angle = off
    ? Math.round((yaw * 180) / Math.PI)
    : Math.abs(sx - px) > 2
      ? Math.round((Math.atan2(sy - py, sx - px) * 180) / Math.PI)
      : 90
  if (pin.angle !== angle) {
    arrow.style.transform = 'rotate(' + angle + 'deg)'
    pin.angle = angle
  }
  change(pin.label, label)
  const metres = Math.round(d)
  if (pin.metres !== metres) {
    change(pin.range, metres + ' m')
    pin.metres = metres
  }
}

function captureHud(root, camera, state, p) {
  const bar = root.querySelector('.mission')
  const ui = flagHuds.get(bar) || makeHud(root, bar)
  const { flags, points } = state.team
  const own = flags[p.team],
    enemy = flags[1 - p.team]
  const carrying = enemy.carrier === p.id
  const stolen = own.carrier !== null
  const home = !stolen && !own.returnAt
  for (let n = 0; n < 2; n++) {
    const s = ui.scores[n],
      flag = flags[n]
    if (s.count !== points[n]) {
      change(s.score, String(points[n]))
      for (let i = 0; i < 3; i++) s.pips[i].classList.toggle('lit', i < points[n])
      s.count = points[n]
    }
    const seconds = Math.max(1, Math.ceil((flag.returnAt - state.tick) / 60))
    change(s.status, flag.returnAt ? 'Down · ' + seconds + 's' : flag.carrier !== null ? 'Taken' : 'Home')
  }
  let line
  if (carrying) {
    line = home ? 'Flag secured · Reach your base to score' : 'Carrying the flag · Recover yours to score'
  } else if (stolen) line = 'Your flag was taken · Tag the carrier'
  else if (own.returnAt) line = 'Touch your dropped flag to return it'
  else if (enemy.carrier !== null) line = 'Escort your carrier back to base'
  else
    line = enemy.returnAt
      ? 'Pick up the dropped flag'
      : 'Take the ' + teamNames[1 - p.team] + ' flag and bring it home'
  if (state.spectating)
    line = carrying
      ? p.name + ' carries the ' + teamNames[1 - p.team] + ' flag'
      : teamNames[p.team] + ' view · Bring both flags to your base to score'
  change(ui.info, line)
  const mood = carrying ? 'carrying' : home ? 'hunt' : 'alert'
  if (ui.mood !== mood) {
    ui.info.dataset.mood = mood
    ui.mood = mood
  }
  const [ours, theirs] = ui.pins
  // Follow the interpolated carrier model, not a previous server position.
  const anchor = (f) => (f.carrier === null ? f : state.players.find((q) => q.id === f.carrier) || f)
  aimPin(
    ours,
    camera,
    p,
    anchor(own),
    stolen ? 'Intercept' : own.returnAt ? 'Return' : carrying ? 'Score' : 'Base',
    p.team,
  )
  if (carrying && home) {
    if (!theirs.element.hidden) theirs.element.hidden = true
  } else if (carrying) {
    aimPin(theirs, camera, p, own, 'Base', p.team, ours, true)
  } else {
    aimPin(
      theirs,
      camera,
      p,
      anchor(enemy),
      enemy.carrier !== null ? 'Escort' : enemy.returnAt ? 'Pick up' : 'Steal',
      1 - p.team,
      ours,
    )
  }
}

import { T } from './graphics.js'
import { sites, teamNames, arenas } from '../shared/maps.mjs'
import { distance, clamp } from '../shared/world.mjs'

export function teamHud(root, camera, state, p) {
  const t = state.team
  if (!t) return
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

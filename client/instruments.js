import { teamNames } from '../shared/maps.mjs'
import { chargeTicks, clamp, games } from '../shared/world.mjs'
import { items } from './pickups.js'

function text(node, value) {
  const next = String(value)
  if (node.textContent !== next) node.textContent = next
}
const rank = (n) => n + (['st', 'nd', 'rd'][n - 1] || 'th')
function meter(root) {
  const panel = document.createElement('div')
  panel.innerHTML = '<label></label><div class="meter"><div></div></div>'
  root.append(panel)
  const label = panel.firstChild,
    bar = panel.lastChild.firstChild
  let last = -1
  return (title, fraction) => {
    text(label, title)
    const current = Math.round(clamp(fraction, 0, 1) * 500)
    if (current === last) return
    bar.style.transform = 'scaleX(' + current / 500 + ')'
    last = current
  }
}

// Keep the dashboard mounted. A changing value only updates that text node
// or moves a bar, leaving the rest of the layout and animations untouched.
export function instruments(root, game, mode, watch) {
  const drive = game === 'apex',
    fly = game === 'orbit'
  root.innerHTML = '<label></label><strong><span></span> <em></em></strong>'
  const heading = root.firstChild,
    value = root.lastChild.firstChild,
    unit = root.lastChild.lastChild
  const hull = document.createElement('div')
  if (fly) {
    hull.className = 'hp'
    hull.innerHTML = '<span>Hull</span><i></i><i></i><i></i>'
    root.append(hull)
  }
  const boost = meter(root)
  const hook = document.createElement('div')
  const power = document.createElement('div')
  const buffs = []
  let charge
  if (fly) {
    power.className = 'power-meter'
    charge = meter(power)
    root.append(power)
    for (const key of ['guard', 'overdrive']) {
      const tag = document.createElement('div')
      tag.className = 'buff'
      tag.style.color = items[key].color
      root.append(tag)
      buffs.push({ key, tag })
    }
  } else if (!drive) {
    hook.className = 'hook-readout'
    root.append(hook)
  }
  return (p, pos, team) => {
    if (drive) {
      text(heading, rank(pos) + '  /  Lap ' + Math.min(3, p.score + 1) + ' of 3')
      text(value, Math.round(p.speed * 3.6))
      text(unit, 'KM/H')
      boost(p.turbo ? 'BOOST' : 'NITRO', p.fuel)
      root.classList.toggle('turbo', !!p.turbo)
      return
    }
    if (team) {
      text(heading, teamNames[p.team] + ' · ' + p.score + (mode === 'teams' ? ' TAGS' : ' PTS'))
      text(value, team.points[p.team])
      text(unit, mode === 'teams' ? '/ 35' : '/ 3')
    } else {
      text(heading, rank(pos) + (fly ? '  /  POINTS' : '  /  TAGS'))
      text(value, p.score)
      text(unit, '/ ' + games[game].goal)
    }
    boost(
      p.shield > 0 ? 'SHIELDED' : p.dash > 0 ? 'RECHARGING' : 'DASH READY',
      1 - p.dash / (fly ? 2.6 : 2.2),
    )
    if (!fly) {
      hook.hidden = !!p.dead
      hook.classList.toggle('active', !!p.hook)
      text(
        hook,
        p.hook
          ? 'Grappling' + (watch ? '' : ' · RMB to release')
          : p.hookCool > 0
            ? 'Grapple · ' + p.hookCool.toFixed(1) + 's'
            : watch
              ? 'Grapple ready'
              : 'Right click · Grapple',
      )
      return
    }
    if (hull.dataset.hp !== String(p.hp)) {
      hull.dataset.hp = p.hp
      hull.setAttribute('aria-label', p.hp + ' of 3 hull points')
      for (let i = 1; i <= 3; i++) hull.children[i].classList.toggle('lost', i > p.hp)
    }
    power.classList.toggle('full', p.charge === chargeTicks)
    const title =
      p.charge === chargeTicks
        ? 'FULL POWER' + (watch ? '' : ' · RELEASE')
        : p.charge
          ? 'CHARGING · ' + Math.floor((100 * p.charge) / chargeTicks) + '%'
          : p.cool > 0.225
            ? 'COOLING'
            : watch
              ? 'CHARGE READY'
              : 'HOLD SPACE / RMB'
    charge(title, p.charge / chargeTicks)
    for (const { key, tag } of buffs) {
      tag.hidden = !(p[key] > 0)
      if (!tag.hidden)
        text(tag, (key === 'guard' ? 'SHIELD' : 'OVERCHARGE') + ' · ' + Math.ceil(p[key]) + 's')
    }
  }
}

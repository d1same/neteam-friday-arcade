import { teamNames } from '../shared/maps.mjs'

export const watchBar = `<div class="watch-bar">
<button type="button" aria-label="Previous player" title="Previous player (←)">‹</button>
<label>
<span class="portrait"></span>
<span class="watch-title"><small>Watching live</small><strong aria-live="polite"></strong></span>
<span class="watch-index"></span>
<select aria-label="Follow player"></select>
</label>
<button type="button" aria-label="Next player" title="Next player (→)">›</button>
</div>`

// The current subject is local to this browser. Keep a stable order even
// when the lead changes. Temporary respawns stay on the chosen player.
export function spectatorCamera(root, mode) {
  const bar = root.querySelector('.watch-bar')
  const [prev, next] = bar.querySelectorAll('button')
  const picker = bar.querySelector('select')
  const portrait = bar.querySelector('.portrait')
  let options = [],
    focus,
    signature,
    display
  function cycle(direction) {
    if (!options.length) return
    const i = options.findIndex((p) => p.id === focus)
    focus = options[(i + direction + options.length) % options.length].id
  }
  prev.onclick = () => cycle(-1)
  next.onclick = () => cycle(1)
  picker.onchange = () => {
    focus = picker.value
    picker.blur()
  }
  return {
    key(e) {
      if (e.target === picker || e.repeat) return
      if (e.code === 'ArrowLeft') cycle(-1)
      if (e.code === 'ArrowRight') cycle(1)
      if (/^Digit[1-9]$/.test(e.code)) focus = options[Number(e.key) - 1]?.id ?? focus
    },
    subject(state) {
      const roster = state.players.filter((q) => !q.left)
      const available = roster.filter((q) => !q.finish && !(mode === 'relay' && q.dead))
      options = available.length ? available : roster
      const p = options.find((q) => q.id === focus) || options.find((q) => !q.dead) || options[0]
      if (!p) return
      const list = options.map((q) => q.id).join(',')
      if (signature !== list) {
        picker.replaceChildren(
          ...options.map(
            (q, i) =>
              new Option(
                i +
                  1 +
                  ' · ' +
                  q.name +
                  (q.team != null ? ' · ' + teamNames[q.team] : '') +
                  (q.bot ? ' (bot)' : ''),
                q.id,
              ),
          ),
        )
        prev.disabled = next.disabled = options.length <= 1
        signature = list
        display = null
      }
      focus = p.id
      if (display !== focus) {
        display = focus
        picker.value = focus
        bar.querySelector('strong').textContent = p.name
        bar.querySelector('small').textContent =
          'Watching live' + (p.team != null ? ' · ' + teamNames[p.team] : '')
        bar.querySelector('.watch-index').textContent = options.indexOf(p) + 1 + ' / ' + options.length + ' ▾'
        portrait.style.backgroundPosition = `${(p.avatar % 3) * 50}% ${Math.floor(p.avatar / 3) * 50}%`
        portrait.style.setProperty('--hue', p.color)
      }
      return p
    },
  }
}

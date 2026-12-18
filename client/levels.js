import { maps, flightField, gameModes, radius } from '../shared/maps.mjs'
function preview(game, level) {
  const dot = ([x, z, r = 1.87]) => `<circle cx="${x}" cy="${z}" r="${r}"/>`
  const shape =
    game === 'apex'
      ? `<polygon fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="13" points="${Array.from(
          { length: 160 },
          (_, n) => {
            const { x, z } = level.road((n * level.length) / 160)
            return Math.round(x) + ',' + Math.round(z)
          },
        ).join(' ')}"/>`
      : game === 'orbit'
        ? level.rocks.map(dot).join('')
        : level.blocks
            .filter((b) => !b[5] || b[6] === 'bridge')
            .map(
              ([x, z, w, d]) =>
                `<rect x="${x - w / 2}" y="${z - d / 2}" width="${w}" height="${d}" rx=".5"/>`,
            )
            .join('') + `<g fill="white">${level.pads.map(dot).join('')}</g>`
  return `<svg aria-hidden="true" viewBox="${game === 'apex' ? '-218 -195 436 390' : game === 'orbit' ? [-level.halfX, -level.halfZ, level.halfX * 2, level.halfZ * 2].join(' ') : [-radius, -radius, 2 * radius, 2 * radius].join(' ')}" fill="currentColor">${shape}</svg>`
}
export function mapPicker({ game, mapId, members, bots, mode }, host) {
  const modes = gameModes[game]
  const selection =
    game === 'orbit'
      ? Object.fromEntries(Object.keys(maps.orbit).map((k) => [k, flightField(k, members.length + bots)]))
      : maps[game]
  const level = selection[mapId]
  const picker =
    game !== 'apex'
      ? `<div class="mode-picker ${game}">${Object.entries(modes)
          .map(
            ([key, rules]) =>
              `<button data-act="mode" data-mode="${key}" aria-pressed="${mode === key}" ${host ? '' : 'disabled'}>${rules.name}</button>`,
          )
          .join('')}</div><p class="hint">${modes[mode].hint}</p>`
      : ''
  return `${picker}<div class="course-label">${game === 'apex' ? 'Circuit' : 'Map'} <span>${host ? 'Choose for the room' : 'Host picks'}</span></div><div class="courses ${game}">${Object.entries(
    selection,
  )
    .map(
      ([key, level]) =>
        `<button data-act="map" data-map="${key}" aria-pressed="${mapId === key}" ${host ? '' : 'disabled'} style="--sky:url(/map-${key}.webp?v=2)">${preview(game, level)}<span>${level.name}</span></button>`,
    )
    .join('')}</div>
  <p class="hint course-tip">${game === 'orbit' ? `${level.halfX * 2} × ${level.halfZ * 2} m · ${mode === 'ctf' ? 'Two bases' : level.coreCount + ' cores'} · ` : ''}${game === 'pulse' ? '88 × 88 m · ' : ''}${level.hint}</p>`
}
export function courseFilter(game, current) {
  if (!game) return ''
  return `<select id="mapfilter" aria-label="Map"><option value="">All ${game === 'apex' ? 'circuits' : 'maps'}</option>${Object.entries(
    maps[game],
  )
    .map(([key, { name }]) => `<option value="${key}" ${current === key ? 'selected' : ''}>${name}</option>`)
    .join('')}</select>`
}

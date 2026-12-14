import { maps } from '../shared/maps.mjs'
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
  return `<svg aria-hidden="true" viewBox="${game === 'apex' ? '-218 -195 436 390' : game === 'orbit' ? '-30 -19 60 38' : '-29 -29 58 58'}" fill="currentColor">${shape}</svg>`
}
export function mapPicker({ game, mapId }, host) {
  return `<div class="course-label">${game === 'apex' ? 'Circuit' : 'Map'} <span>${host ? 'Choose for the room' : 'Host picks'}</span></div><div class="courses">${Object.entries(
    maps[game],
  )
    .map(
      ([key, level]) =>
        `<button data-act="map" data-map="${key}" aria-pressed="${mapId === key}" ${host ? '' : 'disabled'} style="--sky:url(/${level.sky}.png)">${preview(game, level)}<span>${level.name}</span></button>`,
    )
    .join('')}</div>
  <p class="hint course-tip">${maps[game][mapId].hint}</p>`
}
export function courseFilter(game, current) {
  if (!game) return ''
  return `<select id="mapfilter" aria-label="Map"><option value="">All ${game === 'apex' ? 'circuits' : 'maps'}</option>${Object.entries(
    maps[game],
  )
    .map(([key, { name }]) => `<option value="${key}" ${current === key ? 'selected' : ''}>${name}</option>`)
    .join('')}</select>`
}

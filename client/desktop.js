const query = new URLSearchParams(location.search)
export const version =
  location.hostname === 'arcade.example' && window.chrome?.webview && query.get('desktop')
export const server = version ? query.get('server') : location.origin
export const offline = version && query.has('practice')
export const native = (message) => version && window.chrome.webview.postMessage(message)
export function switchMode() {
  if (offline) query.delete('practice')
  else query.set('practice', '1')
  location.search = query.toString()
}
function results(q) {
  const history = JSON.parse(localStorage.training || '[]').filter(
    (m) =>
      (!q.week || Date.now() - m.ended < 604800000) &&
      (!q.game || q.game === m.game) &&
      (!q.mapId || q.mapId === m.mapId) &&
      (!q.mode || q.mode === m.mode),
  )
  const player = { played: 0, score: 0, xp: 0, wins: 0, shots: 0, hits: 0, streak: 0, best: null }
  for (const m of history) {
    const p = m.results.find((p) => !p.bot)
    if (!player.played++) Object.assign(player, { name: p.name, avatar: p.avatar, id: p.id })
    for (const k of ['score', 'xp', 'shots', 'hits']) player[k] += p[k] || 0
    player.wins += +p.win
    player.streak = Math.max(player.streak, p.top || 0)
    if (p.best && (!player.best || player.best > p.best)) player.best = p.best
  }
  return { type: 'scores', board: player.played ? [player] : [], history: history.slice(0, 40) }
}
export function practiceSession() {
  const worker = new Worker('/practice.js')
  const receive = (d) => socket.onmessage({ data: JSON.stringify(d) })
  const socket = {
    readyState: 1,
    send(str) {
      const d = JSON.parse(str)
      if (d.type === 'scores') return receive(results(d))
      worker.postMessage(d)
    },
  }
  worker.onmessage = ({ data: d }) => {
    if (d.type === 'end') {
      const { game, mapId, mode, rows } = d
      const recent = JSON.parse(localStorage.training || '[]')
      recent.unshift({ game, mapId, mode, results: rows, ended: Date.now() })
      localStorage.training = JSON.stringify(recent.slice(0, 250))
    }
    receive(d)
  }
  queueMicrotask(() => socket.onopen())
  return socket
}

import { walk } from './world.mjs'

// Exactly the same sample is used for drawing and for server-side rewind.
export function interpolate(a, b, t) {
  if (!a || a.dead || b.dead || a.deaths !== b.deaths) return b
  return { ...b, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
}
export function predictPlayer(snapshot, input, steps) {
  const p = { ...snapshot }
  const whole = Math.floor(steps),
    fraction = steps - whole
  for (let n = 0; n < whole; n++) walk(p, input)
  if (fraction) {
    const next = { ...p }
    walk(next, input)
    // Never blend through the gap when the server recovers a falling player.
    if (Math.abs(next.y - p.y) < 3) for (const k of ['x', 'y', 'z']) p[k] += (next[k] - p[k]) * fraction
  }
  return p
}
// The client supplies timing and controls only. All positions, collisions,
// line of sight and scoring are reconstructed from server-owned states.
export function replayView(m, p, input) {
  const live = { source: { ...p, yaw: input.yaw, pitch: input.pitch }, targets: m.players, rewound: false }
  if (p.bot) return live
  const v = input.view
  if (Number.isInteger(v)) {
    const frame = m.history.find((f) => f.tick === v && m.tick - v <= 12)
    return frame ? { ...live, targets: frame.positions, rewound: true } : live
  }
  if (
    !v ||
    !Number.isInteger(v.start) ||
    !Number.isInteger(v.end) ||
    v.start > v.end ||
    v.end >= m.tick ||
    v.end - v.start > 6 ||
    !Number.isFinite(v.t) ||
    v.t < 0 ||
    v.t > 1 ||
    !Number.isFinite(v.steps) ||
    v.steps < 0 ||
    v.steps > 5 ||
    !Number.isFinite(v.x) ||
    Math.abs(v.x) > 1 ||
    !Number.isFinite(v.z) ||
    Math.abs(v.z) > 1 ||
    !Number.isFinite(v.yaw) ||
    Math.abs(v.yaw) > 1e5 ||
    m.tick - v.end > 12 ||
    m.tick - (v.start + (v.end - v.start) * v.t) > 12
  )
    return live
  const start = m.history.find((f) => f.tick === v.start),
    end = m.history.find((f) => f.tick === v.end)
  if (!start || !end) return live
  const local = end.positions.find((q) => q.id === p.id)
  if (!local || local.dead || local.deaths !== p.deaths) return live
  const source = predictPlayer(
    local,
    { x: v.x, z: v.z, jump: !!v.jump, slide: !!v.slide, dash: !!v.dash, hook: !!v.hook, yaw: v.yaw, pitch: input.pitch },
    v.steps,
  )
  source.yaw = input.yaw
  const targets = end.positions.map((b) =>
    interpolate(
      start.positions.find((a) => a.id === b.id),
      b,
      v.t,
    ),
  )
  return { source, targets, rewound: true }
}

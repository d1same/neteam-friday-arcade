import { clamp } from './world.mjs'
export function sampleInput(d, old) {
  const number = (v, min, max) => (Number.isFinite(v) ? clamp(v, min, max) : 0)
  const sample = {
    x: number(d.x, -1, 1),
    z: number(d.z, -1, 1),
    yaw: number(d.yaw, -1e5, 1e5),
    pitch: number(d.pitch, -1.54, 1.54),
    jump: !!d.jump,
    use: !!d.use,
    reload: !!d.reload,
    hook: !!d.hook,
    charge: !!d.charge,
    cancelCharge: !!d.cancelCharge,
    dash: !!d.dash,
    slide: !!d.slide,
    flare: !!d.flare,
    emote: !!d.emote,
    weapon: Number.isInteger(d.weapon) ? clamp(d.weapon,0,8) : 0,
    fire: !!d.fire,

    view: d.view,
    at: performance.now(),
  }
  // Preserve the click's view even if pointerup and a mouse move
  // arrive before the next simulation tick.
  const tap = old?.tap || (sample.fire && !old?.fire ? { ...sample } : false)
  const hookTap =
    old?.hookTap || (sample.hook && !old?.hook ? { yaw: sample.yaw, pitch: sample.pitch } : false)
  const jumpTap = !sample.cancelCharge && (old?.jumpTap || (sample.jump && !old?.jump))
  const dashTap = !sample.cancelCharge && (old?.dashTap || (sample.dash && !old?.dash))
  return { ...sample, tap, hookTap, jumpTap, dashTap, useTap: old?.useTap || (sample.use && !old?.use) }
}

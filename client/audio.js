let ctx, engine, level
export const config = Object.assign(
  { sound: true, sensitivity: 1, invertY: false, quality: 'High' },
  JSON.parse(localStorage.getItem('settings') || '{}'),
)
export function save() {
  localStorage.setItem('settings', JSON.stringify(config))
}
export function unlock() {
  if (!window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
}
export function tone(from, to, seconds, wave = 'sine', volume = 0.1) {
  if (!ctx || !config.sound) return
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime
  o.type = wave
  o.frequency.value = from
  o.frequency.exponentialRampToValueAtTime(to, t + seconds)
  g.gain.setValueAtTime(0.001, t)
  g.gain.linearRampToValueAtTime(volume, t + 0.007)
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  o.connect(g).connect(ctx.destination)
  o.start()
  o.stop(t + seconds)
}
export function motor(speed, turbo) {
  if (!ctx) return
  if (speed === null || !config.sound) {
    if (engine) {
      engine.stop()
      engine = null
    }
    return
  }
  if (!engine) {
    engine = ctx.createOscillator()
    level = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 430
    engine.type = 'sawtooth'
    engine.connect(filter).connect(level).connect(ctx.destination)
    level.gain.value = 0.025
    engine.start()
  }
  engine.frequency.setTargetAtTime(42 + speed * 1.6 + (speed % 15) * 3, ctx.currentTime, 0.08)
  level.gain.setTargetAtTime(turbo ? 0.067 : 0.031, ctx.currentTime, 0.06)
}

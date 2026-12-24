let ctx: AudioContext | undefined
let out: AudioNode | undefined
let muted = false

const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5]

export function setMuted(value: boolean) {
  muted = value
}

/** Call from a user gesture: browsers keep audio suspended until then. */
export function unlock() {
  if (muted) return
  try {
    if (!ctx) {
      ctx = new AudioContext()
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 2200
      filter.connect(ctx.destination)
      out = filter
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  } catch {
    // No Web Audio: stay silent.
  }
}

function tone(freq: number, delay = 0, length = 0.35, volume = 0.09) {
  if (muted || !ctx || !out || ctx.state !== 'running') return
  const at = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(out)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

export const chime = {
  reveal: () => tone(329.63, 0, 0.5, 0.06),
  update: () => {
    tone(329.63, 0, 0.4, 0.05)
    tone(493.88, 0.07, 0.5, 0.05)
  },
  hit: (n: number) => tone(SCALE[Math.min(n, SCALE.length) - 1] ?? SCALE[0]!),
  miss: () => tone(164.81, 0, 0.3, 0.12),
  win: () => [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.06 + i * 0.07, 0.6, 0.06)),
  fail: () => [261.63, 196].forEach((f, i) => tone(f, i * 0.13, 0.5, 0.08)),
}

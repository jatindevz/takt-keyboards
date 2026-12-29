// Short mechanical transients, generated on a user gesture. No recordings or microphones.
let ctx,
  noise,
  output,
  enabled = false
export function setSound(value) {
  if (!value) {
    enabled = false
    return false
  }
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      output = ctx.createDynamicsCompressor()
      output.threshold.value = -14
      output.connect(ctx.destination)
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.18), ctx.sampleRate)
      const a = noise.getChannelData(0)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    enabled = true
  } catch {
    enabled = false
  }
  return enabled
}
export function strike(which = 0, wide = false) {
  if (!enabled || !ctx) return
  const start = ctx.currentTime
  const scale = (wide ? 0.76 : 1) * (0.975 + Math.random() * 0.05)
  function impact(delay, freq, amount, length, resonance) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.value = freq * scale
    filter.Q.value = resonance
    const t = start + delay
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(amount, t + 0.00065)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    src.connect(filter).connect(gain).connect(output)
    src.start(t, Math.random() * 0.018)
    src.stop(t + length)
  }
  impact(0, [460, 720, 930][which], 1, 0.098, 2.1)
  impact(0.002, [1250, 1780, 3080][which], 0.45, 0.043, 2.2)
  impact(0.008, 315, 0.98, 0.105, 4)
  if (which === 1) impact(0.014, 2440, 0.75, 0.039, 4)
  if (which === 2) {
    impact(0.004, 5150, 0.85, 0.042, 3)
    impact(0.067, 4530, 0.57, 0.026, 2)
  }
  impact(0.077, [860, 1320, 2020][which], 0.62, 0.058, 2.7)
}

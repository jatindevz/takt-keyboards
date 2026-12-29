import { mix, clamp, smooth } from './model.js'

// Critically damp explicit actions such as reset, zoom and layer controls.
export function spring(rate, value = 0) {
  let x = value,
    v = 0
  return {
    get value() {
      return x
    },
    set(next) {
      x = next
      v = 0
      return x
    },
    step(goal, seconds, instant = false) {
      if (instant) return this.set(goal)
      const delta = x - goal,
        e = Math.exp(-rate * seconds),
        s = v + rate * delta
      x = goal + (delta + s * seconds) * e
      v = (v - rate * s * seconds) * e
      if (Math.abs(x - goal) < 0.00023 && Math.abs(v) < 0.003) return this.set(goal)
      return x
    },
  }
}

// An explicit choice belongs only to this storefront. First-time visitors
// inherit their system preference, including whenever the system changes.
export function smoothEnabled(choice, systemReduces) {
  return choice === 'smooth' || (choice !== 'reduced' && !systemReduces)
}

// A visible embedded browser can throttle animation callbacks even when
// the main thread is free. Race a single deadline against the next paint.
// Whichever wins cancels its partner. Nothing runs when the scene rests.
export function renderClock(draw, host = window) {
  let raf = null,
    timer = null,
    last = 0,
    late = false
  function stop() {
    if (raf !== null) host.cancelAnimationFrame(raf)
    if (timer !== null) host.clearTimeout(timer)
    raf = timer = null
  }
  function run(missed) {
    stop()
    if (host.document.hidden) return
    last = host.performance.now()
    late = missed
    draw(last)
  }
  function request() {
    if (raf !== null || host.document.hidden) return
    const delay = late ? Math.max(1, 32 - (host.performance.now() - last)) : 70
    raf = host.requestAnimationFrame(() => run(false))
    timer = host.setTimeout(() => run(true), delay)
  }
  return { request, stop }
}

// Interpolate the actual document position using a monotone cubic. A large
// input gets more time to travel, never a cut. New input replans the single
// current segment without scheduling a scroll or queuing up old animations.
export function scrollTrack() {
  let current = 0,
    goal = 0,
    start = 0,
    velocity = 0,
    slope = 0
  let clock = 0,
    duration = 0,
    previous = null,
    stalled = false
  function set(value) {
    clock = duration = velocity = slope = 0
    previous = null
    stalled = false
    return (current = goal = start = value)
  }
  function step(target, now, instant = false) {
    if (instant) return set(target)
    const elapsed = previous === null ? 16 : now - previous
    // Mask an isolated stall, then keep up with real elapsed time if
    // even the deadline callbacks are repeatedly delayed.
    const continuing = target === goal && current !== goal
    const dt = clamp(elapsed, 0, continuing && stalled ? duration : 60)
    stalled = continuing && (stalled || elapsed > 120)
    previous = now
    if (target !== goal) {
      const remaining = target - current
      if (Math.abs(remaining) < 1e-6) return set(target)
      const size = Math.abs(remaining)
      const change = Math.min(size, Math.abs(target - goal))
      const distance = Math.max(change, size * 0.7)
      duration = 80 + 820 * Math.min(1, distance) + 580 * (1 - Math.exp(-Math.max(0, distance - 1)))
      // Preserve velocity on a continuing gesture. A reversal starts from
      // the pose actually on screen, with no kick in the previous direction.
      slope = clamp((velocity * duration) / remaining, 0, 2.3)
      clock = 0
      start = current
      goal = target
    }
    if (current === goal) return current
    clock += dt
    if (clock >= duration) {
      velocity = 0
      return (current = goal)
    }
    const t = clock / duration,
      u = 1 - t
    const fraction = t * t * (3 - 2 * t) + slope * t * u * u
    velocity = ((goal - start) * (6 * t * u + slope * u * (1 - 3 * t))) / duration
    current = mix(start, goal, fraction)
    return current
  }
  return { set, step }
}

// One screen for the entrance, one stop per layer, then Sound test.
// The same continuous position drives the camera, lighting and captions.
import { product } from './product.js'
export const soundStop = product.layers.length + 1
export function storyAt(position) {
  const q = clamp(position) + clamp(position - (soundStop - 1))
  const layer = clamp(position - 1, 0, soundStop - 2)
  const part = Math.round(layer)
  const base = Math.floor(layer)
  const highlight = base + smooth(layer - base, 0.32, 0.68)
  return { q, part, layer, highlight }
}

export function localAngle(value) {
  return Math.atan2(Math.sin(value), Math.cos(value))
}

export function poses(w, h, m) {
  const a = m
    ? [0.5, 0.464, 0.94, 0.359]
    : [w > 1024 ? 0.662 : 0.674, 0.494, w > 1024 ? 0.626 : 0.607, 0.737]
  const b = m ? [0.5, 0.286, 0.91, 0.346] : [0.318, 0.493, 0.57, 0.711]
  const c = m ? [0.5, 0.435, 0.958, 0.261] : [0.5, 0.49, 0.677, 0.385]
  const d = [0.5, 0.49, 0.924, 0.72]
  const frame = ([x, y, dx, dy], pitch, yaw, roll, explode) => ({
    x: w * x,
    y: h * y,
    width: w * dx,
    height: h * dy,
    pitch,
    yaw,
    roll,
    explode,
  })
  return [
    frame(a, -0.775, -0.1, 0.555, 0),
    frame(b, -1.02, 0.065, -0.3, 1),
    frame(c, -0.145, 0, 0, 0),
    frame(d, -0.55, 0, 0, 0),
    frame(d, -1.04, 0, 0, 1),
  ]
}
const fields = [
  'x',
  'y',
  'width',
  'height',
  'pitch',
  'yaw',
  'roll',
  'explode',
  'unit',
  'offsetX',
  'offsetY',
]
function between(a, b, t) {
  const result = {}
  for (const key of fields) if (a[key] !== undefined) result[key] = mix(a[key], b[key], t)
  return result
}
export function poseAt(frames, progress, zoom = 0, spread = 0, layer = 0) {
  const q = clamp(progress, 0, 2),
    i = q >= 1 ? 1 : 0,
    u = q - i
  const t = smooth(u, 0, 1)
  const arc = Math.sin(Math.PI * t)
  const p = between(frames[i], frames[i + 1], t)
  // Leave enough room for the text at either end of the transition.
  p.x = mix(frames[i].x, frames[i + 1].x, u * u * u * (10 + u * (6 * u - 15)))
  p.pitch -= (i ? 0.085 : 0.13) * arc
  p.yaw += (i ? -0.28 : 0.32) * arc
  p.explode = smooth(q, 0.13, 0.96) * (1 - smooth(q, 1.04, 1.9))
  // Follow the assembly from its top to the case, then ease back into
  // the original overhead typing view. Never swap the model or textures.
  const view = smooth(layer, 0, soundStop - 2)
  p.roll += 0.18 * view * (1 - t)
  p.yaw -= 0.23 * view * (1 - t)
  p.pitch -= 0.12 * Math.sin(Math.PI * view)
  return zoom ? between(p, between(frames[3], frames[4], spread), zoom) : p
}

// A run of slow frames can lower the drawing resolution, without changing
// the canvas, materials or renderer halfway through a gesture.
export function frameMonitor() {
  let count = 0,
    slow = 0
  return (ms, running) => {
    if (!running) {
      slow = 0
      return false
    }
    if (++count <= 1) return false
    slow = Math.max(0, slow + (ms > 150 ? 6 : ms > 65 ? 2 : ms > 42 ? 1 : -2))
    if (slow < 12) return false
    slow = 0
    return true
  }
}

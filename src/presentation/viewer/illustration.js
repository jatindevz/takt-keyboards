// Software 3D path for slow or unavailable WebGL. Project the same scene
// matrices as the GPU, depth-sort rigid parts and shade their visible faces.
// Only the printed key legends use a texture.
import { finishes, switches } from './product.js'
import { clamp, mix } from './model.js'

const colors = new Map()
function channels(hex) {
  if (!colors.has(hex))
    colors.set(
      hex,
      hex
        .slice(1)
        .match(/../g)
        .map((c) => parseInt(c, 16)),
    )
  return colors.get(hex)
}
function tone(hex, light = 1, shine = 0, heat = 0) {
  const c = channels(hex)
  const r = mix(c[0], 255, heat) * light + shine,
    g = mix(c[1], 99, heat) * light + shine,
    b = mix(c[2], 30, heat) * light + shine
  return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')'
}
function polygon(c, pts, color, radius = 0) {
  c.beginPath()
  if (radius) {
    let a = pts[pts.length - 1],
      b = pts[0]
    c.moveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5)
    for (let i = 0; i < pts.length; i++) {
      const next = pts[(i + 1) % pts.length]
      c.arcTo(b.x, b.y, next.x, next.y, radius)
      b = next
    }
  } else {
    c.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
  }
  c.closePath()
  c.fillStyle = color
  c.fill()
}
function gradient(c, a, b, from, to) {
  const g = c.createLinearGradient(a.x, a.y, b.x, b.y)
  g.addColorStop(0, from)
  g.addColorStop(1, to)
  return g
}
function inkMap(source, color, grid) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = grid * 96
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.drawImage(source, 0, 0, canvas.width, canvas.height)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = color
  c.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

export function drawShadow(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  let last = ''
  return ({ corners, unit }, width, height) => {
    const scale = Math.min(0.36, 308 / Math.max(width, height))
    const w = Math.ceil(width * scale),
      h = Math.ceil(height * scale)
    const key =
      corners
        .flat()
        .map((v) => Math.round(v * 3))
        .join(',') +
      '/' +
      w +
      '/' +
      h
    if (last === key) return
    last = key
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.clearRect(0, 0, w, h)
    const offset = w + 80
    // Paint the path offscreen. Only its two soft shadows reach the canvas.
    const outline = corners.map(([x, y]) => ({ x: x * scale - offset, y: y * scale }))
    for (const [x, y, blur, alpha] of [
      [0.61, 1.05, 1.6, 0.26],
      [0.38, 0.67, 0.72, 0.18],
    ]) {
      ctx.shadowOffsetX = offset + x * unit * scale
      ctx.shadowOffsetY = y * unit * scale
      ctx.shadowBlur = Math.max(2, blur * unit * scale)
      ctx.shadowColor = 'rgba(32,27,19,' + alpha + ')'
      polygon(ctx, outline, '#000', unit * scale * 0.14)
    }
  }
}

export function illustration(screen, board, atlas) {
  // Paint the whole assembly in a memory-backed surface. The visible
  // canvas receives one completed frame, never hundreds of partial paths.
  const display = screen.getContext('2d', { alpha: true, desynchronized: true })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true })
  const { keys, grid, dial: knob, depth: rows } = board.layout
  const widthU = board.layout.width,
    extra = rows - 5,
    front = -2.88 - extra / 2
  const inks = [inkMap(atlas, '#22242a', grid), inkMap(atlas, '#f8f8ee', grid)]
  const order = keys.map((key, i) => ({ key, i, depth: 0 }))
  let matrix,
    unit,
    cx,
    cy,
    ratio = 1,
    heat = 0,
    facing = 1,
    light = 1
  const depth = (x, y, z) => matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]
  function point(x, y, z) {
    const scale = (30 * unit) / (30 - depth(x, y, z))
    return {
      x: cx + (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) * scale,
      y: cy - (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) * scale,
    }
  }
  function orient(obj) {
    matrix = obj.matrixWorld.elements
    facing = matrix[10] - matrix[14] / 30
    light = clamp(0.67 - 0.139 * matrix[8] + 0.247 * matrix[9] + 0.24 * matrix[10], 0.54, 1.045)
  }
  function plane(x, y, z, w, d) {
    const a = w * 0.5,
      b = d * 0.5
    return [
      point(x - a, y + b, z),
      point(x + a, y + b, z),
      point(x + a, y - b, z),
      point(x - a, y - b, z),
    ]
  }
  function side(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  }
  function face(x, y, z, w, d, color, radius = 0.035) {
    const p = plane(x, y, z, w, d)
    polygon(ctx, p, color, unit * radius)
    return p
  }
  function block(x, y, z, w, d, h, color, r = 0.055, taper = 0, cap = false) {
    const low = plane(x, y, z, w, d),
      high = plane(x, y, z + h, w - taper, d - taper)
    const rad = r * unit
    const front = side(high[0], high[1], high[2]) >= 0
    const far = front ? low : high,
      near = front ? high : low
    polygon(ctx, far, tone(color, cap ? 0.42 : 0.55, 0, heat), rad)
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4,
        a = high[j],
        b = high[k],
        c = low[k],
        e = low[j]
      if (side(a, e, c) < 0) continue
      const dx = b.x - a.x,
        dy = b.y - a.y
      const f = (0.55 * dx - 0.48 * dy) / (Math.hypot(dx, dy) || 1)
      const lum = 0.69 - 0.23 * f
      const fill = gradient(
        ctx,
        e,
        a,
        tone(color, cap ? 0.35 : lum * 0.78, 2, heat),
        tone(color, lum, cap ? 4 : 13, heat),
      )
      polygon(ctx, [a, e, c, b], fill)
    }
    const level = front ? light : 0.77
    const colorA = tone(color, level, cap ? 6 : 9, heat),
      colorB = tone(color, level * 0.982, cap ? -1 : -3, heat)
    polygon(ctx, near, gradient(ctx, near[0], near[3], colorA, colorB), rad)
    if (front && cap && unit > 17) {
      ctx.strokeStyle = 'rgba(255,255,255,.32)'
      ctx.lineWidth = Math.min(1.1, unit * 0.018)
      ctx.stroke()
    }
    return front ? high : null
  }
  function print(top, index, dark) {
    if (!top) return
    const [a, b, , d] = top
    const u = (b.x - a.x) / 96,
      v = (b.y - a.y) / 96,
      s = (d.x - a.x) / 96,
      t = (d.y - a.y) / 96
    if (u * t - v * s < 0.0007) return
    ctx.setTransform(u * ratio, v * ratio, s * ratio, t * ratio, a.x * ratio, a.y * ratio)
    ctx.drawImage(
      inks[dark ? 1 : 0],
      (index % grid) * 96,
      Math.floor(index / grid) * 96,
      96,
      96,
      0,
      0,
      96,
      96,
    )
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  function dial(color) {
    orient(board.knob)
    const disc = (z) =>
      Array.from({ length: 40 }, (_, j) => {
        const a = (Math.PI * 2 * j) / 40
        return point(Math.cos(a) * 0.447, Math.sin(a) * 0.447, z)
      })
    const high = disc(1.035),
      low = disc(0.565)
    polygon(ctx, low, '#252626')
    for (let i = 0; i < 40; i++) {
      const k = (i + 1) % 40
      if (side(high[i], high[k], low[i]) > 0)
        polygon(ctx, [high[i], high[k], low[k], low[i]], tone(color, i % 2 ? 0.64 : 0.83, 0, heat))
    }
    if (facing > 0) {
      polygon(
        ctx,
        high,
        gradient(ctx, high[5], high[25], tone(color, 1, 22, heat), tone(color, 0.92, 0, heat)),
      )
      face(0, 0.305, 1.04, 0.05, 0.155, '#242328', 0.01)
    }
  }
  function ordered() {
    for (const item of order) item.depth = depth(item.key.x, item.key.y, 0)
    return order.sort((a, b) => a.depth - b.depth)
  }
  function caps(p) {
    const sequence = ordered()
    const knobBehind = knob && depth(knob.x, knob.y, 0) < depth(knob.x - 1, knob.y - 1, 0)
    if (knobBehind) dial(p.accent)
    const base = heat
    for (const { key: k, i } of sequence) {
      const obj = board.buttons[i]
      orient(obj)
      heat = Math.max(base, obj.material.uniforms.flash.value * 0.76)
      const top = block(0, 0, 0.02, k.w - 0.046, 0.954, 0.38, p[k.shade], 0.083, 0.174, true)
      print(top, i, k.shade === 'dark' || (p.id === 'graphite' && k.shade !== 'accent'))
    }
    heat = base
    if (knob && !knobBehind) dial(p.accent)
  }
  function mechanisms(stem) {
    const body = tone('#d4d2c7', 0.82, 0, heat),
      tip = tone(stem, 0.96, 0, heat)
    for (const {
      key: { x, y, w },
    } of ordered()) {
      block(x, y, 0.23, 0.718, 0.708, 0.249, '#dfdcd1', 0.04, 0.13)
      if (facing > 0) {
        face(x, y, 0.49, 0.33, 0.33, '#403b37')
        face(x, y, 0.59, 0.31, 0.12, tip, 0.01)
        face(x, y, 0.6, 0.12, 0.31, tip, 0.01)
        if (w >= 2)
          for (const j of [-1, 1]) face(x + j * (w > 3 ? 2.6 : 0.71), y, 0.44, 0.31, 0.46, body)
      }
    }
    if (knob) block(knob.x, knob.y, 0.28, 0.48, 0.48, 0.29, '#b3b3aa')
  }
  function plate(exploded) {
    block(0, 0, 0.16, widthU + 0.03, 5.06 + extra, 0.12, '#363638')
    if (exploded > 0.015 && facing > 0) {
      for (const k of keys) face(k.x, k.y, 0.29, 0.748, 0.74, '#191a1d', 0.04)
      if (knob) face(knob.x, knob.y, 0.29, 0.78, 0.78, '#191a1d', 0.24)
    }
  }
  function base(p) {
    function shell() {
      block(0, 0, -0.28, widthU + 0.73, 5.75 + extra, 0.39, p.case, 0.15)
      if (facing > 0) {
        face(0, 0, 0.115, widthU + 0.2, 5.19 + extra, tone(p.edge, 0.88, 0, heat), 0.06)
        face(0, 0, 0.14, widthU + 0.06, 5.08 + extra, '#1d1e20', 0.07)
      }
      if (side(point(-8, front, 0), point(-8, front, -0.28), point(8, front, -0.28)) > 0) {
        for (let j = -1; j <= 1; j++) {
          const x = widthU / 2 - 1.12 + j * 0.15
          polygon(
            ctx,
            [
              point(x, front, 0.01),
              point(x + 0.08, front, 0.01),
              point(x + 0.03, front, -0.15),
              point(x - 0.05, front, -0.15),
            ],
            j === 1 ? p.accent : '#434447',
          )
        }
      }
    }
    function underside() {
      block(0, 0, -0.75, widthU + 0.54, 5.55 + extra, 0.45, p.bottom, 0.16)
      if (facing < 0) {
        face(0, 0, -0.78, 6.41, 1.1, p.edge, 0.075)
        for (let j = -1; j <= 1; j++) face(j * 0.32, 0, -0.8, 0.198, 0.62, '#222320')
        for (const x of [0.73 - widthU / 2, widthU / 2 - 0.73])
          for (const y of [-2.13 - extra / 2, 2.13 + extra / 2]) {
            face(x, y, -0.808, 1.12, 0.49, '#242325', 0.1)
            face(x * 0.79, y, -0.78, 0.21, 0.21, '#4f4d4b', 0.1)
          }
      }
    }
    if (facing > 0) {
      underside()
      shell()
    } else {
      shell()
      underside()
    }
  }
  return {
    resize(w, h, scale) {
      ratio = Math.min(scale, 1.45, Math.sqrt(1350000 / (w * h)))
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      screen.width = canvas.width
      screen.height = canvas.height
      display.globalCompositeOperation = 'copy'
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    },
    draw(data, p, selected, switchID) {
      unit = data.unit
      cx = data.cx
      cy = data.cy
      ctx.clearRect(0, 0, canvas.width / ratio, canvas.height / ratio)
      const finish = finishes[selected]
      const layers = board.root.matrixWorld.elements[10] > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3]
      for (const j of layers) {
        orient(board.groups[j])
        heat = 0.23 * p.explode * Math.max(0, 1 - Math.abs((p.highlight ?? -1) - j))
        if (j === 3) base(finish)
        if (j === 2) plate(p.explode)
        if (j === 1) mechanisms(switches[switchID].stem)
        if (j === 0) caps(finish)
      }
      display.drawImage(canvas, 0, 0)
    },
  }
}

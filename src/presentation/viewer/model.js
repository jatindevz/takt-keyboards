import * as T from '../../../public/lib/three.js'
import { RoundedBoxGeometry } from '../../../public/lib/rounded.js'
import { vertexShader, fragmentShader } from './surface.js'
import { finishes, layout as defaultLayout, switches } from './product.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
const rgb = (s) =>
  V(
    ...s
      .slice(1)
      .match(/../g)
      .map((h) => parseInt(h, 16) / 255),
  )
const { sin, cos, PI } = Math
export const mix = (a, b, t) => a + (b - a) * t
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export function smooth(x, a, b) {
  const p = clamp((x - a) / (b - a))
  return p * p * (3 - 2 * p)
}

// Each cast key is a series of rounded contours. The face has a shallow cylindrical dish.
function shell(width) {
  const pos = [],
    uv = [],
    tri = []
  const rings = [
    [0.95, 0.064, 0],
    [0.956, 0.071, 0.03],
    [0.952, 0.078, 0.069],
    [0.83, 0.092, 0.353],
    [0.813, 0.096, 0.39],
    [0.785, 0.098, 0.407],
    [0.744, 0.097, 0.415],
    [0.68, 0.092, 0.416],
    [0.54, 0.079, 0.416],
    [0.38, 0.07, 0.416],
    [0.18, 0.04, 0.416],
    [0.04, 0.014, 0.416],
  ]
  const N = 20
  rings.forEach(([d, r, h], layer) => {
    const w = d + (width - 1) * Math.min(1, d / 0.66)
    for (let i = 0; i < N; i++) {
      const corner = Math.floor(i / 5),
        angle = (corner + (i % 5) / 4) * PI * 0.5
      const x = (corner === 1 || corner === 2 ? -1 : 1) * (w / 2 - r) + r * cos(angle)
      const y = (corner >= 2 ? -1 : 1) * (d / 2 - r) + r * sin(angle)
      const z = h + (0.034 * ((x * x * 4) / (width - 0.18) ** 2) - 0.022) * smooth(h, 0, 0.36)
      pos.push(x, y + 0.034 * h, z)
      uv.push(0.5 + x / (width - 0.24), 0.5 + y / 0.76)
      if (layer) {
        const base = layer * N
        const b = base + i,
          c = base + ((i + 1) % N)
        tri.push(b - N, c - N, c, b - N, c, b)
      }
    }
  })
  const f = (rings.length - 1) * N
  for (let i = 2; i < N; i++) {
    tri.push(f, f + i - 1, f + i, 0, i, i - 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(tri)
  g.computeVertexNormals()
  return g
}

export function legends(surface, font = 'Inter', S = 192, { keys, grid } = defaultLayout) {
  surface.width = surface.height = S * grid
  const ctx = surface.getContext('2d')
  keys.forEach((key, i) => {
    const { label, code, w } = key
    ctx.save()
    ctx.translate(((i % grid) + 0.5) * S, (Math.floor(i / grid) + 0.5) * S)
    ctx.scale(S / 256, S / 256)
    ctx.scale(1 / ((w - 0.24) / 0.76), 1 / (key.h || 1))
    ctx.fillStyle = ctx.strokeStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const text = (s, size, x = 0, y = 0, weight = 630) => {
      ctx.font = weight + ' ' + size + 'px ' + font + ',sans-serif'
      ctx.fillText(s, x, y + 4)
    }
    const line = (points, stroke = 9) => {
      ctx.lineWidth = stroke
      ctx.beginPath()
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.stroke()
    }
    const left = (-(w - 0.24) * 256) / 1.52 + 37
    if (code.startsWith('Arrow')) {
      ctx.rotate(({ Up: 0, Left: -1, Right: 1, Down: 2 }[label] * PI) / 2)
      line(
        [
          [0, 42],
          [0, -42],
        ],
        12,
      )
      line(
        [
          [-36, -6],
          [0, -42],
          [36, -6],
        ],
        12,
      )
    } else if (label === 'Logo') {
      ctx.transform(1, 0, -0.26, 1, 0, 0)
      for (let i = -1; i <= 1; i++) ctx.fillRect(i * 40 - 15, -41, 29, 82)
    } else if (label === 'Space') {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.arc(i * 25, 38, 6, 0, 2 * PI)
        ctx.fill()
      }
    } else if (label === 'Enter') {
      ctx.textAlign = 'left'
      text('Enter', 55, left, 9)
      line([
        [170, -28],
        [170, 16],
        [94, 16],
      ])
      line([
        [115, -5],
        [94, 16],
        [115, 37],
      ])
    } else if (label === 'Backspace') {
      line(
        [
          [35, 0],
          [-35, 0],
        ],
        11,
      )
      line(
        [
          [-4, -32],
          [-36, 0],
          [-4, 32],
        ],
        11,
      )
    } else if (label === 'Shift') {
      line(
        [
          [-36, 0],
          [0, -37],
          [36, 0],
          [17, 0],
          [17, 29],
          [-17, 29],
          [-17, 0],
          [-36, 0],
        ],
        8,
      )
    } else if (label === 'Caps' || label === 'Tab') {
      ctx.textAlign = 'left'
      text(label, 52, left, 4)
    } else if (label.includes(' ')) {
      let [top, bottom] = label.trim().split(/ +/)
      text(top, 56, 0, -47, 590)
      text(bottom, 61, 0, 47, 620)
    } else text(label, label.length === 1 ? 86 : label.length > 3 ? 44 : 54, 0, 1, 620)
    ctx.restore()
  })
  const map = new T.CanvasTexture(surface)
  map.anisotropy = 2
  return map
}

// Repeated parts share a draw call. Keycaps remain independent for ray picking and travel.
function batchHardware(group) {
  const batches = new Map()
  for (const obj of group.children) {
    const tag = obj.material.id + '-' + obj.geometry.id
    if (!batches.has(tag)) batches.set(tag, [])
    batches.get(tag).push(obj)
  }
  for (const list of batches.values()) {
    if (list.length < 3) continue
    const inst = new T.InstancedMesh(list[0].geometry, list[0].material, list.length)
    list.forEach((obj, i) => {
      obj.updateMatrix()
      inst.setMatrixAt(i, obj.matrix)
      group.remove(obj)
    })
    group.add(inst)
  }
}
export function createBoard(atlas, batch = true, layout = defaultLayout) {
  const { keys, depth, grid, dial } = layout
  const widthU = layout.width,
    extra = depth - 5
  const root = new T.Group(),
    base = new T.Group(),
    plate = new T.Group(),
    mechanism = new T.Group(),
    tops = new T.Group()
  root.add(base, plate, mechanism, tops)
  const groups = [tops, mechanism, plate, base],
    materials = [],
    buttons = [],
    stems = [],
    knob = new T.Group()
  const pads = new Map(),
    shapes = new Map(),
    hardware = new Map()
  const value = (v) => ({ value: v }),
    split = value(0),
    mark = groups.map(() => value(0))
  let palette = finishes[0]
  function material(parent, color, finish = 0, cap = -1) {
    const tag = [parent.id, color, finish, cap].join('/')
    if (hardware.has(tag)) return hardware.get(tag)
    const idx = parent === knob ? 0 : groups.indexOf(parent)
    const u = {
      pigment: value(rgb(palette[color] || color)),
      finish: value(finish),
      atlas: value(atlas),
      flash: value(0),
      tile: value(
        new T.Vector4((cap % grid) / grid, 1 - (Math.floor(cap / grid) + 1) / grid, 1 / grid, 1 / grid),
      ),
      ink: value(V(0, 0, 0)),
      split,
      selectPart: mark[idx],
    }
    const mat = new T.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader })
    materials.push({ color, mat, cap })
    hardware.set(tag, mat)
    return mat
  }
  function mesh(parent, g, mat, x, y, z) {
    const m = new T.Mesh(g, mat)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function box(parent, c, x, y, z, w, d, h, r = 0.03, mode = 2, segments = 2) {
    const tag = [w, d, h, r, segments].join('/')
    if (!shapes.has(tag))
      shapes.set(tag, r ? new RoundedBoxGeometry(w, d, h, segments, r) : new T.BoxGeometry(w, d, h))
    return mesh(parent, shapes.get(tag), material(parent, c, mode), x, y, z)
  }
  function round(parent, c, x, y, z, r, h, mode = 2, n = 48) {
    const tag = [r, h, n].join('/')
    if (!shapes.has(tag)) shapes.set(tag, new T.CylinderGeometry(r, r, h, n))
    const obj = mesh(parent, shapes.get(tag), material(parent, c, mode), x, y, z)
    obj.rotation.x = PI * 0.5
    return obj
  }
  // Machined two-piece wedge with a shadow gap, isolation mat and underside.
  box(base, 'bottom', 0, 0, -0.51, widthU + 0.5, 5.52 + extra, 0.48, 0.218, 2, 5)
  box(base, '#393937', 0, 0, -0.277, widthU + 0.54, 5.56 + extra, 0.084, 0.042, 0)
  box(base, 'case', 0, 0, -0.075, widthU + 0.73, 5.75 + extra, 0.37, 0.172, 5, 6)
  box(base, 'edge', 0, 0, 0.105, widthU + 0.13, 5.14 + extra, 0.057, 0.027, 0)
  box(base, '#181a1b', 0, 0, 0.135, widthU + 0.083, 5.092 + extra, 0.055, 0.023, 0)
  box(base, '#26282a', 0, 0, -0.756, 6.5, 1.17, 0.04, 0.018)
  box(base, 'edge', 0, 0, -0.777, 6.36, 1.05, 0.028, 0.012)
  for (let i = -1; i <= 1; i++)
    box(base, '#232424', i * 0.32, 0, -0.795, 0.2, 0.62, 0.014, 0.006, 0).rotation.z = 0.26
  for (const x of [0.73 - widthU / 2, widthU / 2 - 0.73])
    for (const y of [-2.13 - extra / 2, 2.13 + extra / 2]) {
      box(base, '#292a2b', x, y, -0.763, 1.12, 0.49, 0.107, 0.05, 0)
      round(base, '#4c4b4c', x * 0.79, y, -0.76, 0.103, 0.033)
      round(base, '#191919', x * 0.79, y, -0.78, 0.052, 0.02, 0, 6)
    }
  box(base, '#171a19', -6.5, 2.881 + extra / 2, -0.08, 0.65, 0.03, 0.207, 0.014, 0)
  box(base, 'edge', -6.5, 2.9 + extra / 2, -0.08, 0.45, 0.022, 0.068, 0.011)
  for (let k = -1; k <= 1; k++)
    box(
      base,
      k === 1 ? 'accent' : '#555453',
      widthU / 2 - 1.13 + k * 0.133,
      -2.875 - extra / 2,
      -0.064,
      0.086,
      0.012,
      0.17,
      0.006,
      0,
    ).rotation.y = 0.28
  // Gasket tabs, circuit board, plate, socket housings and cross stems.
  box(plate, '#224840', 0, 0, 0.173, widthU + 0.01, 5.01 + extra, 0.065, 0.028, 0)
  box(plate, '#424447', 0, 0, 0.245, widthU + 0.01, 5.02 + extra, 0.092, 0.045)
  for (const y of [-1, 1])
    for (let i = -3; i <= 3; i++)
      box(
        plate,
        '#222326',
        (i * (widthU - 2.68)) / 6,
        y * (2.51 + extra / 2),
        0.219,
        0.89,
        0.15,
        0.136,
        0.039,
        0,
        1,
      )
  keys.forEach((k, i) => {
    const { x, y, w, shade } = k
    box(plate, '#191b1c', x, y, 0.296, 0.745, 0.74, 0.04, 0.02, 0, 1)
    box(mechanism, '#b3b2a9', x, y, 0.307, 0.706, 0.68, 0.22, 0.053, 3, 1)
    box(mechanism, '#f1eee1', x, y, 0.445, 0.556, 0.539, 0.125, 0.052, 3, 2)
    box(mechanism, '#413e35', x, y, 0.511, 0.315, 0.315, 0.038, 0, 0)
    stems.push(box(mechanism, switches[0].stem, x, y, 0.586, 0.28, 0.097, 0.194, 0.01, 3, 1))
    box(mechanism, switches[0].stem, x, y, 0.587, 0.098, 0.279, 0.195, 0.01, 3, 1)
    if (w >= 2)
      for (const s of [-1, 1]) {
        const dx = s * (w > 3 ? 2.61 : 0.72)
        box(mechanism, '#252627', x + dx, y, 0.404, 0.28, 0.58, 0.39, 0.04, 0, 1)
        box(mechanism, '#777772', x + dx, y, 0.613, 0.18, 0.2, 0.12, 0.03, 2, 1)
      }
    if (!pads.has(w)) pads.set(w, shell(w))
    const key = mesh(tops, pads.get(w), material(tops, shade, 1, i), x, y, 0.517)
    if (k.h) key.scale.y = k.h
    key.rotation.x = [-0.096, -0.05, 0.015, 0.072, 0.109][Math.max(0, k.row - (depth > 5 ? 1 : 0))]
    key.userData = { index: i, code: k.code }
    buttons.push(key)
  })
  if (dial) {
    knob.position.set(dial.x, dial.y, 0)
    tops.add(knob)
    round(plate, '#1e1e1e', dial.x, dial.y, 0.344, 0.483, 0.178)
    round(mechanism, '#a9a799', dial.x, dial.y, 0.49, 0.252, 0.31)
    round(knob, '#302e29', 0, 0, 0.591, 0.44, 0.113)
    round(knob, 'accent', 0, 0, 0.802, 0.442, 0.4, 4, 120)
    round(knob, 'accent', 0, 0, 1.002, 0.428, 0.031, 2, 96)
    round(knob, 'accent', 0, 0, 1.024, 0.405, 0.018, 2, 96)
    box(knob, '#252622', 0, 0.311, 1.036, 0.041, 0.141, 0.015, 0.007, 0)
  }
  if (batch) {
    batchHardware(mechanism)
    batchHardware(plate)
    batchHardware(base)
  }
  groups.forEach((layer, index) => (layer.renderOrder = index))
  function color(id) {
    palette = finishes[id]
    materials.forEach(({ color, mat, cap }) => {
      if (palette[color]) mat.uniforms.pigment.value.copy(rgb(palette[color]))
      if (cap >= 0) {
        const ink = color === 'dark' ? palette.light : color === 'accent' ? '#241b14' : palette.ink
        mat.uniforms.ink.value.copy(rgb(ink))
      }
    })
  }
  function changeSwitch(id) {
    stems[0].material.uniforms.pigment.value.copy(rgb(switches[id].stem))
  }
  function arrange(amount, highlight = -1) {
    split.value = amount
    const heights = layout.spacing
    // The caps lift first. The plate and case follow along the same axis.
    // The path is reversible and both ends keep the exact fitted spacing.
    const lead = amount * (1 - amount)
    const phase = [0.84, 0.18, -0.04, 0.72]
    groups.forEach((g, i) => {
      g.position.z = heights[i] * amount + phase[i] * lead
      mark[i].value = amount * Math.max(0, 1 - Math.abs(highlight - i))
    })
  }
  color(0)
  return { root, layout, buttons, groups, knob, color, changeSwitch, arrange }
}

const vertical = V(0, 1, 0)
function projectBounds(board, pose) {
  const { root, groups } = board
  const { pitch, yaw, roll, explode } = pose
  board.arrange(explode, pose.highlight)
  root.rotation.set(pitch, yaw, roll, 'XYZ')
  if (pose.spin) root.rotateOnWorldAxis(vertical, pose.spin)
  root.updateMatrixWorld(true)
  const raw = (v) => {
    v.applyMatrix4(root.matrixWorld)
    const f = 30 / (30 - v.z)
    return [v.x * f, -v.y * f]
  }
  const bounds = []
  for (const i of [0, 3])
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of i ? [0.11, -0.72] : [0.51, 0.96]) {
          const a = board.layout.width / 2 + (i ? 0.36 : 0),
            b = board.layout.depth / 2 + (i ? 0.375 : 0)
          bounds.push(raw(V(x * a, y * b, groups[i].position.z + z)))
        }
  const X = bounds.map((p) => p[0]),
    Y = bounds.map((p) => p[1]),
    left = Math.min(...X),
    right = Math.max(...X),
    top = Math.min(...Y),
    bottom = Math.max(...Y)
  return { left, right, top, bottom, raw }
}

// Frame only at the resting poses. Re-fitting the camera to the bounding
// box on every drag makes the keyboard grow as it turns edge-on.
export function framePose(board, pose) {
  const { left, right, top, bottom } = projectBounds(board, pose)
  const unit = Math.min(pose.width / (right - left), pose.height / (bottom - top))
  return { ...pose, unit, offsetX: (-unit * (left + right)) / 2, offsetY: (-unit * (top + bottom)) / 2 }
}

// Keep the lens fixed for ordinary rotations. Ease the framing only at
// the viewport edges when a steep tilt would push a corner off screen.
function lower(a, b, r) {
  const weight = Math.max(0, 1 - Math.abs(a - b) / r)
  return Math.min(a, b) - 0.25 * r * weight * weight
}
function limit(value, min, max, range) {
  return lower(-lower(-value, -min, range), max, range)
}
export function orient(board, camera, width, height, pose) {
  const { left, right, top, bottom, raw } = projectBounds(board, pose)
  const fitted = Math.min(pose.width / (right - left), pose.height / (bottom - top))
  const desired = pose.unit ?? fitted
  const safe = Math.min((0.972 * width) / (right - left), (0.84 * height) / (bottom - top))
  const unit = lower(desired, safe, desired * 0.036)
  const cx = limit(
    pose.x + (pose.offsetX ?? (-unit * (left + right)) / 2),
    0.012 * width - left * unit,
    0.988 * width - right * unit,
    0.02 * width,
  )
  const cy = limit(
    pose.y + (pose.offsetY ?? (-unit * (top + bottom)) / 2),
    0.069 * height - top * unit,
    0.931 * height - bottom * unit,
    0.038 * height,
  )
  camera.position.set(0, 0, 30)
  camera.updateMatrixWorld(true)
  camera.fov = (Math.atan((height * 0.5) / (30 * unit)) * 360) / Math.PI
  camera.aspect = width / height
  camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height)
  camera.updateProjectionMatrix()
  const project = (v) => {
    const [x, y] = raw(v)
    return [x * unit + cx, y * unit + cy]
  }
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) =>
    project(
      V(
        (board.layout.width / 2 + 0.05) * x,
        (board.layout.depth / 2 + 0.13) * y,
        board.groups[3].position.z - 0.7,
      ),
    ),
  )
  return {
    corners,
    unit,
    cx,
    cy,
    box: [
      cx + (unit * (left + right)) / 2,
      cy + (unit * (top + bottom)) / 2,
      (right - left) * unit,
      (bottom - top) * unit,
    ],
  }
}

// Keep the original mesh objects for precise hit tests, but draw matching
// cap shapes together. Only the matrices and glow of pressed caps change.
export function batchCaps(board) {
  const batches = new Map()
  for (const [i, key] of board.buttons.entries()) {
    const id = key.geometry.id + '/' + board.layout.keys[i].shade
    if (!batches.has(id)) batches.set(id, [])
    batches.get(id).push(key)
  }
  const parts = []
  for (const list of batches.values()) {
    const { geometry, material } = list[0]
    const g = geometry.clone()
    const instances = new T.InstancedMesh(g, material, list.length)
    const tile = new T.InstancedBufferAttribute(new Float32Array(list.length * 3), 3)
    g.setAttribute('legend', tile)
    material.defines = { KEYS: 1 }
    for (const [j, obj] of list.entries()) {
      obj.visible = false
      obj.updateMatrix()
      instances.setMatrixAt(j, obj.matrix)
      const tileUV = obj.material.uniforms.tile.value
      tile.setXYZ(j, tileUV.x, tileUV.y, 0)
      parts[obj.userData.index] = { instances, tile, obj, j }
    }
    instances.frustumCulled = false
    board.groups[0].add(instances)
  }
  return (i) => {
    const { instances, tile, obj, j } = parts[i]
    obj.updateMatrix()
    instances.setMatrixAt(j, obj.matrix)
    instances.instanceMatrix.needsUpdate = true
    tile.setZ(j, obj.material.uniforms.flash.value)
    tile.needsUpdate = true
  }
}

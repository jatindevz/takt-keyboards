import { motionPreference } from '../../infrastructure/storage.js'
// Loaded only when the shopper explicitly opens the 3D dialog.
import * as T from '../../../public/lib/three.js'
import { createBoard, orient, legends, batchCaps, framePose, clamp } from './model.js'
import { renderClock, spring, smoothEnabled } from './motion.js'
import { illustration } from './illustration.js'

export function preview(mount, color, stem, signal) {
  const atlas = legends(document.createElement('canvas'))
  const board = createBoard(atlas),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.01, 150)
  board.color(color)
  board.changeSwitch(stem)
  scene.add(board.root)
  const split = document.querySelector('#split'),
    reset = document.querySelector('#reset-angle')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const pref = motionPreference.read()
  const pitch = spring(28, -0.68),
    spin = spring(28),
    lift = spring(12)
  let tilt = pitch.value,
    angle = 0,
    open = 0,
    drag,
    last = 0,
    w,
    h,
    dpr,
    pose
  let canvas = document.createElement('canvas'),
    gpu,
    cpu
  mount.replaceChildren(canvas)
  const { request, stop } = renderClock(draw)
  const observer = new ResizeObserver(resize)
  signal.addEventListener(
    'abort',
    () => {
      stop()
      observer.disconnect()
      board.root.traverse((o) => {
        o.material?.dispose()
        o.geometry?.dispose()
        if (o.isInstancedMesh) o.dispose()
      })
      atlas.dispose()
      gpu?.dispose()
      gpu?.forceContextLoss()
    },
    { once: true },
  )
  function fallback() {
    gpu?.dispose()
    gpu = null
    canvas = document.createElement('canvas')
    mount.replaceChildren(canvas)
    cpu = illustration(canvas, board, atlas.image)
    resize()
  }
  function resize() {
    w = mount.clientWidth
    h = mount.clientHeight
    if (!w || !h) return
    dpr = Math.min(devicePixelRatio, 1.8, 2000 / Math.max(w, h))
    if (cpu) cpu.resize(w, h, dpr)
    else gpu.setDrawingBufferSize(w, h, dpr)
    pose = framePose(board, {
      x: w / 2,
      y: h / 2,
      width: w * 0.91,
      height: h * 0.87,
      pitch: -0.68,
      yaw: -0.04,
      roll: 0.235,
      explode: 0,
    })
    request()
  }
  function draw(now) {
    if (!pose || signal.aborted || !w || !h) return
    const dt = Math.min((now - last) * 0.001, 0.045),
      instant = !smoothEnabled(pref, reduce.matches)
    last = now
    const p = {
      ...pose,
      pitch: pitch.step(tilt, dt, instant),
      spin: spin.step(angle, dt, instant),
      explode: lift.step(open, dt, instant),
    }
    const data = orient(board, camera, w, h, p)
    if (!cpu) {
      try {
        gpu.render(scene, camera)
      } catch {
        fallback()
      }
    }
    cpu?.draw(data, p, color, stem)
    if (p.pitch !== tilt || p.spin !== angle || p.explode !== open) request()
  }
  try {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!gl) fallback()
    else {
      gpu = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
      gpu.debug.onShaderError = () => {
        throw Error('Shader unavailable')
      }
      canvas.addEventListener(
        'webglcontextlost',
        () => {
          if (!cpu) fallback()
        },
        { signal },
      )
      batchCaps(board)
    }
  } catch {
    fallback()
  }
  resize()
  draw(performance.now())
  observer.observe(mount)
  document.addEventListener('visibilitychange', request, { signal })
  const listen = (node, type, f) => node.addEventListener(type, f, { signal })
  function home() {
    tilt = -0.68
    angle = 0
    spin.set(spin.value - Math.round(spin.value / (Math.PI * 2)) * Math.PI * 2)
    request()
  }
  function labels() {
    split.textContent = open ? 'Assemble' : 'Separate layers'
    split.setAttribute('aria-pressed', String(!!open))
  }
  labels()
  listen(split, 'click', () => {
    open = 1 - open
    labels()
    tilt = open ? -1.08 : -0.68
    request()
  })
  listen(reset, 'click', home)
  listen(mount, 'pointerdown', (e) => {
    if (!e.isPrimary) return
    mount.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, angle, tilt }
  })
  listen(mount, 'pointermove', (e) => {
    if (!drag || !mount.hasPointerCapture(e.pointerId)) return
    angle = drag.angle + ((e.clientX - drag.x) * 5) / w
    tilt = clamp(drag.tilt + ((e.clientY - drag.y) * 3) / h, -1.54, 1.54)
    request()
  })
  listen(mount, 'lostpointercapture', () => {
    drag = null
  })
  listen(mount, 'keydown', (e) => {
    if (e.key === 'Home') {
      home()
      e.preventDefault()
      return
    }
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    angle += e.key === 'ArrowRight' ? 0.25 : e.key === 'ArrowLeft' ? -0.25 : 0
    tilt = clamp(tilt + (e.key === 'ArrowUp' ? -0.22 : e.key === 'ArrowDown' ? 0.22 : 0), -1.54, 1.54)
    request()
  })
  mount.focus({ preventScroll: true })
}

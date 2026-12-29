import { motionPreference } from '../../infrastructure/storage.js'
import * as T from '../../../public/lib/three.js'
import { createBoard, orient, legends, mix, clamp, smooth, batchCaps, framePose } from './model.js'
import { poster as posterPath } from '../../domain/catalog.js'
import { finishes, keys, product } from './product.js'

const $ = (s) => document.querySelector(s)
const PI = Math.PI
const num = (x) => Math.round(x * 10) / 10
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const palette = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16))
const blend = (a, b, t) => a.map((v, i) => Math.round(mix(v, b[i], t)))
import {
  renderClock,
  poses,
  poseAt,
  spring,
  scrollTrack,
  localAngle,
  frameMonitor,
  smoothEnabled,
  storyAt,
  soundStop,
} from './motion.js'
import { illustration, drawShadow } from './illustration.js'

export function showroom({ onKey, onDial, onChapter, onMotion, selected = 0, switchID = 0 }) {
  const stage = $('#stage'),
    viewer = $('#viewer'),
    poster = $('#poster')
  const reset = $('#reset-view'),
    expand = $('#expand-view'),
    explode = $('#explode')
  const motion = $('#motion')
  let choice = motionPreference.read(),
    animated = false,
    quality = 1
  const url = new URL(location.href)
  if (url.searchParams.get('motion') === 'smooth') choice = 'smooth'
  function syncMotion() {
    animated = smoothEnabled(choice, reduce.matches)
    document.documentElement.dataset.motion = animated ? 'smooth' : 'reduced'
    motion.setAttribute('aria-checked', String(animated))
    motion.title = animated ? 'Switch to reduced motion' : 'Enable smooth motion'
    need()
  }
  motion.onclick = () => {
    choice = animated ? 'reduced' : 'smooth'
    motionPreference.write(choice)
    if (url.searchParams.has('motion')) {
      const here = new URL(location.href)
      here.searchParams.delete('motion')
      try {
        history.replaceState(history.state, '', here)
      } catch {}
    }
    syncMotion()
    onMotion(animated)
  }
  const panels = [$('.first'), $('.inside'), $('.sound')]
  const parts = Array.from(document.querySelectorAll('#parts li'))
  let canvas = $('#render'),
    atlas,
    drawCPU,
    updateCap,
    frames
  const shadow = drawShadow($('#shade')),
    monitor = frameMonitor(),
    drawer = $('#drawer'),
    hint = $('.hint'),
    scrollLabel = $('#scroll span'),
    studio = $('.studio')
  const travel = scrollTrack(),
    zoom = spring(15),
    lift = spring(15),
    pitch = spring(25),
    yaw = spring(25)
  let w,
    h,
    m,
    focus = false,
    spread = 0,
    spreadGoal = 0,
    chapter = -1,
    live = true,
    q = 0,
    target = 0
  let cursor = 0,
    layer = 0,
    highlight = 0,
    stalls = 0
  let model,
    renderer,
    scene,
    camera,
    ray,
    hitObjects = []
  let part = 0,
    rotX = 0,
    rotY = 0,
    pointer = null,
    turnStart = 0,
    turnDirection = 0
  let dirty = true,
    previous = 0,
    animating = false,
    pageTop = 0
  let turnOrigin = 0,
    turnAmount = 1,
    sectionHeight = 1
  let wantedX = 0,
    wantedY = 0,
    pressed = new Map(),
    resizeRatio = 1
  const codeMap = new Map(keys.map((k, i) => [k.code, i]))
  const { request, stop } = renderClock(frame)
  const need = () => {
    dirty = true
    request()
  }
  function beginTurn() {
    rotX = wantedX = pitch.set(rotX * turnAmount)
    rotY = wantedY = yaw.set(localAngle(rotY * turnAmount))
    turnAmount = 1
    turnOrigin = cursor
  }
  function resetAngles() {
    beginTurn()
    wantedX = wantedY = 0
    request()
  }
  function keyPress(code) {
    const idx = codeMap.get(code)
    if (idx === undefined) return
    pressed.set(idx, performance.now())
    onKey(keys[idx].w > 1.4)
    request()
  }
  function panel(which) {
    if (chapter === which) return
    chapter = which
    document.body.classList.toggle('dark', which === 2 && !focus)
    document.body.classList.toggle('scrolled', which === 3 && !focus)
    onChapter(which)
  }
  function seek(value) {
    cursor = value
    const step = storyAt(cursor)
    q = step.q
    layer = step.layer
    highlight = step.highlight
    if (part !== step.part) {
      parts[part].removeAttribute('aria-current')
      part = step.part
      parts[part].setAttribute('aria-current', 'step')
    }
  }
  function position() {
    if (focus) return
    pageTop = Math.max(0, window.scrollY / sectionHeight)
    target = clamp(pageTop, 0, soundStop)
    live = pageTop < soundStop + 0.995
    if (!animated || !live) seek(travel.set(target))
    need()
  }
  // Reserve space for the longest caption so the heading stays pinned
  // while the rows expand. Measure only on layout or font changes.
  function fitParts() {
    if (focus) return
    const headers = parts.reduce(
      (sum, item) => sum + item.querySelector('h3').getBoundingClientRect().height + 1,
      1,
    )
    const caption = Math.max(...parts.map((item) => item.querySelector('p').scrollHeight))
    $('#parts').style.minHeight = Math.ceil(headers + caption) + 'px'
  }
  function resize(force = false) {
    // Mobile address-bar changes can emit resize every frame while the
    // actual sticky stage remains the same size. Keep its buffers intact.
    if (
      force !== true &&
      stage.clientWidth === w &&
      stage.clientHeight === h &&
      resizeRatio === pixelRatio()
    )
      return
    w = stage.clientWidth
    h = stage.clientHeight
    sectionHeight = stage.getBoundingClientRect().height || h
    m = w / h <= 1.1 || w <= 680
    fitParts()
    frames = poses(w, h, m).map((p) => (model ? framePose(model, p) : p))
    resizeRatio = pixelRatio()
    if (drawCPU) drawCPU.resize(w, h, resizeRatio)
    else if (renderer) {
      renderer.setDrawingBufferSize(w, h, resizeRatio)
    }
    position()
    need()
  }
  function pixelRatio() {
    return (
      Math.min(1.65, devicePixelRatio, 2260 / Math.max(w, h), Math.sqrt(2180000 / (w * h))) * quality
    )
  }
  function showPoster() {
    const panel = Math.max(0, Math.min(2, chapter)),
      p = frames[panel]
    const src = posterPath(product, finishes[selected])
    if (poster.getAttribute('src') !== src) poster.src = src
    const ratio = 0.7073
    poster.style.left = p.x + 'px'
    poster.style.top = p.y + 'px'
    poster.style.width = Math.min(p.width, p.height / ratio) + 'px'
    viewer.style.cssText = 'left:0;top:0;width:0;height:0'
  }
  function nextStop() {
    return q < (m ? 0.73 : 0.835) ? 1 : q < 1.76 ? part + 2 : soundStop + 1
  }
  function ui() {
    const page = focus ? 0 : pageTop >= soundStop + 0.5 ? 3 : Math.round(q)
    panel(page)
    const next = nextStop()
    const label =
      next > soundStop
        ? 'View specs'
        : next === soundStop
          ? 'Sound test'
          : next > 1
            ? 'Next layer'
            : 'Scroll to explore'
    if (scrollLabel.textContent !== label) scrollLabel.textContent = label
    const section = q < 1 ? smooth(q, 0.13, 0.85) : smooth(q, 1.12, 1.85)
    const paper = palette(finishes[selected].background),
      orange = palette('#fa692d'),
      black = palette('#1b1c1c')
    const bg = focus ? paper : q < 1 ? blend(paper, orange, section) : blend(orange, black, section)
    stage.style.backgroundColor = 'rgb(' + bg.join(',') + ')'
    studio.style.opacity = focus ? 1 : 1 - smooth(q, 0.1, 0.9)
    const wide = ['translateY(-50%)', 'translateY(-50%)', '']
    // A visitor can rest at any point. Finish the text fade independently
    // of scroll so that a partially transparent panel cannot sit on the keys.
    const readable = [
      q <= (m ? 0.32 : 0.2),
      q >= (m ? 0.73 : 0.835) && q <= (m ? 1.34 : 1.23),
      q >= 1.76,
    ]
    panels.forEach((el, i) => {
      const show = readable[i] && !focus
      if (el.inert === show) el.inert = !show
      el.style.opacity = show ? '1' : '0'
      el.style.visibility = show ? 'visible' : 'hidden'
      const a = show ? 0 : i === 0 ? -1 : 1
      el.style.transform =
        (m ? '' : wide[i]) + ' translate3d(' + (m ? 0 : a * 2) + 'vw,' + (m ? a * 1.4 : 0) + 'svh,0)'
    })
    hint.style.visibility = !focus && q > 1.66 ? 'hidden' : 'visible'
    hint.classList.toggle('scroll-hint', m && readable[1] && !focus)
  }
  function paint(p, now) {
    if (!renderer) {
      showPoster()
      return
    }
    for (const [i, at] of pressed) {
      const k = model.buttons[i],
        fraction = clamp((now - at) / 240)
      const dip = (1 - smooth(fraction, 0.18, 0.63)) * smooth(fraction, -0.09, 0.15)
      k.position.z = 0.517 - 0.165 * dip
      k.material.uniforms.flash.value = 1 - smooth(fraction, 0.27, 1)
      updateCap?.(i)
      if (fraction >= 1) pressed.delete(i)
    }
    p.highlight = focus ? -1 : highlight
    const data = orient(model, camera, w, h, p)
    const [cx, cy, bw, bh] = data.box
    const margin = Math.min(26, 0.03 * w)
    const bounds =
      'left:' +
      num(cx - bw * 0.5 - margin) +
      'px;top:' +
      num(cy - bh * 0.5 - margin) +
      'px;width:' +
      num(bw + margin * 2) +
      'px;height:' +
      num(bh + margin * 2) +
      'px;'
    if (bounds !== lastBounds) {
      viewer.style.cssText = bounds
      lastBounds = bounds
    }
    shadow(data, w, h)
    if (drawCPU) drawCPU.draw(data, p, selected, switchID)
    else {
      renderer.render(scene, camera)
    }
  }
  let lastBounds = ''
  function frame(now) {
    if (document.hidden || !live || drawer.open) {
      if (!live) panel(3)
      animating = false
      previous = 0
      return
    }
    const elapsed = previous ? now - previous : 16
    // A single late frame is harmless. Repeated quarter-second GPU stalls
    // require the lightweight 3D path, retaining the current model and pose.
    stalls = animating && elapsed > 240 ? stalls + 1 : 0
    if (renderer && !drawCPU && stalls >= 3) software()
    else if (renderer && !drawCPU && quality > 0.74 && monitor(elapsed, animating)) {
      quality = Math.max(0.74, quality * 0.84)
      resizeRatio = pixelRatio()
      renderer.setDrawingBufferSize(w, h, resizeRatio)
    }
    const dt = animating ? clamp(elapsed, 1, 46) / 1000 : 0.016
    previous = now
    const instant = !animated
    const before = cursor
    seek(travel.step(target, now, instant))
    // Leave a hand-set angle alone during small page adjustments. As the
    // visitor moves on, blend it out by distance, never on a timer.
    if (pointer) turnOrigin = cursor
    else turnAmount = Math.min(turnAmount, 1 - smooth(Math.abs(cursor - turnOrigin), 0.045, 0.62))
    if (pointer) {
      const follow = instant ? 1 : 1 - Math.exp(-dt / 0.012)
      rotX = pitch.set(Math.abs(rotX - wantedX) < 0.0003 ? wantedX : mix(rotX, wantedX, follow))
      rotY = yaw.set(Math.abs(rotY - wantedY) < 0.0003 ? wantedY : mix(rotY, wantedY, follow))
    } else {
      rotX = pitch.step(wantedX, dt, instant)
      rotY = yaw.step(wantedY, dt, instant)
    }
    const zoomed = zoom.step(focus ? 1 : 0, dt, instant)
    spread = lift.step(spreadGoal, dt, instant)
    const changed = cursor !== before
    if (dirty || changed) ui()
    dirty = false
    const p = poseAt(frames, q, zoomed, spread, layer)
    p.spin = rotY * turnAmount
    p.pitch += rotX * turnAmount
    if (turnDirection) {
      let amt = smooth(now - turnStart, 0, 420)
      model.knob.rotation.z = turnDirection * (1 - amt)
      if (amt >= 1) turnDirection = 0
    }
    paint(p, now)
    reset.hidden = !((Math.abs(wantedX) + Math.abs(wantedY)) * turnAmount > 0.011)
    animating = !!(
      cursor !== target ||
      rotX !== wantedX ||
      rotY !== wantedY ||
      spread !== spreadGoal ||
      zoomed !== (focus ? 1 : 0) ||
      pressed.size ||
      turnDirection
    )
    if (animating) request()
  }
  function navigate(i) {
    goToStop([0, 1, soundStop, soundStop + 1][i])
  }
  function goToStop(stop) {
    if (focus) enlarge(false)
    resetAngles()
    const y = stop > soundStop ? $('#specs').offsetTop : stop * sectionHeight
    // The stage stays pinned for the three 3D chapters. Drive their
    // animation once, without stacking a browser tween on the camera.
    const crossesSpecs = stop > soundStop || pageTop > soundStop + 0.01
    window.scrollTo({ top: y, behavior: animated && crossesSpecs ? 'smooth' : 'instant' })
    if (!crossesSpecs) position()
  }
  function enlarge(open) {
    focus = open
    document.body.classList.toggle('focus', open)
    $('#focus-controls').hidden = !open
    expand.setAttribute('aria-pressed', String(open))
    expand.title = open ? 'Close expanded view' : 'Expand 3D view'
    expand.setAttribute('aria-label', expand.title)
    expand.querySelector('use').setAttribute('href', open ? '#x' : '#expand')
    $('#specs').inert = $('footer').inert = open
    if (open) {
      spread = spreadGoal = chapter === 1 ? 1 : 0
      lift.set(spread)
    }
    explode.querySelector('span').textContent = spread ? 'Assemble' : 'Separate layers'
    chapter = -1
    panels.forEach((el) => (el.inert = true))
    resetAngles()
    resize()
    need()
    if (!open) fitParts()
  }
  expand.onclick = () => enlarge(!focus)
  explode.onclick = () => {
    spreadGoal = 1 - spreadGoal
    explode.querySelector('span').textContent = spreadGoal ? 'Assemble' : 'Separate layers'
    need()
  }
  reset.onclick = resetAngles
  $('#scroll').onclick = (e) => {
    const dest = nextStop()
    if (e.detail && dest <= soundStop) viewer.focus({ preventScroll: true })
    goToStop(dest)
  }
  viewer.addEventListener('pointerdown', (e) => {
    if (!model || e.button !== 0 || !e.isPrimary) return
    e.preventDefault()
    viewer.focus({ preventScroll: true })
    beginTurn()
    pointer = {
      x: e.clientX,
      y: e.clientY,
      a: rotX,
      b: rotY,
      id: e.pointerId,
      moved: false,
      touch: e.pointerType === 'touch' && !focus,
    }
    viewer.setPointerCapture(e.pointerId)
  })
  viewer.addEventListener('pointermove', (e) => {
    if (!pointer || pointer.id !== e.pointerId) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    if (pointer.touch && !pointer.moved && Math.abs(dy) > Math.abs(dx)) return
    if (Math.hypot(dx, dy) > 4) pointer.moved = true
    if (!pointer.moved) return
    const rate = (2 * PI) / Math.max(420, Math.min(w * 0.89, h * 1.28))
    wantedX = pointer.touch ? pointer.a : clamp(pointer.a + dy * rate * 0.59, -PI * 0.49, PI * 0.64)
    wantedY = pointer.b + dx * rate
    request()
  })
  function endTurn() {
    pointer = null
    rotX = pitch.set(wantedX)
    rotY = wantedY = yaw.set(localAngle(wantedY))
    request()
  }
  viewer.onpointercancel = viewer.onlostpointercapture = (e) => {
    if (pointer?.id === e.pointerId) endTurn()
  }
  viewer.addEventListener('pointerup', (e) => {
    if (!pointer || pointer.id !== e.pointerId) return
    const isTap = !pointer.moved
    endTurn()
    if (!isTap || !model) return
    const bounds = stage.getBoundingClientRect()
    ray.setFromCamera(
      { x: ((e.clientX - bounds.left) / w) * 2 - 1, y: 1 - ((e.clientY - bounds.top) / h) * 2 },
      camera,
    )
    const hit = ray.intersectObjects(hitObjects, false)[0]
    if (!hit) return
    const obj = hit.object
    if (obj.parent === model.knob) {
      turnStart = performance.now()
      turnDirection = -1.25
      onDial()
      need()
      return
    }
    if (obj.userData.code) keyPress(obj.userData.code)
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && focus) {
      enlarge(false)
      return
    }
    if (e.target.closest('select, input, textarea')) return
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.defaultPrevented ||
      !live ||
      chapter === 3 ||
      $('#drawer').open ||
      $('#header').classList.contains('menu')
    )
      return
    if (!focus && (e.key === 'PageDown' || e.key === 'PageUp')) return
    if (
      e.target === viewer &&
      ['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Home'].includes(e.key)
    ) {
      e.preventDefault()
      if (e.key === 'Home') resetAngles()
      else {
        if (turnAmount < 1) beginTurn()
        wantedY += e.key === 'ArrowRight' ? 0.2 : e.key === 'ArrowLeft' ? -0.2 : 0
        wantedX = clamp(
          wantedX + (e.key === 'ArrowUp' ? -0.17 : e.key === 'ArrowDown' ? 0.17 : 0),
          -PI * 0.49,
          PI * 0.64,
        )
      }
      need()
      return
    }
    if (e.target.closest('button,input,textarea,select') && ['Space', 'Enter'].includes(e.code)) return
    if (e.target.closest('a') && e.code === 'Enter') return
    if (
      (e.target === viewer || chapter === 2 || focus) &&
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.code)
    )
      e.preventDefault()
    if (!e.repeat && renderer) keyPress(e.code)
  })
  function fail() {
    renderer = null
    model = null
    drawCPU = null
    stage.classList.remove('loaded')
    stage.classList.add('inactive-view')
    viewer.tabIndex = -1
    reset.hidden = expand.hidden = motion.hidden = true
    pressed.clear()
    turnDirection = 0
    $('.hint').hidden = true
    $('.small').textContent = 'Select a switch to hear its simulated sound.'
    if (focus) enlarge(false)
    need()
  }
  function software() {
    if (drawCPU) return
    const old = renderer
    const previousCanvas = canvas
    canvas = canvas.cloneNode(false)
    previousCanvas.replaceWith(canvas)
    drawCPU = illustration(canvas, model, atlas.image)
    renderer = drawCPU
    drawCPU.resize(w, h, resizeRatio)
    updateCap = null
    old?.dispose?.()
  }
  async function startup() {
    try {
      await document.fonts.load('620 48px Inter').catch(() => {})
      atlas = legends(document.createElement('canvas'))
      model = createBoard(atlas)
      model.color(selected)
      model.changeSwitch(switchID)
      scene = new T.Scene()
      scene.add(model.root)
      camera = new T.PerspectiveCamera(32, 1, 0.01, 150)
      ray = new T.Raycaster()
      model.root.traverse((o) => {
        if (o.isMesh) hitObjects.push(o)
      })
      try {
        const gl = canvas.getContext('webgl2', {
          alpha: true,
          antialias: true,
          powerPreference: 'default',
        })
        if (!gl) software()
        else {
          renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
          renderer.debug.onShaderError = () => {
            throw Error('Unable to render materials')
          }
          updateCap = batchCaps(model)
          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            if (!drawCPU && model) {
              software()
              need()
            }
          })
        }
      } catch {
        software()
      }
      resize(true)
      const started = performance.now()
      try {
        paint(poseAt(frames, q, 0, 0, layer), started)
      } catch {
        software()
        paint(poseAt(frames, q, 0, 0, layer), started)
      }
      stage.classList.add('loaded')
      need()
    } catch (e) {
      console.warn('Using keyboard stills.', e.message)
      fail()
    }
  }
  window.addEventListener('resize', resize)
  window.addEventListener('scroll', position, { passive: true })
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : need()))
  $('#drawer').addEventListener('close', need)
  window.addEventListener('pagehide', (event) => {
    stop()
    if (event.persisted) return
    model?.root.traverse((obj) => {
      obj.geometry?.dispose()
      obj.material?.dispose()
      if (obj.isInstancedMesh) obj.dispose()
    })
    atlas?.dispose()
    renderer?.dispose?.()
  })
  window.addEventListener('pageshow', (ev) => {
    if (ev.persisted) {
      position()
      need()
    }
  })
  reduce.addEventListener('change', syncMotion)
  motionPreference.subscribe((value) => {
    choice = value
    syncMotion()
  })
  syncMotion()
  resize()
  seek(travel.set(target))
  need()
  startup()
  return {
    navigate,
    resetAngles,
    finish(i) {
      selected = i
      model?.color(i)
      need()
    },
    stem(i) {
      switchID = i
      model?.changeSwitch(i)
      need()
    },
    preview() {
      if (model) keyPress('KeyK')
      else onKey(false)
    },
  }
}

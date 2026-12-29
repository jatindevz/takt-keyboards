import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../public/lib/three.js'
import { createBoard, orient, framePose, batchCaps } from '../../src/presentation/viewer/model.js'
import {
  renderClock,
  spring,
  scrollTrack,
  localAngle,
  poses,
  poseAt,
  frameMonitor,
  smoothEnabled,
  storyAt,
  soundStop,
} from '../../src/presentation/viewer/motion.js'

test('Angle transitions agree at 30, 60 and 120 Hz', () => {
  const samples = [30, 60, 120].map((rate) => {
    const s = spring(16)
    let prev = 0
    for (let i = 0; i < rate / 3; i++) {
      const v = s.step(1, 1 / rate)
      assert.ok(v >= prev && v <= 1)
      prev = v
    }
    assert.equal(s.step(0, 0.01, true), 0)
    return prev
  })
  for (const a of samples)
    for (const b of samples) {
      assert.ok(Math.abs(a - b) < 1e-8)
    }
})
test('Large and small scrolls draw intermediate poses and land exactly at 30 to 144 Hz', () => {
  for (const rate of [30, 60, 90, 120, 144]) {
    for (const goal of [
      0.01,
      0.043,
      0.146,
      0.32,
      0.425,
      0.468,
      0.493,
      0.55,
      0.685,
      0.987,
      1,
      1.12,
      1.46,
      1.95,
      2,
      soundStop,
    ]) {
      const follow = scrollTrack()
      let prev = 0,
        poses = 0
      for (let frame = 0; frame <= rate * 1.6; frame++) {
        const q = follow.step(goal, (1000 * frame) / rate)
        assert.ok(q >= prev && q <= goal)
        if (q !== prev) poses++
        prev = q
      }
      assert.equal(prev, goal)
      assert.ok(poses > 1)
      if (goal >= 1) assert.ok(poses >= rate * 0.8)
      assert.equal(follow.step(goal, 12000), goal)
    }
  }
})
test('An interrupted scroll reverses in place and a long stall cannot skip the animation', () => {
  const f = scrollTrack()
  f.set(0.8)
  f.step(0.96, 10)
  const peak = f.step(0.96, 42)
  assert.ok(peak > 0.8 && peak < 0.96)
  let prev = f.step(0.76, 53)
  assert.ok(prev < peak)
  for (let ms = 69; ms < 400; ms += 16) {
    const q = f.step(0.76, ms)
    assert.ok(q >= 0.76 && q <= prev)
    prev = q
  }
  assert.equal(f.step(0.76, 7000), 0.76)
  assert.equal(f.step(0.99, 7032, true), 0.99)
  const next = f.step(2, 7052)
  assert.ok(next > 0.99 && next < 2)
  assert.ok(f.step(2, 17052) < 2)
})
test('A local choice overrides the default from the OS in both directions', () => {
  for (const system of [true, false]) {
    assert.equal(smoothEnabled(null, system), !system)
    assert.equal(smoothEnabled('smooth', system), true)
    assert.equal(smoothEnabled('reduced', system), false)
  }
})
test('Inside follows all four parts in both directions and rests on one until the next scroll', () => {
  const f = scrollTrack()
  const frames = poses(1280, 720, false)
  let now = 0
  for (const [from, to] of [
    [0, soundStop],
    [soundStop, 0],
  ]) {
    f.set(from)
    const order = []
    for (let i = 0; i < 100; i++) {
      const current = f.step(to, (now += 16))
      const { part, q, layer, highlight } = storyAt(current)
      if (q !== 1) continue
      if (order.at(-1) !== part) order.push(part)
      assert.equal(Math.round(highlight), part)
      assert.equal(poseAt(frames, q, 0, 0, layer).explode, 1)
    }
    assert.deepEqual(order, from ? [3, 2, 1, 0] : [0, 1, 2, 3])
  }
  for (let step = 1; step <= 4; step++) {
    const expected = { q: 1, part: step - 1, layer: step - 1, highlight: step - 1 }
    f.set(step)
    assert.deepEqual(storyAt(f.step(step, (now += 20000))), expected)
    assert.deepEqual(storyAt(f.step(step, (now += 20000))), expected)
  }
  assert.equal(storyAt(soundStop).q, 2)
})
test('Continuous trackpad gestures retain the latest target and never run on by themselves', () => {
  const f = scrollTrack()
  let previous = 0
  for (let i = 0; i < 80; i++) {
    const goal = i / 20
    const q = f.step(goal, 16 * i)
    assert.ok(q >= previous && q <= goal)
    previous = q
  }
  for (let i = 80; i < 180; i++) previous = f.step(3.95, 16 * i)
  assert.equal(previous, 3.95)
  assert.equal(f.step(3.95, 9500), 3.95)
  assert.equal(f.step(0.5, 9516, true), 0.5)
})
test('Releasing a multi-turn drag preserves the angle without rewinding revolutions', () => {
  for (let i = -10; i <= 10; i++) {
    const angle = localAngle(i * Math.PI * 2 + 0.2)
    assert.ok(Math.abs(angle - 0.2) < 1e-12)
  }
})
test('No jump in camera scale or clipping between sections and during a full turn', () => {
  const board = createBoard(null),
    cam = new T.PerspectiveCamera(32, 1, 0.01, 150)
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [940, 717],
    [1440, 900],
    [1920, 1080],
    [2390, 960],
    [860, 370],
  ]) {
    const frames = poses(w, h, w / h <= 1.1 || w <= 680).map((p) => framePose(board, p))
    const check = (p) => {
      const result = orient(board, cam, w, h, p)
      const [x, y, width, height] = result.box
      assert.ok(Math.min(x - width / 2, y - height / 2, w - x - width / 2, h - y - height / 2) >= 0)
      return result.unit
    }
    for (let j = 0; j <= 72; j++) {
      const u = j / 72
      check(poseAt(frames, u * 2))
      const { q, layer, highlight } = storyAt(u * soundStop)
      check({ ...poseAt(frames, q, 0, 0, layer), highlight })
      check(poseAt(frames, 1, 1, u))
      for (const f of frames) {
        const scale = check({ ...f, spin: 2 * Math.PI * u })
        assert.ok(scale <= f.unit + 1e-6)
        if (w === 940 && f === frames[0]) assert.ok(Math.abs(scale - f.unit) < 0.001)
        check({ ...f, spin: 2 * Math.PI * u, pitch: f.pitch + 0.7 })
      }
    }
  }
})
test('Batched keycaps can be pressed independently and are still pickable', () => {
  const b = createBoard(null),
    cam = new T.PerspectiveCamera(32, 1, 0.01, 150)
  const sync = batchCaps(b)
  const batches = b.groups[0].children.filter((o) => o.isInstancedMesh)
  assert.ok(batches.length <= 14)
  assert.equal(
    batches.reduce((n, o) => n + o.count, 0),
    67,
  )
  const idx = 24
  b.buttons[idx].position.z = 0.35
  b.buttons[idx].material.uniforms.flash.value = 0.76
  sync(idx)
  const all = batches.flatMap((obj) =>
    Array.from({ length: obj.count }, (_, j) => {
      const m = new T.Matrix4()
      obj.getMatrixAt(j, m)
      return { z: m.elements[14], light: obj.geometry.attributes.legend.getZ(j) }
    }),
  )
  assert.equal(all.filter((v) => v.light > 0.75 && v.z < 0.36).length, 1)
  const f = framePose(b, poses(960, 720, false)[2])
  orient(b, cam, 960, 720, f)
  const ray = new T.Raycaster()
  for (const cap of b.buttons) {
    const point = cap.localToWorld(new T.Vector3(0, 0, 0.39)).project(cam)
    ray.setFromCamera(point, cam)
    assert.equal(ray.intersectObjects(b.buttons, false)[0].object.userData.code, cap.userData.code)
  }
})
test('Isolated stalls and inactive tabs do not trigger a renderer change', () => {
  const check = frameMonitor()
  for (const ms of [300, 16, 220, 16, 16, 16, 16, 16, 16, 16]) assert.equal(check(ms, true), false)
  assert.equal(check(4000, false), false)
  assert.equal(check(400, true), false)
  assert.equal(check(400, true), true)
})

test('Visible tabs with throttled animation callbacks finish on time and stop cleanly', () => {
  for (const interval of [16.67, 33, 1000]) {
    const pending = new Map()
    let now = 0,
      id = 0,
      frames = 0,
      position = 0
    function later(callback, after) {
      pending.set(++id, { callback, time: now + after })
      return id
    }
    const host = {
      document: { hidden: false },
      performance: { now: () => now },
      requestAnimationFrame: (fn) => later(fn, interval),
      cancelAnimationFrame: (id) => pending.delete(id),
      setTimeout: later,
      clearTimeout: (id) => pending.delete(id),
    }
    const track = scrollTrack()
    const driver = renderClock((time) => {
      position = track.step(1, time)
      frames++
      if (position !== 1) driver.request()
    }, host)
    driver.request()
    driver.request()
    while (pending.size) {
      assert.equal(pending.size, 2)
      const [key, next] = Array.from(pending).sort((a, b) => a[1].time - b[1].time)[0]
      pending.delete(key)
      now = next.time
      next.callback()
      assert.ok(now < 1100)
    }
    assert.equal(position, 1)
    assert.ok(frames >= 24)
    host.document.hidden = true
    driver.request()
    assert.equal(pending.size, 0)
  }
})

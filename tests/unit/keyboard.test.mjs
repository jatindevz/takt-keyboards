import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from '../../public/lib/three.js'
import { createBoard, orient } from '../../src/presentation/viewer/model.js'
import { finishes, switches, keys, money, price } from '../../src/presentation/viewer/product.js'
import { normalize } from '../../src/domain/line-items.js'

test('The ANSI model has 67 independent key codes and room for the dial', () => {
  assert.equal(keys.length, 67)
  assert.equal(new Set(keys.map((k) => k.code)).size, 67)
  for (let i = 0; i < 5; i++) {
    const row = keys.filter((k) => k.row === i)
    let x = -8
    for (const key of row) {
      assert.equal(key.x - key.w / 2, x)
      x += key.w
    }
    assert.equal(x, i === 0 ? 7 : 8)
  }
})

test('All keycaps and the knob can be picked in the sound view', () => {
  const model = createBoard(null)
  const camera = new T.PerspectiveCamera(32, 1, 0.01, 150)
  orient(model, camera, 1200, 800, {
    x: 600,
    y: 392,
    width: 811,
    height: 308,
    pitch: -0.145,
    yaw: 0,
    roll: 0,
    explode: 0,
  })
  const meshes = []
  model.root.traverse((obj) => {
    if (obj.isMesh) meshes.push(obj)
  })
  const ray = new T.Raycaster()
  const pick = (p) => {
    const screen = p.project(camera)
    assert.ok(Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1)
    ray.setFromCamera(screen, camera)
    return ray.intersectObjects(meshes, false)[0]?.object
  }
  assert.equal(model.buttons.length, keys.length)
  for (const [i, obj] of model.buttons.entries()) {
    const hit = pick(obj.localToWorld(new T.Vector3(0, 0, 0.39)))
    assert.equal(hit?.userData.code, keys[i].code)
  }
  assert.equal(pick(model.knob.localToWorld(new T.Vector3(0, 0, 1.02)))?.parent?.id, model.knob.id)
})

test('The assembly separates in order and fits phone and desktop cameras', () => {
  const board = createBoard(null)
  const camera = new T.PerspectiveCamera(32, 1, 0.01, 150)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [940, 717],
    [1440, 900],
    [1920, 1080],
  ]) {
    const mobile = width / height < 1.1
    for (let i = 0; i <= 20; i++) {
      const t = i / 20
      const view = {
        pitch: -0.775 - 0.245 * t,
        yaw: 0.8 * Math.sin(t * Math.PI),
        roll: 0.555 - 0.855 * t,
        explode: t,
        x: width * (mobile ? 0.5 : 0.66 - 0.34 * t),
        y: height * (mobile ? 0.464 - 0.178 * t : 0.49),
        width: width * (mobile ? 0.94 : 0.61),
        height: height * (mobile ? 0.35 : 0.73),
      }
      const {
        box: [x, y, w, h],
      } = orient(board, camera, width, height, view)
      assert.ok(x >= w / 2 && y >= h / 2 && x + w / 2 <= width && y + h / 2 <= height)
      const levels = board.groups.map((g) => g.position.z)
      if (t) assert.ok(levels.every((z, j) => j === 0 || z < levels[j - 1]))
      else assert.ok(levels.every((z) => z === 0))
    }
  }
})

test('Each finish ships with all three fallback renders and supports each switch', async () => {
  const board = createBoard(null)
  for (const [i, f] of finishes.entries()) {
    board.color(i)
    for (const j of switches.keys()) board.changeSwitch(j)
    for (const step of ['front', 'inside', 'test']) {
      const bytes = await readFile(
        new URL('../../public/media/' + f.id + '-' + step + '.webp', import.meta.url),
      )
      assert.equal(bytes.subarray(8, 12).toString(), 'WEBP')
      assert.ok(bytes.length > 5000)
    }
  }
})

test('Bag keeps distinct configurations, merges duplicates and validates stored data', () => {
  const matcha = { finish: 2, style: 1, n: 1 }
  const clicky = { ...matcha, style: 2 }
  assert.deepEqual(normalize([matcha, clicky, matcha]), [
    { sku: 'K65-SAGE-TACTILE', n: 2 },
    { sku: 'K65-SAGE-CLICKY', n: 1 },
  ])
  assert.deepEqual(
    normalize([
      { ...matcha, n: -2 },
      { ...matcha, n: 1.3 },
      { ...matcha, finish: '2' },
      null,
      { ...matcha, style: 4 },
    ]),
    [],
  )
  assert.equal(normalize([{ ...matcha, n: 700 }])[0].n, 99)
  assert.equal(money(2 * price), '₹25,980')
})

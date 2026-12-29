import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../dist/lib/three.js'
import { createBoard, orient, framePose, batchCaps } from '../../dist/model.js'
import { layouts } from '../../dist/layouts.js'
import {
  boards,
  inventory,
  configuration,
  productLink,
  variants,
  poster,
  gallery,
} from '../../dist/catalog.js'
import { normalize, subtotal } from '../../dist/line-items.js'
import { statSync, readFileSync, existsSync } from 'node:fs'

test('All 72 build links round-trip, with 12 available K65 options and two sold-out K75 builds', () => {
  assert.equal(variants.length, 72)
  assert.equal(variants.filter((v) => v.board.id === 'k65' && v.available).length, 12)
  assert.equal(variants.filter((v) => !v.available).length, 2)
  for (const v of variants) {
    const url = new URL(productLink(v), 'https://shop.example')
    assert.equal(
      configuration(v.board, url.searchParams.get('finish'), url.searchParams.get('switch')).sku,
      v.sku,
    )
    assert.ok(statSync('dist' + url.pathname + 'index.html').size > 1000)
    assert.ok(statSync('dist' + poster(v.board, v.finish)).size > 1000)
  }
  for (const v of inventory.values()) {
    assert.equal(new Set(gallery(v.board, v.finish).map((x) => x[1])).size, 4)
    for (const [, src] of gallery(v.board, v.finish))
      assert.equal(
        readFileSync('dist' + src)
          .subarray(8, 12)
          .toString(),
        'WEBP',
      )
    assert.ok(statSync('dist' + v.image).size > 1000)
    assert.ok(Number.isSafeInteger(v.price) && v.price > 0)
  }
})
test('All layouts fit and every key is individually pickable', () => {
  for (const b of boards) {
    const l = layouts[b.id]
    const model = createBoard(null, true, l),
      cam = new T.PerspectiveCamera(32, 1, 0.01, 150)
    assert.equal(new Set(l.keys.map((k) => k.code)).size, b.count)
    assert.equal(model.buttons.length, b.count)
    assert.equal(l.keys.filter((k) => /^F\d+$/.test(k.code)).length, b.fn ? 12 : 0)
    batchCaps(model)
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [1280, 720],
    ]) {
      const p = framePose(model, {
        x: width / 2,
        y: height / 2,
        width: 0.95 * width,
        height: 0.55 * height,
        pitch: -0.145,
        yaw: 0,
        roll: 0,
        explode: 0,
      })
      orient(model, cam, width, height, p)
      const ray = new T.Raycaster()
      for (const obj of model.buttons) {
        const point = obj.localToWorld(new T.Vector3(0, 0, 0.39)).project(cam)
        assert.ok(Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1)
        ray.setFromCamera(point, cam)
        assert.equal(ray.intersectObjects(model.buttons, false)[0]?.object, obj)
      }
    }
  }
})
test('Old bag migration, storage reload and mixed price calculation', () => {
  const all = variants.slice(0, 12).map((v, i) => ({ finish: Math.floor(i / 3), style: i % 3, n: 1 }))
  assert.deepEqual(
    normalize(all).map((x) => x.sku),
    variants.slice(0, 12).map((v) => v.sku),
  )
  const items = normalize([all[0], { sku: 'K75-GRAPHITE-LINEAR', n: 1 }, { sku: 'SW-TACTILE', n: 2 }])
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(items))), items)
  assert.equal(items.length, 2)
  assert.equal(subtotal(items), 2898000)
  assert.equal(subtotal(normalize([{ sku: 'K100-SAGE-TACTILE', n: 3 }])), 5997000)
})
test('The store module graph contains no renderer or layout dependency', () => {
  const seen = new Set()
  function walk(name) {
    if (seen.has(name)) return
    seen.add(name)
    const s = readFileSync('dist/' + name, 'utf8')
    for (const [, id] of s.matchAll(/from ['"]\.\/([^?'"]+)/g)) walk(id)
  }
  walk('store.js')
  assert.deepEqual([...seen].sort(), [
    'bag-panel.js',
    'bag.js',
    'catalog.js',
    'collection.js',
    'detail.js',
    'line-items.js',
    'sound.js',
    'storage.js',
    'store.js',
  ])
})
test('Only keyboards are sold and each model URL opens a product page', () => {
  assert.equal(boards.length, 6)
  assert.equal(inventory.size, variants.length)
  assert.ok(!existsSync('dist/switches/index.html') && !existsSync('dist/accessories/index.html'))
  const page = (path) => readFileSync('dist/' + path + 'index.html', 'utf8')
  assert.match(page(''), /id="story"/)
  for (const dir of ['', 'bag/', 'keyboards/'])
    assert.doesNotMatch(page(dir), /href="\/(switches|accessories)/)
  for (const b of boards) {
    const html = page('keyboards/' + b.id + '/')
    assert.match(html, new RegExp('data-board="' + b.id + '"'))
    assert.match(html, /id="buy-now"/)
    assert.match(html, /id="add-product"/)
    assert.match(html, /id="preview"/)
    assert.doesNotMatch(html, /href="\/(switches|accessories)|id="story"|src="\/app.js|three\.js/)
  }
})
test('Keys fit the chassis with no overlapping keys or dials', () => {
  for (const b of boards) {
    const { width, depth, keys, dial } = layouts[b.id]
    assert.equal(!!dial, !!b.dial)
    assert.equal(
      keys.some((k) => k.code === 'Numpad0'),
      !!b.pad,
    )
    const all = dial ? [...keys, { ...dial, w: 1, code: 'Dial' }] : keys
    all.forEach((k, i) => {
      const h = k.h || 1
      assert.ok(
        Math.abs(k.x) + k.w / 2 <= width / 2 + 0.001 && Math.abs(k.y) + h / 2 <= depth / 2 + 0.001,
        b.name + ' ' + k.code,
      )
      for (const j of all.slice(i + 1))
        assert.ok(
          Math.abs(k.x - j.x) >= (k.w + j.w) / 2 - 0.001 ||
            Math.abs(k.y - j.y) >= (h + (j.h || 1)) / 2 - 0.001,
          b.name + ' ' + k.code + ' ' + j.code,
        )
    })
  }
})

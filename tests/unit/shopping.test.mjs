import test from 'node:test'
import assert from 'node:assert/strict'
import { boards, configuration, inventory } from '../../src/domain/catalog.js'
import { createBag } from '../../src/application/bag.js'
import { filterBuilds, matchingBuild } from '../../src/application/collection.js'

function memory(initial) {
  let data = initial
  return {
    read: () => structuredClone(data),
    write: (items) => {
      data = structuredClone(items)
    },
  }
}

test('A saved bag migrates and retains exact builds through edits and review', () => {
  const store = memory([{ finish: 2, style: 1, n: 1 }])
  const bag = createBag(store)
  const sku = 'K96-SAGE-TACTILE'
  assert.equal(bag.add(sku, 2), true)
  assert.equal(bag.add('K75-BLUE-CLICKY'), false)
  assert.equal(bag.add('SW-CLICKY'), false)
  assert.equal(bag.add(sku, 1.5), false)
  assert.equal(bag.snapshot().total, 1299000 + 2 * inventory.get(sku).price)
  assert.deepEqual(bag.snapshot(), createBag(store).snapshot())
  bag.change(1, 'less')
  bag.change(0, 'remove')
  bag.change(0, 'less')
  assert.deepEqual(bag.snapshot().items, [{ sku, n: 1 }])
  bag.confirm()
  assert.equal(bag.snapshot().count, 1)
  bag.review()
  bag.change(0, 'more')
  assert.equal(bag.snapshot().count, 1)
  bag.confirm()
  assert.equal(bag.snapshot().step, 2)
  assert.equal(createBag(store).snapshot().count, 0)
})

test('A sold-out build cannot advance to checkout or increase in quantity', () => {
  const bag = createBag(memory([{ sku: 'K75-SAGE-CLICKY', n: 1 }]))
  bag.change(0, 'more')
  bag.review()
  bag.confirm()
  const state = bag.snapshot()
  assert.equal(state.blocked, true)
  assert.equal(state.step, 0)
  assert.equal(state.count, 1)
})

test('Filters, price ordering and availability keep one build per keyboard', () => {
  const choices = boards.map((b) => configuration(b))
  const low = filterBuilds(choices, { budget: 'low', sort: 'asc' })
  assert.deepEqual(
    low.map((v) => v.name),
    ['K60', 'K65'],
  )
  assert.equal(filterBuilds(choices, { layout: '100%', stock: 'yes' })[0].name, 'K100')
  assert.equal(filterBuilds(choices, { sort: 'desc' })[0].name, 'K100')
  const unavailable = choices.map((v) => matchingBuild(v, false)).filter(Boolean)
  assert.equal(unavailable.length, 1)
  assert.equal(unavailable[0].name, 'K75')
  const replacement = matchingBuild(unavailable[0], true)
  assert.equal(replacement.available, true)
  assert.equal(replacement.finish.id, unavailable[0].finish.id)
  assert.equal(choices[0].name, 'K65')
})

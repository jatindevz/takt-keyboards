import { inventory } from '../domain/catalog.js'
import { normalize, subtotal } from '../domain/line-items.js'

// A storage adapter supplies read() and write(). Nothing here requires a browser.
export function createBag(storage) {
  let items = normalize(storage.read())
  let step = 0
  const blocked = () => items.some((i) => !inventory.get(i.sku).available)
  const save = () => storage.write(items)
  save()
  return {
    snapshot() {
      return {
        items: items.map((i) => ({ ...i })),
        step,
        blocked: blocked(),
        total: subtotal(items),
        count: items.reduce((sum, i) => sum + i.n, 0),
      }
    },
    reload() {
      items = normalize(storage.read())
      step = 0
    },
    add(sku, n = 1) {
      if (!inventory.get(sku)?.available || !Number.isSafeInteger(n) || n < 1) return false
      items = normalize([...items, { sku, n }])
      step = 0
      save()
      return true
    },
    change(index, action) {
      const row = items[index]
      if (step !== 0 || !row) return
      if (action === 'remove') items.splice(index, 1)
      else if (action === 'more' && row.n < 99 && inventory.get(row.sku).available) row.n++
      else if (action === 'less' && row.n > 1) row.n--
      else return
      save()
    },
    edit() {
      step = 0
    },
    review() {
      if (items.length && !blocked()) step = 1
    },
    confirm() {
      if (step !== 1 || blocked() || !items.length) return
      items = []
      step = 2
      save()
    },
  }
}

import { inventory } from './catalog.js'
export function normalize(data) {
  const result = new Map()
  if (!Array.isArray(data)) return []
  for (const row of data) {
    if (!Number.isSafeInteger(row?.n) || row.n < 1) continue
    let sku = row.sku
    if (!sku && Number.isInteger(row.finish) && Number.isInteger(row.style)) {
      const color = ['CHALK', 'GRAPHITE', 'SAGE', 'BLUE'][row.finish],
        stem = ['LINEAR', 'TACTILE', 'CLICKY'][row.style]
      sku = 'K65-' + color + '-' + stem
    }
    if (inventory.has(sku)) result.set(sku, Math.min((result.get(sku) || 0) + row.n, 99))
  }
  return Array.from(result, ([sku, n]) => ({ sku, n }))
}
export const subtotal = (items) =>
  items.reduce((sum, { sku, n }) => sum + inventory.get(sku).price * n, 0)

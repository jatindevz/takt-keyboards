import { boards, finishes, switches, money, specifications } from '../../domain/catalog.js'
import { layouts } from '../../domain/layouts.js'
export { finishes, switches, money }
export const product =
  boards.find((b) => globalThis.location?.pathname?.includes('/keyboards/' + b.id)) || boards[0]
export const layout = layouts[product.id]
export const keys = layout.keys
export const price = product.price
export const specs = specifications(product)

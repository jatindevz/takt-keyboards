import { variants } from '../domain/catalog.js'

export function matchingBuild(choice, available) {
  if (choice.available === available) return choice
  const options = variants.filter((v) => v.board.id === choice.board.id && v.available === available)
  return options.find((v) => v.finish === choice.finish) || options[0]
}

export function filterBuilds(choices, { layout, budget, stock, sort } = {}) {
  const matches = choices.filter(
    (v) =>
      (!layout || v.board.size === layout) &&
      (!budget || (budget === 'low' ? v.price < 1500000 : v.price >= 1500000)) &&
      (!stock || (stock === 'yes' ? v.available : !v.available)),
  )
  if (sort === 'asc' || sort === 'desc')
    matches.sort((a, b) => (sort === 'asc' ? 1 : -1) * (a.price - b.price))
  return matches
}

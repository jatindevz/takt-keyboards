import { filterBuilds, matchingBuild } from '../../application/collection.js'
import {
  boards,
  boardById,
  configuration,
  finishes,
  switches,
  productLink,
  money,
  inventory,
} from '../../domain/catalog.js'
import { menu, wireBag } from '../components/bag-panel.js'
import { detailPage } from './detail.js'
const $ = (s) => document.querySelector(s)
const page = document.body.dataset.page,
  closeMenu = menu(),
  add = wireBag(null, closeMenu)
const url = new URL(location.href),
  params = url.searchParams
const svg = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>'
const select = (name, title, values, current) =>
  '<select name="' +
  name +
  '" aria-label="' +
  title +
  '">' +
  values
    .map(
      ([id, name]) =>
        '<option value="' + id + '" ' + (current === id ? 'selected' : '') + '>' + name + '</option>',
    )
    .join('') +
  '</select>'
const save = (key, value) => {
  if (value) params.set(key, value)
  else params.delete(key)
  history.replaceState(history.state, '', url)
}
const current = document.querySelector('[data-board]')?.dataset.board
const chosen = (b) =>
  b.id === current
    ? configuration(
        b,
        new URLSearchParams(location.search).get('finish'),
        new URLSearchParams(location.search).get('switch'),
      )
    : configuration(b, params.get(b.id), params.get(b.id + '-switch'))
function matchStock() {
  const stock = params.get('stock')
  if (!stock) return
  for (const b of boards) {
    const v = chosen(b)
    if (v.available === (stock === 'yes')) continue
    const match = matchingBuild(v, stock === 'yes')
    if (match) {
      save(b.id, match.finish.id)
      save(b.id + '-switch', match.switch.id)
    }
  }
}
function editBuild(id, value) {
  save(id, value)
  const stock = params.get('stock')
  if (stock && chosen(boardById(id.split('-')[0])).available !== (stock === 'yes')) {
    save('stock', '')
    document.getElementsByName('stock')[0].value = ''
  }
}
function card(v) {
  const b = v.board,
    path = productLink(v)
  const swatches = finishes
    .map(
      (f) =>
        '<button data-color="' +
        f.id +
        '" title="' +
        f.name +
        '" aria-label="' +
        b.name +
        ' ' +
        f.name +
        '" aria-pressed="' +
        (f === v.finish) +
        '" style="--sw:' +
        f.case +
        '"></button>',
    )
    .join('')
  return (
    '<article data-id="' +
    b.id +
    '"><a class="product-link" href="' +
    path +
    '" aria-label="View ' +
    b.name +
    ' ' +
    b.title +
    '">' +
    '<div class="photo" style="background:' +
    v.finish.background +
    '"><span>' +
    b.size +
    ' · ' +
    b.count +
    ' keys</span><img width="1080" height="600" src="' +
    v.image +
    '" alt="' +
    v.finish.name +
    ' ' +
    b.name +
    '"><span class="explore">View product ' +
    arrow +
    '</span></div>' +
    '<div class="between name"><h2>' +
    b.name +
    ' <span>' +
    b.title +
    '</span></h2><strong>' +
    money(v.price) +
    '</strong></div><p>' +
    b.benefit +
    '</p></a>' +
    '<div class="choices"><div class="swatches">' +
    swatches +
    '</div><span>' +
    v.finish.name +
    '</span></div>' +
    '<div class="configure">' +
    select(
      b.id + '-switch',
      b.name + ' switch',
      switches.map((s) => [s.id, s.name]),
      v.switch.id,
    ) +
    '<button class="buy" data-add="' +
    v.sku +
    '" ' +
    (v.available ? '' : 'disabled') +
    '>' +
    (v.available ? 'Add to bag ' + svg('add') : 'Sold out') +
    '</button></div></article>'
  )
}
function comparison() {
  closeMenu()
  const dia = $('#compare')
  const defaults = [...document.querySelectorAll('#products article')].map((el) => el.dataset.id)
  const first = current || defaults[0] || boards[0].id
  const pair = [first, defaults[1] || boards.find((b) => b.id !== first).id]
  const line = (label, values) =>
    '<tr><th scope="row">' + label + '</th>' + values.map((x) => '<td>' + x + '</td>').join('') + '</tr>'
  function render() {
    const models = pair.map(boardById),
      vs = models.map(chosen)
    dia.innerHTML =
      '<div class="between"><h2 id="compare-title">Compare keyboards</h2><button class="circle" aria-label="Close comparison" data-close>' +
      svg('x') +
      '</button></div>' +
      '<table><thead><tr><td></td>' +
      vs
        .map(
          (v, i) =>
            '<th scope="col"><img src="' +
            v.image +
            '" alt="">' +
            select(
              'compare' + i,
              i ? 'Second keyboard' : 'First keyboard',
              boards.filter((b) => b.id !== pair[1 - i]).map((b) => [b.id, b.name]),
              v.board.id,
            ) +
            '</th>',
        )
        .join('') +
      '</tr></thead><tbody>' +
      line(
        'Price',
        vs.map((v) => money(v.price)),
      ) +
      line(
        'Layout',
        models.map((b) => b.size + ' · ' + b.count + ' keys'),
      ) +
      line(
        'F1–F12',
        models.map((b) => (b.fn ? 'Dedicated row' : 'Fn shortcut')),
      ) +
      line(
        'Number pad',
        models.map((b) => (b.pad ? 'Yes' : 'No')),
      ) +
      line(
        'Rotary dial',
        models.map((b) => (b.dial ? 'Yes' : 'No')),
      ) +
      line(
        'Size',
        models.map((b) => b.dimensions),
      ) +
      line(
        'Finish',
        vs.map((v) => v.finish.name),
      ) +
      line(
        'Switch',
        vs.map((v) => v.switch.name),
      ) +
      line(
        'Availability',
        vs.map((v) => (v.available ? 'In stock' : 'Sold out')),
      ) +
      line(
        'Product',
        vs.map((v) => '<a href="' + productLink(v) + '">View ' + v.name + ' ' + arrow + '</a>'),
      ) +
      '</tbody></table><p>All models support USB-C, Bluetooth and 2.4 GHz wireless.</p>'
  }
  render()
  dia.showModal()
  dia.onchange = (e) => {
    const name = e.target.name
    pair[Number(name.at(-1))] = e.target.value
    render()
    dia.querySelector('[name="' + name + '"]').focus({ preventScroll: true })
  }
  dia.onclick = (e) => {
    if (e.target === dia || e.target.closest('[data-close]')) dia.close()
  }
}
function keyboardList() {
  $('#compare-go').onclick = comparison
  matchStock()
  const sizes = boards.map((b) => b.size).sort((a, b) => parseInt(a) - parseInt(b))
  const filters = [
    ['layout', 'Layout', [['', 'Layout'], ...sizes.map((size) => [size, size])]],
    [
      'budget',
      'Budget',
      [
        ['', 'Price'],
        ['low', 'Under ₹15,000'],
        ['high', '₹15,000 and up'],
      ],
    ],
    [
      'stock',
      'Availability',
      [
        ['', 'Availability'],
        ['yes', 'In stock'],
        ['no', 'Sold out'],
      ],
    ],
    [
      'sort',
      'Sort by',
      [
        ['', 'Featured'],
        ['asc', 'Price: low to high'],
        ['desc', 'Price: high to low'],
      ],
    ],
  ]
  $('#filters').innerHTML =
    filters.map(([key, title, options]) => select(key, title, options, params.get(key))).join('') +
    '<span id="number" aria-live="polite"></span>'
  const render = () => {
    const layout = params.get('layout'),
      budget = params.get('budget'),
      stock = params.get('stock'),
      sort = params.get('sort')
    const vs = filterBuilds(boards.map(chosen), { layout, budget, stock, sort })
    $('#number').textContent = vs.length + (vs.length === 1 ? ' model' : ' models')
    $('#products').innerHTML =
      vs.map(card).join('') ||
      '<div class="no-results"><p>No keyboards match these filters.</p><button class="buy" id="reset">Clear filters</button></div>'
  }
  render()
  $('#shop').onchange = (e) => {
    const name = e.target.name
    if (!name) return
    if (name.endsWith('-switch')) editBuild(name, e.target.value)
    else save(name, e.target.value)
    if (name === 'stock') matchStock()
    render()
    document.getElementsByName(name)[0]?.focus({ preventScroll: true })
  }
  $('#products').onclick = (e) => {
    if (e.target.id === 'reset') {
      filters.forEach(([key]) => save(key, ''))
      keyboardList()
      return
    }
    const btn = e.target.closest('[data-add]')
    if (btn) {
      add(inventory.get(btn.dataset.add))
      return
    }
    const el = e.target.closest('[data-color]')
    if (!el) return
    const id = el.closest('article').dataset.id
    editBuild(id, el.dataset.color)
    render()
    $('[data-id="' + id + '"] [data-color="' + el.dataset.color + '"]')?.focus({ preventScroll: true })
  }
}
$('#compare-nav').onclick = comparison
if (page === 'keyboards') keyboardList()
if (page === 'product') detailPage(boardById(current), add)

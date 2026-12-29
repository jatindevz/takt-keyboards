export const finishes = [
  {
    id: 'chalk',
    name: 'Chalk',
    case: '#deddd6',
    bottom: '#c0bfb9',
    alpha: '#f5f3e9',
    mod: '#b4b3ad',
    dark: '#535453',
    accent: '#ff5315',
    ink: '#252725',
    light: '#f9f8ec',
    edge: '#868580',
    background: '#ebeae6',
  },
  {
    id: 'graphite',
    name: 'Graphite',
    case: '#383b40',
    bottom: '#222427',
    alpha: '#46494d',
    mod: '#292d31',
    dark: '#686d71',
    accent: '#ff6026',
    ink: '#eeeee4',
    light: '#f5f2e5',
    edge: '#60666b',
    background: '#dedfe0',
  },
  {
    id: 'sage',
    name: 'Matcha',
    case: '#96a28a',
    bottom: '#697c64',
    alpha: '#e5e7ce',
    mod: '#a3b296',
    dark: '#435748',
    accent: '#d3fa69',
    ink: '#273528',
    light: '#f5f9dd',
    edge: '#647259',
    background: '#e3e7db',
  },
  {
    id: 'blue',
    name: 'Ultramarine',
    case: '#2f4ac0',
    bottom: '#253186',
    alpha: '#e9ebfb',
    mod: '#8a9ade',
    dark: '#2a3eaa',
    accent: '#ffb831',
    ink: '#152656',
    light: '#f7f3ec',
    edge: '#334aa6',
    background: '#e1e5f0',
  },
]
export const switches = [
  {
    id: 'linear',
    name: 'Linear',
    detail: 'A smooth press with a low, rounded knock.',
    stem: '#e57a4e',
    force: 45,
  },
  {
    id: 'tactile',
    name: 'Tactile',
    detail: 'A gentle bump with a crisp, woody tap.',
    stem: '#a9bd78',
    force: 55,
  },
  {
    id: 'clicky',
    name: 'Clicky',
    detail: 'A distinct click on the press and return.',
    stem: '#5aa3ed',
    force: 60,
  },
]
const layers = [
  ['Sculpted keycaps', 'Curved PBT keycaps give each fingertip a shallow resting place.'],
  [
    'Hot-swap switches',
    'Pull a switch straight out and press a new one into its socket. No soldering required.',
  ],
  [
    'Gasket-mounted plate',
    'Soft tabs cushion the plate where it meets the case, allowing a little flex as you type.',
  ],
  [
    'Aluminum case',
    'A two-piece aluminum shell holds the assembly steady. A foam liner softens hollow echoes.',
  ],
]
export const boards = [
  {
    id: 'k65',
    name: 'K65',
    title: 'Compact',
    dial: true,
    size: '65%',
    count: 67,
    price: 1299000,
    defaultFinish: 'chalk',
    dimensions: '318 × 109 × 34 mm',
    layers,
    intro: 'Compact 65% layout. Hot-swappable switches. A solid aluminum body, built for daily use.',
    benefit: 'More room for your mouse',
  },
  {
    id: 'k75',
    name: 'K75',
    title: 'Studio',
    dial: true,
    fn: true,
    size: '75%',
    count: 83,
    price: 1599000,
    defaultFinish: 'graphite',
    dimensions: '318 × 135 × 34 mm',
    intro: 'A dedicated function row, full arrow keys and a tactile dial. More shortcuts within reach.',
    benefit: 'Dedicated function row',
    layers: [
      [
        'Function row & keycaps',
        'A gap separates F1–F12 from the number row, so you can find shortcuts by touch.',
      ],
      [
        'Hot-swap switches',
        'Each of the 83 sockets accepts a three-pin or five-pin MX switch. Mix switch types across the board.',
      ],
      [
        'Extended plate',
        'A deeper gasket-mounted plate supports the extra row and cushions each keystroke.',
      ],
      [
        'Aluminum case',
        'The deeper shell makes space for a full function row while keeping the width of the K65.',
      ],
    ],
  },
  {
    id: 'k60',
    name: 'K60',
    title: 'Mini',
    size: '60%',
    count: 61,
    price: 999000,
    defaultFinish: 'sage',
    dimensions: '299 × 109 × 34 mm',
    layers,
    intro:
      'A small, 61-key board for tight desks. Hold Fn for arrows and shortcuts without leaving the home row.',
    benefit: 'Smallest footprint in the range',
  },
  {
    id: 'k80',
    name: 'K80',
    title: 'Tenkeyless',
    size: '80%',
    count: 87,
    price: 1699000,
    defaultFinish: 'blue',
    dimensions: '366 × 135 × 34 mm',
    layers,
    fn: true,
    intro:
      'A full function row and a separate navigation cluster. The open space beside the arrows makes room for your mouse.',
    benefit: 'Separate arrow and navigation keys',
  },
  {
    id: 'k96',
    name: 'K96',
    title: 'Compact Plus',
    size: '96%',
    count: 96,
    price: 1899000,
    defaultFinish: 'chalk',
    dimensions: '400 × 135 × 34 mm',
    layers,
    fn: true,
    pad: true,
    dial: true,
    intro:
      'A number pad, arrow keys and volume dial in a compact chassis. Save 52 mm of desk space compared with the K100.',
    benefit: 'Compact number pad and dial',
  },
  {
    id: 'k100',
    name: 'K100',
    title: 'Full Size',
    size: '100%',
    count: 104,
    price: 1999000,
    defaultFinish: 'graphite',
    dimensions: '452 × 135 × 34 mm',
    layers,
    fn: true,
    pad: true,
    intro:
      'A classic 104-key layout with a dedicated number pad and spaced navigation keys for spreadsheets and editing.',
    benefit: 'Full-size layout with number pad',
  },
]
export const boardById = (id) => boards.find((b) => b.id === id) || boards[0]
export const money = (paise) => '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })
export const photo = (b, f, view = 'card') => '/media/' + b.id + '-' + f.id + '-' + view + '.webp'
export const poster = (b, f) =>
  b.id === 'k65' ? '/media/' + f.id + '-front.webp' : photo(b, f, 'front')
export const variantKey = (b, f, s) => [b.id, f.id, s.id].join('-').toUpperCase()
const unavailable = new Set(['K75-BLUE-CLICKY', 'K75-SAGE-CLICKY'])
export const variants = boards.flatMap((b) =>
  finishes.flatMap((f) =>
    switches.map((s) => {
      const sku = variantKey(b, f, s)
      return {
        sku,
        board: b,
        finish: f,
        switch: s,
        name: b.name,
        description: f.name + ' · ' + s.name,
        price: b.price,
        available: !unavailable.has(sku),
        image: photo(b, f),
      }
    }),
  ),
)
export function configuration(b, finish, stem) {
  const f = finishes.find((x) => x.id === finish) || finishes.find((x) => x.id === b.defaultFinish)
  const sw = switches.find((x) => x.id === stem) || switches[0]
  return variants.find((v) => v.sku === variantKey(b, f, sw))
}
export function productLink(v) {
  return '/keyboards/' + v.board.id + '/?finish=' + v.finish.id + '&switch=' + v.switch.id
}
export const inventory = new Map(variants.map((v) => [v.sku, v]))
export const gallery = (b, f) => [
  ['Angled view', poster(b, f)],
  ['Top view', photo(b, f, 'test')],
  ['Side view', photo(b, f, 'side')],
  ['Three-quarter view', photo(b, f)],
]
export const specifications = (b) => [
  ['Layout', b.size + ' ANSI · ' + b.count + ' keys' + (b.dial ? ' + rotary dial' : '')],
  ['Function keys', b.fn ? 'Dedicated F1–F12 row' : 'Fn shortcuts'],
  ['Number pad', b.pad ? 'Integrated' : 'None'],
  ['Case', 'CNC-machined aluminum'],
  ['Keycaps', 'Sculpted PBT, MX-compatible'],
  ['Switch sockets', 'Hot-swap · 3-pin and 5-pin MX'],
  ['Mount', 'Gasket mount · aluminum plate'],
  ['Connection', 'USB-C, 2.4 GHz and Bluetooth'],
  ['Compatibility', 'macOS, Windows, Linux and iPadOS'],
  ['Dimensions', b.dimensions],
  ['In the box', b.name + ', USB-C cable, 2.4 GHz receiver, switch and keycap puller'],
]

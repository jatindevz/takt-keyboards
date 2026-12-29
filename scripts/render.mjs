import {
  boards,
  configuration,
  money,
  poster,
  gallery,
  specifications,
  finishes,
  switches,
  productLink,
} from '../src/domain/catalog.js'
import { readFileSync } from 'node:fs'
const load = (name) =>
  readFileSync(new URL('../src/presentation/templates/' + name + '.html', import.meta.url), 'utf8')

export function renderPages(emit) {
  const template = load('product')
  const detail = load('detail')
  function shopPage(path, title, main, board) {
    const type = board ? 'product' : path
    const navigation =
      '<a href="/">Home</a><a href="/keyboards/"' +
      (path === 'keyboards' || board ? ' aria-current="true"' : '') +
      '>Keyboards</a><button id="compare-nav">Compare</button>'
    const top = template
      .slice(0, template.indexOf('<main>'))
      .replace(/<title>.*<\/title>/, '<title>' + title + ' — TAKT</title>')
      .replace(
        /<meta name="description".*>/,
        '<meta name="description" content="' +
          (board?.intro ||
            'Shop and compare TAKT wireless mechanical keyboards by layout, finish and price.') +
          '">',
      )
      .replace(/<link rel="preload" as="image".*>/, '')
      .replace('</head>', '<link rel="stylesheet" href="./store.css">\n</head>')
      .replace('<body>', '<body class="store" data-page="' + type + '">')
      .replace(/<nav[\s\S]*?<\/nav>/, '<nav id="links" aria-label="Shop">' + navigation + '</nav>')
      .replace(
        'href="#specs" class="skip">Skip to specifications',
        'href="#shop" class="skip">Skip to content',
      )
    let bottom = template
      .slice(template.indexOf('<footer>'))
      .replace('href="#overview"', 'href="#shop"')
      .replace(/\.\/app\.js[^"]*/, './store.js')
    if (path === 'bag') bottom = bottom.replace(/<dialog[\s\S]*?<\/dialog>/, '')
    emit(
      path,
      top +
        '<main id="shop">' +
        main +
        '</main><dialog id="compare" aria-labelledby="compare-title"></dialog>' +
        bottom,
    )
  }
  for (const [i, b] of boards.entries()) {
    const v = configuration(b),
      specs = specifications(b)
    const data = {
      ...b,
      price: money(v.price),
      finish: v.finish.name,
      poster: poster(b, v.finish),
      height: (b.layers.length + 2) * 100,
      inside: b.layers.length * 100,
      layers: b.layers
        .map(
          ([heading, copy], i) =>
            '<li' +
            (i ? '' : ' aria-current="step"') +
            '><h3>' +
            heading +
            '</h3><div><p>' +
            copy +
            '</p></div></li>',
        )
        .join('\n     '),
      specs: specs
        .slice(0, -1)
        .map(([k, value]) => '<div><dt>' + k + '</dt><dd>' + value + '</dd></div>')
        .join(''),
      box: specs.at(-1)[1],
      thumbnails: gallery(b, v.finish)
        .map(
          ([label, url], j) =>
            '<button data-shot="' +
            j +
            '" aria-label="' +
            label +
            '" aria-pressed="' +
            (j === 0) +
            '"><img alt="" src="' +
            url +
            '"></button>',
        )
        .join(''),
      colors: finishes
        .map(
          (f) =>
            '<button data-color="' +
            f.id +
            '" aria-label="' +
            f.name +
            '" title="' +
            f.name +
            '" style="--sw:' +
            f.case +
            '" aria-pressed="' +
            (f === v.finish) +
            '"></button>',
        )
        .join(''),
      stems: switches
        .map(
          (s) =>
            '<button data-stem="' +
            s.id +
            '" aria-pressed="' +
            (s === v.switch) +
            '">' +
            s.name +
            '</button>',
        )
        .join(''),
      related: [1, 2, 3]
        .map((j) => {
          const other = configuration(boards[(i + j) % boards.length])
          return (
            '<a href="' +
            productLink(other) +
            '"><div class="photo" style="background:' +
            other.finish.background +
            '"><img alt="" src="' +
            other.image +
            '" loading="lazy"></div><div class="between"><strong>' +
            other.name +
            ' ' +
            other.board.title +
            '</strong>' +
            money(other.price) +
            '</div></a>'
          )
        })
        .join(''),
    }
    const fill = (html) => html.replace(/{{(\w+)}}/g, (_, key) => data[key])
    if (b.id === 'k65') emit('', fill(template))
    else emit('keyboards/' + b.id + '/experience', fill(template))
    shopPage(
      'keyboards/' + b.id,
      b.name + ' ' + b.title + ' wireless mechanical keyboard',
      fill(detail),
      b,
    )
  }
  shopPage(
    'keyboards',
    'Keyboards',
    `<div class="shop-head"><h1>Keyboards</h1><button id="compare-go"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="7" height="14" rx="1"/><rect x="14" y="5" width="7" height="14" rx="1"/></svg>Compare</button></div>
<div id="filters"></div><div id="products" class="cards"></div>`,
  )
  shopPage(
    'bag',
    'Your bag',
    '<div id="bag-page"><h1 id="bag-title">Your bag</h1><div class="bag-grid"><div id="items"></div><div id="totals"></div></div></div>',
  )
}

import { rememberBoard } from '../../infrastructure/storage.js'
import { finishes, switches, specs, product } from '../viewer/product.js'
import { configuration, productLink, poster } from '../../domain/catalog.js'
import { setSound, strike } from '../../infrastructure/sound.js'
import { wireBag, menu } from '../components/bag-panel.js'

const $ = (selector) => document.querySelector(selector)
const all = (selector) => Array.from(document.querySelectorAll(selector))
const nav = all('#links a[href^="#"]'),
  audio = $('#audio')
const params = new URLSearchParams(location.search)
const initial = configuration(product, params.get('finish'), params.get('switch'))
let show,
  current = 0,
  selected = finishes.indexOf(initial.finish),
  style = switches.indexOf(initial.switch),
  enabled = false,
  explicitMute = false,
  noticeTimer
function notify(text) {
  $('.notice').textContent = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ($('.notice').textContent = ''), 1750)
}
function sound(value) {
  explicitMute = !value
  enabled = setSound(value)
  if (value && !enabled) notify('Key sounds unavailable in this browser')
  audio.setAttribute('aria-pressed', String(enabled))
  audio.title = enabled ? 'Mute key sounds' : 'Enable key sounds'
  audio.setAttribute('aria-label', audio.title)
  audio.querySelector('use').setAttribute('href', enabled ? '#volume' : '#mute')
}
function toggle() {
  sound(!enabled)
  if (enabled) show?.preview()
}
audio.onclick = toggle

const closeMenu = menu()
const choice = () => configuration(product, finishes[selected].id, switches[style].id)
function sync(configure = true) {
  const v = choice()
  const here = new URL(location.href)
  if (configure) {
    here.searchParams.set('finish', v.finish.id)
    here.searchParams.set('switch', v.switch.id)
    history.replaceState(null, '', here)
  }
  $('#poster').src = poster(product, v.finish)
  all('.finish').forEach((el) => (el.textContent = v.finish.name))
  all('[data-buy]').forEach((el) => {
    el.disabled = !v.available
    el.firstChild.textContent = v.available ? 'Add to bag ' : 'Sold out '
  })
  $('#stem').value = v.switch.id
  $('#stem').title = 'Switch type · ' + v.switch.name
  rememberBoard(product.id)
}
wireBag(choice, closeMenu)
$('#details').innerHTML = specs
  .map(([name, desc]) => '<div><dt>' + name + '</dt><dd>' + desc + '</dd></div>')
  .join('')
const colors = ['#f9f7ee', '#303133', '#8da181', '#354abb']
all('.swatches').forEach((group) => {
  group.innerHTML = finishes
    .map(
      ({ name }, i) =>
        '<button data-finish="' +
        i +
        '" style="--sw:' +
        colors[i] +
        '" title="' +
        name +
        '" aria-label="' +
        name +
        '" aria-pressed="' +
        (i === selected) +
        '"></button>',
    )
    .join('')
})
$('.switches').innerHTML = switches
  .map(
    ({ name, stem }, i) =>
      '<button data-switch="' +
      i +
      '" style="--stem:' +
      stem +
      '" aria-pressed="' +
      (i === style) +
      '">' +
      name +
      '</button>',
  )
  .join('')
function switchDetails() {
  const sw = switches[style]
  $('.switch-info').textContent = sw.force + ' g · ' + sw.detail
  $('.switch-name').textContent = sw.name
}
switchDetails()

const actions = {
  onMotion(enabled) {
    notify(enabled ? 'Smooth motion on' : 'Reduced motion on')
  },
  onChapter(i) {
    current = i
    nav.forEach((link, j) => link.setAttribute('aria-current', String(i === j)))
  },
  onKey(wide) {
    if (current === 2 && !explicitMute && !enabled) sound(true)
    strike(style, wide)
  },
  onDial() {
    toggle()
    notify(enabled ? 'Key sounds on' : 'Key sounds off')
  },
}
all('[data-finish]').forEach(
  (b) =>
    (b.onclick = () => {
      selected = Number(b.dataset.finish)
      all('[data-finish]').forEach((el) =>
        el.setAttribute('aria-pressed', String(Number(el.dataset.finish) === selected)),
      )
      all('.finish').forEach((el) => (el.textContent = finishes[selected].name))
      sync()
      show?.finish(selected)
    }),
)
all('[data-switch]').forEach(
  (b, i) =>
    (b.onclick = (e) => {
      style = i
      all('[data-switch]').forEach((el, j) => el.setAttribute('aria-pressed', String(j === style)))
      switchDetails()
      sync()
      show?.stem(style)
      sound(true)
      show?.preview()
      if (e.detail) $('#viewer').focus({ preventScroll: true })
    }),
)

const chapter = (hash) => nav.findIndex((link) => link.hash === hash)
all('a[href^="#"]').forEach((link) => {
  const i = chapter(link.hash)
  if (i < 0) return
  link.onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    closeMenu()
    history.replaceState(null, '', link.hash)
    if (show) show.navigate(i)
    else $(link.hash).scrollIntoView()
    if (link.classList.contains('skip')) $('#spec-title').focus({ preventScroll: true })
  }
})
$('#stem').onchange = (e) => {
  style = switches.findIndex((s) => s.id === e.target.value)
  all('[data-switch]').forEach((el, j) => el.setAttribute('aria-pressed', String(j === style)))
  switchDetails()
  sync()
  show?.stem(style)
}
sync(false)
$('#share').onclick = async () => {
  const url = new URL(productLink(choice()), location.origin)
  try {
    await navigator.clipboard.writeText(url.href)
    notify('Configuration link copied')
  } catch {
    window.prompt('Copy this configuration link', url.href)
  }
}
import('../viewer/scene.js')
  .then(({ showroom }) => {
    show = showroom({ ...actions, selected, switchID: style })
  })
  .catch(() => notify('3D is unavailable. You can still choose a build.'))

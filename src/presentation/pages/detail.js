import { finishes, switches, configuration, gallery, productLink, money } from '../../domain/catalog.js'
import { setSound, strike } from '../../infrastructure/sound.js'

const $ = (s) => document.querySelector(s)
const all = (s) => Array.from(document.querySelectorAll(s))
export function detailPage(board, add) {
  const params = new URLSearchParams(location.search)
  let choice = configuration(board, params.get('finish'), params.get('switch'))
  let index = 0,
    n = 1,
    dragX,
    copyTimer,
    soundTimer
  const zoom = $('#lightbox'),
    three = $('#three'),
    order = $('#instant'),
    image = $('#main-photo')
  const shots = all('[data-shot]')
  const updatePhoto = (i) => {
    index = (i + shots.length) % shots.length
    const views = gallery(board, choice.finish)
    const [name, src] = views[index]
    image.src = src
    image.alt = 'TAKT ' + board.name + ' in ' + choice.finish.name + ' · ' + name
    $('.counter').textContent = '0' + (index + 1) + ' / 0' + shots.length
    shots.forEach((button, j) => {
      button.querySelector('img').src = views[j][1]
      button.setAttribute('aria-pressed', String(index === j))
    })
    if (zoom.open) {
      const enlarged = zoom.querySelector('img')
      enlarged.src = src
      enlarged.alt = image.alt
      zoom.querySelector('span').textContent = name + ' · ' + (index + 1) + ' / ' + shots.length
    }
  }
  shots.forEach((button, i) => (button.onclick = () => updatePhoto(i)))
  $('#zoom').onclick = () => {
    zoom.showModal()
    updatePhoto(index)
  }
  $('#next').onclick = () => updatePhoto(index + 1)
  $('#prev').onclick = () => updatePhoto(index - 1)
  zoom.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      updatePhoto(index + (e.key === 'ArrowLeft' ? -1 : 1))
    }
  }
  for (const view of [$('#zoom'), zoom.querySelector('img')]) {
    view.ontouchstart = (e) => {
      dragX = e.touches.length === 1 ? e.touches[0].clientX : null
    }
    view.ontouchend = (e) => {
      if (dragX == null) return
      const travel = e.changedTouches[0].clientX - dragX
      dragX = null
      if (Math.abs(travel) > 45) {
        e.preventDefault()
        updatePhoto(index + (travel > 0 ? -1 : 1))
      }
    }
  }
  for (const modal of [zoom, three, order]) {
    modal.querySelector('.close').onclick = () => modal.close()
    modal.onclick = (e) => {
      if (e.target === modal) modal.close()
    }
  }
  function sync(updateLink = true) {
    const { finish, switch: stem, available } = choice
    if (updateLink) history.replaceState(history.state, '', productLink(choice))
    $('#finish-name').textContent = finish.name
    $('#key-feel').textContent = stem.force + ' g · ' + stem.detail
    $('#stock').textContent = available ? 'In stock' : 'Sold out · Try another combination'
    $('#stock').classList.toggle('sold', !available)
    $('#add-product').disabled = $('#buy-now').disabled = !available
    all('[data-color]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.color === finish.id)),
    )
    all('[data-stem]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stem === stem.id)))
    updatePhoto(index)
  }
  all('[data-color]').forEach(
    (b) =>
      (b.onclick = () => {
        choice = configuration(board, b.dataset.color, choice.switch.id)
        sync()
      }),
  )
  all('[data-stem]').forEach(
    (b) =>
      (b.onclick = () => {
        choice = configuration(board, choice.finish.id, b.dataset.stem)
        sync()
      }),
  )
  $('#listen').onclick = () => {
    const label = $('#listen span')
    if (setSound(true)) {
      const id = switches.indexOf(choice.switch)
      strike(id)
      window.setTimeout(() => strike(id, true), 155)
      label.textContent = 'Simulated sound'
    } else label.textContent = 'Audio unavailable'
    clearTimeout(soundTimer)
    soundTimer = setTimeout(() => (label.textContent = 'Hear sample'), 1700)
  }
  $('#copy-link').onclick = async () => {
    const link = new URL(productLink(choice), location.origin)
    try {
      await navigator.clipboard.writeText(link.href)
      $('#copy-link span').textContent = 'Copied'
      clearTimeout(copyTimer)
      copyTimer = setTimeout(() => ($('#copy-link span').textContent = 'Share'), 1600)
    } catch {
      window.prompt('Copy product link', link.href)
    }
  }
  function quantity(delta) {
    n = Math.max(1, Math.min(99, n + delta))
    $('#amount').textContent = n
    $('#minus').disabled = n === 1
    $('#plus').disabled = n === 99
  }
  $('#minus').onclick = () => quantity(-1)
  $('#plus').onclick = () => quantity(1)
  $('#add-product').onclick = () => add(choice, n)
  $('#buy-now').onclick = () => {
    if (!choice.available) return
    const body = $('.order-body')
    $('#review-title').textContent = 'Order review'
    body.innerHTML =
      '<div class="cart-row"><div class="thumb"><img src="' +
      choice.image +
      '" alt=""></div><div><h3>TAKT ' +
      choice.name +
      '</h3><p>' +
      choice.description +
      '</p><span>' +
      money(choice.price) +
      ' × ' +
      n +
      '</span></div></div>' +
      '<div class="between">Total <strong>' +
      money(n * choice.price) +
      '</strong></div><p>Demo checkout · No payment or delivery</p>' +
      '<button class="buy">Confirm demo order</button><button class="edit">Edit selection</button>'
    body.querySelector('.edit').onclick = () => order.close()
    body.querySelector('.buy').onclick = () => {
      $('#review-title').textContent = 'Demo complete'
      body.innerHTML =
        '<p>No payment was taken and no order was placed. Your bag is unchanged.</p><a class="buy" href="/keyboards/">Continue shopping</a>'
      body.querySelector('a').focus()
    }
    order.showModal()
  }
  let session
  $('#preview').onclick = async () => {
    const task = new AbortController()
    session = task
    const status = three.querySelector('[role=status]')
    status.textContent = 'Loading 3D view…'
    three.querySelector('.pager').hidden = true
    three.showModal()
    try {
      const { preview } = await import('../viewer/preview.js')
      if (task.signal.aborted) return
      preview($('#mount'), finishes.indexOf(choice.finish), switches.indexOf(choice.switch), task.signal)
      status.textContent = 'Drag to rotate'
      three.querySelector('.pager').hidden = false
    } catch {
      status.textContent = '3D preview unavailable. Close to browse all four views.'
    }
  }
  const release = () => {
    session?.abort()
    $('#mount').replaceChildren()
  }
  three.onclose = release
  window.addEventListener('pagehide', () => {
    three.close()
    release()
  })
  sync(false)
  if (location.hash === '#specs' || location.hash === '#technical') {
    $('#technical').open = true
    $('#technical').scrollIntoView()
  }
}

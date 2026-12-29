import { inventory, money, productLink } from '../../domain/catalog.js'
import { createBag } from '../../application/bag.js'
import { browserStorage } from '../../infrastructure/storage.js'
const $ = (s) => document.querySelector(s)
export function menu() {
  const toggle = $('#menu-toggle')
  function open(state) {
    $('#header').classList.toggle('menu', state)
    toggle.setAttribute('aria-expanded', String(state))
    toggle.querySelector('use').setAttribute('href', state ? '#x' : '#menu')
  }
  toggle.onclick = () => open(toggle.getAttribute('aria-expanded') !== 'true')
  window.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('header')) open(false)
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      open(false)
      toggle.focus()
    }
  })
  return () => open(false)
}
export function wireBag(getChoice, closeMenu) {
  const drawer = $('#drawer'),
    body = $('#items'),
    bottom = $('#totals'),
    full = !drawer
  const bag = createBag(browserStorage)
  function update() {
    $('#count').textContent = bag.snapshot().count
  }
  function render() {
    const { items, step, total, blocked } = bag.snapshot()
    $('#bag-title').textContent = ['Your bag', 'Order review', 'Demo complete'][step]
    body.innerHTML = items
      .map(({ sku, n }, i) => {
        const v = inventory.get(sku),
          detail = v.name + ' ' + v.description
        const link = productLink(v)
        return (
          '<div class="cart-row"><a class="thumb" href="' +
          link +
          '" aria-label="View ' +
          detail +
          '"><img src="' +
          v.image +
          '" alt=""></a>' +
          '<div><div class="between"><h3><a href="' +
          link +
          '">' +
          v.name +
          '</a></h3><strong>' +
          money(n * v.price) +
          '</strong></div><p>' +
          v.description +
          (v.available ? '' : ' · Sold out') +
          '</p>' +
          (step
            ? '<span>Quantity ' + n + '</span>'
            : '<div class="between" data-index="' +
              i +
              '"><div class="qty">' +
              '<button data-act="less" aria-label="Decrease quantity of ' +
              detail +
              '" ' +
              (n === 1 ? 'disabled' : '') +
              '><svg><use href="#less"/></svg></button>' +
              '<span>' +
              n +
              '</span><button data-act="more" aria-label="Increase quantity of ' +
              detail +
              '" ' +
              (n === 99 || !v.available ? 'disabled' : '') +
              '><svg><use href="#add"/></svg></button>' +
              '</div><button class="remove" data-act="remove" aria-label="Remove ' +
              detail +
              '">Remove</button></div>') +
          '</div></div>'
        )
      })
      .join('')
    if (!items.length) {
      body.innerHTML =
        step === 2
          ? '<div class="done"><svg><use href="#tick"/></svg></div><p>No payment was taken and no order was placed.</p>'
          : '<p>Your bag is empty.</p>'
      bottom.innerHTML = '<a class="buy" href="/keyboards/">Browse keyboards</a>'
      return
    }
    bottom.innerHTML =
      '<div class="between" aria-live="polite"><span>Subtotal</span><strong>' +
      money(total) +
      '</strong></div>' +
      (!full
        ? '<a class="buy" href="/bag/">View bag</a>'
        : '<button class="buy" ' +
          (blocked ? 'disabled' : '') +
          ' data-act="' +
          (step ? 'confirm' : 'review') +
          '">' +
          (step ? 'Confirm demo order' : 'Review order') +
          '</button>') +
      '<p class="muted">' +
      (blocked ? 'Remove sold-out items to continue.' : 'Demo store · No payment or delivery') +
      '</p>' +
      (full && !step
        ? '<a class="back" href="/keyboards/">Continue shopping</a>'
        : '<button class="back" data-act="' +
          (step ? 'edit' : 'dismiss') +
          '">' +
          (step ? 'Edit bag' : 'Continue shopping') +
          '</button>')
  }
  function open() {
    closeMenu()
    bag.edit()
    render()
    if (drawer) {
      drawer.showModal()
      drawer.scrollTop = 0
    }
  }
  function add(v, n = 1) {
    if (!bag.add(v?.sku, n)) return
    update()
    open()
  }
  $('#open-bag').onclick = open
  if (drawer) $('#close-bag').onclick = () => drawer.close()
  document.querySelectorAll('[data-buy]').forEach((btn) => (btn.onclick = () => add(getChoice())))
  const container = drawer || $('#bag-page')
  container.addEventListener('click', (e) => {
    if (e.target === drawer) {
      drawer.close()
      return
    }
    const btn = e.target.closest('[data-act]')
    if (!btn) return
    const act = btn.dataset.act
    if (act === 'dismiss') {
      drawer.close()
      return
    }
    const index = btn.closest('[data-index]')?.dataset.index
    if (index !== undefined) bag.change(Number(index), act)
    else if (act === 'review') bag.review()
    else if (act === 'edit') bag.edit()
    else if (act === 'confirm') bag.confirm()
    update()
    render()
    const next = body.querySelector('[data-index="' + index + '"] [data-act="' + act + '"]:enabled')
    ;(next || bottom.querySelector('button,a'))?.focus({ preventScroll: true })
    if (index === undefined) {
      if (drawer) drawer.scrollTop = 0
      else window.scrollTo(0, 0)
    }
  })
  browserStorage.subscribe(() => {
    bag.reload()
    update()
    if (full || drawer.open) render()
  })

  update()
  if (full) render()
  return add
}

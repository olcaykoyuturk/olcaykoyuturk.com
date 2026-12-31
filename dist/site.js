import { startBoard } from './board.js'
import { loadEngine } from './engine.js'
import { drawFleet } from './fleet.js'
import { bootGame } from './game.js'
import { ripple } from './ripple.js'

const root = document.documentElement
const en = root.lang === 'en'
const txt = (turkish, english) => (en ? english : turkish)
const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
const header = $('header')
const menu = $('#menu')
const settings = $('#settings')
const motion = $('#motion')
const locationTime = $('.place time')
const clock = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
function updateClock() {
  const now = new Date()
  locationTime.textContent = clock.format(now)
  locationTime.dateTime = now.toISOString()
}
updateClock()
setInterval(updateClock, 1000)

function toggleMenu(open) {
  header.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', open)
}
menu.onclick = (e) => {
  const open = !header.classList.contains('open')
  toggleMenu(open)
  if (open && !e.detail) $('nav a').focus()
}
header.addEventListener('focusout', (e) => {
  if (e.relatedTarget && !header.contains(e.relatedTarget)) toggleMenu(false)
})
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target)) toggleMenu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && header.classList.contains('open')) {
    toggleMenu(false)
    menu.focus()
  }
})
const navlinks = all('nav a[href^="#"]:not(.mobile-contact)')
const sections = navlinks.map((a) => $(a.hash))
function updateSection() {
  const y = scrollY
  header.classList.toggle('stuck', y > 32)
  const contact = $('#contact').getBoundingClientRect()
  const active =
    contact.top < innerHeight * 0.6
      ? -1
      : sections.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.35)
  navlinks.forEach((a, i) => {
    if (i === active) a.setAttribute('aria-current', 'location')
    else a.removeAttribute('aria-current')
  })
}
updateSection()
window.addEventListener('scroll', updateSection, { passive: true })
window.addEventListener('resize', updateSection)
matchMedia('(max-width:920px)').addEventListener('change', () => toggleMenu(false))
const lang = $('.lang')
const langHref = lang.getAttribute('href')
function syncLang() {
  const hash = $('dialog[open]') ? location.hash : ($('nav a[aria-current]')?.hash ?? '#contact')
  lang.href = langHref + hash
}
lang.addEventListener('pointerdown', syncLang)
lang.addEventListener('focus', syncLang)

function save(key, value) {
  root.dataset[key] = value
  try {
    localStorage.setItem(key, value)
  } catch {}
  window.dispatchEvent(new Event('settings'))
}
function appearance() {
  motion.checked = root.dataset.motion !== 'off'
  const bonus = $('[data-color="aurora"]')
  try {
    if (localStorage.getItem('ok.aurora') === '1' || root.dataset.theme === 'aurora') bonus.hidden = false
  } catch {}
  for (const button of all('[data-color]')) {
    button.setAttribute('aria-pressed', button.dataset.color === (root.dataset.theme || 'mint'))
  }
}
appearance()
settings.addEventListener('click', (event) => {
  const button = event.target.closest('[data-color]')
  if (!button || button.getAttribute('aria-pressed') === 'true') return
  const change = () => {
    save('theme', button.dataset.color)
    appearance()
  }
  if (!document.startViewTransition || !motion.checked || !event.detail) return change()
  const { clientX: x, clientY: y } = event
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  root.classList.add('change-color')
  const transition = document.startViewTransition(change)
  transition.finished.finally(() => root.classList.remove('change-color'))
  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            'circle(0px at ' + x + 'px ' + y + 'px)',
            'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)',
          ],
        },
        { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {}) // A subsequent switch may supersede this transition.
})
motion.onchange = () => save('motion', motion.checked ? 'on' : 'off')
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
  root.dataset.motion = e.matches ? 'off' : 'auto'
  appearance()
  window.dispatchEvent(new Event('settings'))
})

let dismissTimer
function status(text) {
  const item = $('#status')
  item.textContent = text
  item.classList.add('show')
  clearTimeout(dismissTimer)
  dismissTimer = setTimeout(() => item.classList.remove('show'), 2500)
}
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value)
    status(txt('Kopyalandı', 'Copied'))
  } catch {
    window.prompt(txt('Kopyalamak için Ctrl+C', 'Press Ctrl+C to copy'), value)
  }
}
$('[data-copy]').onclick = (e) => copy(e.currentTarget.dataset.copy)

// Hash links are shareable, and Back returns to the exact list position.
function syncDialog() {
  if (['#tools', '#bcd-42', '#adc', '#uart', '#bits', '#arm'].includes(location.hash)) {
    location.replace(toolsUrl + (location.hash === '#tools' ? '' : location.hash))
    return
  }
  const article = all('.note').find((link) => location.hash === '#' + link.dataset.post)
  if (article) {
    location.replace(article.href)
    return
  }
  const next = document.getElementById(location.hash.slice(1))
  const open = $('dialog[open]')
  if (open && next !== open) open.close()
  if (next instanceof HTMLDialogElement && !next.open) {
    next.showModal()
    next.scrollTop = 0
  }
  syncLang()
}
for (const dialog of all('dialog')) {
  const link = $('a[href="#' + dialog.id + '"]')
  link.addEventListener('click', (e) => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    history.pushState({ detail: true }, '', link.hash)
    syncDialog()
  })
  const close = () => {
    if (history.state?.detail) history.back()
    else {
      history.replaceState(null, '', '#' + dialog.closest('section').id)
      dialog.close()
      link.focus({ preventScroll: true })
      link.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }
  dialog.querySelector('[data-close]').onclick = close
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  dialog.onclick = (e) => {
    const r = dialog.getBoundingClientRect()
    if (
      e.target === dialog &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      close()
  }
}
const toolsUrl = $('nav a[href*="tools"]').href
window.addEventListener('popstate', syncDialog)
window.addEventListener('hashchange', syncDialog)
syncDialog()
drawFleet($('.diagram'), txt)
const engine = loadEngine().catch(() => null)
window.addEventListener('fleet-code', () => location.assign(toolsUrl + '#mission'))
startBoard(engine)
ripple($('#ripple'))
$('.fleet-map').onclick = async () => {
  const lab = await engine
  if (lab) bootGame(txt, lab)
  else status(txt('Oyun yüklenemedi.', 'Game unavailable.'))
}

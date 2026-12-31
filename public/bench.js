import { loadEngine } from './engine.js'
import { startLab } from './tools.js'
const root = document.documentElement
const txt = (tr, en) => (root.lang === 'tr' ? tr : en)
const $ = (selector) => document.querySelector(selector)
let pending
function notice(msg) {
  $('#status').textContent = msg
  $('#status').classList.add('show')
  clearTimeout(pending)
  pending = setTimeout(() => $('#status').classList.remove('show'), 3500)
}
window.addEventListener('aurora', () => {
  if (root.dataset.theme === 'aurora') return
  root.dataset.theme = 'aurora'
  try {
    localStorage.setItem('ok.aurora', '1')
    localStorage.theme = 'aurora'
  } catch {}
  window.dispatchEvent(new Event('settings'))
  notice(txt('OK · Aurora teması açıldı', 'OK · Aurora theme unlocked'))
})
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value)
    notice(txt('Kopyalandı', 'Copied'))
  } catch {
    notice(value)
  }
}

const canvas = $('.scene canvas')
const readAccent = () => getComputedStyle(root).getPropertyValue('--accent').trim()
let accent = readAccent()
let motion = root.dataset.motion !== 'off'
let model,
  values,
  time = 0,
  last = 0,
  running = motion,
  visible = true,
  frame = 0
function schedule() {
  if (!frame && model && visible && values && !document.hidden) frame = requestAnimationFrame(draw)
}
function draw(now) {
  frame = 0
  if (!values || !visible || document.hidden) return
  const dt = Math.min(0.06, (now - last) / 1000)
  last = now
  if (running) time += dt
  model.draw(values, time, dt, !running)
  if (running) schedule()
}
function update(data) {
  values = data
  $('.scene').classList.toggle('invalid', !values)
  schedule()
}
const animate = $('#animate')
function showState() {
  animate.setAttribute('aria-pressed', running)
  animate.setAttribute('aria-label', running ? txt('Duraklat', 'Pause') : txt('Oynat', 'Play'))
  schedule()
}
animate.onclick = () => {
  running = !running
  showState()
}
showState()
window.addEventListener('settings', () => {
  const next = readAccent()
  if (accent !== next) {
    accent = next
    model?.setAccent?.(accent)
  }
  const enabled = root.dataset.motion !== 'off'
  if (motion !== enabled) {
    motion = enabled
    running = motion && !$('.viewbar').hidden
  }
  showState()
})
loadEngine()
  .then((lab) => startLab(txt, copy, lab, update))
  .catch(() => {
    $('.error').textContent = txt(
      'Hesaplama modülü yüklenemedi. Sayfayı yenileyin.',
      'Calculator unavailable. Reload the page.',
    )
    $('.choose').inert = true
  })
// Keep the calculators and a live diagram usable without WebGL.
function diagram() {
  const panel = document.createElement('canvas')
  panel.setAttribute('aria-label', txt('Şema', 'Diagram'))
  panel.style.cssText = 'object-fit:contain;cursor:auto;touch-action:pan-y'
  canvas.replaceWith(panel)
  $('.viewbar').hidden = true
  running = false
  const c = panel.getContext('2d')
  panel.width = 900
  panel.height = 540
  return {
    resize() {},
    draw(d) {
      c.clearRect(0, 0, 900, 540)
      c.strokeStyle = c.fillStyle = accent
      c.lineCap = 'round'
      c.lineWidth = 8
      c.font = '42px mono,monospace'
      c.textAlign = 'center'
      c.beginPath()
      if (d.kind === 'arm') {
        const x = 450,
          y = 337,
          s = 1.4
        let a = x + s * 120 * Math.cos(d.q1),
          b = y - s * 120 * Math.sin(d.q1)
        const pts = [
          [x, y],
          [a, b],
          [a + s * 90 * Math.cos(d.q1 + d.q2), b - s * 90 * Math.sin(d.q1 + d.q2)],
        ]
        for (const p of pts) c.lineTo(...p)
        c.stroke()
        for (const p of pts) {
          c.beginPath()
          c.arc(...p, 18, 0, Math.PI * 2)
          c.fill()
        }
        if (!d.reachable) c.strokeStyle = '#ff956a'
        c.beginPath()
        c.arc(x + s * d.x, y - s * d.y, 27, 0, Math.PI * 2)
        c.stroke()
      } else if (d.kind === 'adc') {
        c.arc(450, 365, 240, Math.PI, Math.PI * (1 + d.ratio))
        c.stroke()
        c.fillText(d.code + ' / ' + (2 ** d.resolution - 1), 450, 330)
      } else {
        const bits = d.levels || Array.from(d.value.toString(2).padStart(16, '0'), Number)
        const pitch = 800 / bits.length
        bits.forEach((b, i) => {
          c.fillText(b, 50 + (i + 0.5) * pitch, 405)
          c.lineTo(50 + i * pitch, 320 - b * 155)
          c.lineTo(50 + (i + 1) * pitch, 320 - b * 155)
        })
        c.stroke()
      }
    },
  }
}
async function mount() {
  try {
    const { inspector } = await import('./quadruped.js')
    model = inspector(canvas, accent, (i) => document.querySelectorAll('.switches button')[i].click())
  } catch {
    model = null
  }
  if (!model) model = diagram()
  else {
    for (const name of ['pointermove', 'keydown', 'pointerup', 'pointerdown'])
      canvas.addEventListener(name, schedule)
    $('#reorient').onclick = () => {
      model.reset()
      schedule()
    }
    $('#closer').onclick = () => {
      model.magnify(1.14)
      schedule()
    }
    $('#farther').onclick = () => {
      model.magnify(1 / 1.14)
      schedule()
    }
  }
  const scene = $('.scene')
  new ResizeObserver(() => {
    model.resize()
    schedule()
  }).observe(scene)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  }).observe(scene)
  document.addEventListener('visibilitychange', schedule)
  schedule()
}
mount()

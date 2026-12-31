import { particleField } from './particles.js'
import { carousel } from './carousel.js'

export function startBoard(onUnlock) {
  const root = document.documentElement
  const home = document.querySelector('#home')
  const stage = home.querySelector('.stage')
  const current = stage.querySelector('#current')
  const canvas = stage.querySelector('#robot')
  const button = stage.querySelector('#quadruped')
  const picker = stage.querySelector('.machines')
  const units = [...picker.querySelectorAll('[data-unit]')]
  const auto = picker.querySelector('.autoplay')
  const meter = auto.querySelector('.countdown')
  const en = root.lang === 'en'
  const cycle = carousel()
  const model = cycle.state
  let press = null,
    dragged = false
  let signal = -10
  const scopeButton = home.querySelector('#scope')
  const fx = current.getContext('2d')
  const still = () => root.dataset.motion === 'off'
  let w, h, x, y, scale, dpr, rgb, field, robot, seed, frameId, wait
  let scope = false,
    elapsed = 0,
    charge = -8,
    live = false,
    last = 0,
    taps = 0
  let cursor = [-2000, -2000],
    hx = 0,
    hy = 0
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function resetTaps() {
    clearTimeout(wait)
    taps = 0
    delete button.dataset.taps
  }
  function indicators() {
    units.forEach((unit, i) => {
      unit.setAttribute('aria-pressed', i === model.index)
      unit.classList.toggle('pending', i === model.destination && i !== model.index)
    })
    button.dataset.unit = model.index
    const label = units[model.index].getAttribute('aria-label')
    button.setAttribute('aria-label', label + (en ? ' • Send a signal' : ' • Sinyal gönder'))
    const action = model.paused
      ? en
        ? 'Resume automatic switching'
        : 'Otomatik geçişi sürdür'
      : en
        ? 'Pause automatic switching'
        : 'Otomatik geçişi duraklat'
    auto.setAttribute('aria-label', action)
    auto.classList.toggle('paused', model.paused)
    for (const b of picker.querySelectorAll('button')) b.title = b.getAttribute('aria-label')
  }
  function choose(unit, direction) {
    resetTaps()
    if (direction) cycle.step(direction)
    else if (model.index === unit && model.phase === 'show' && model.destination === unit) {
      cycle.react()
      charge = elapsed
    } else cycle.select(unit)
    if (still()) cycle.reset()
    indicators()
    paint(0)
  }
  picker.addEventListener('click', (e) => {
    const key = e.target.closest('button')
    if (!key) return
    if (key === auto) {
      model.paused = !model.paused
      indicators()
    } else choose(Number(key.dataset.unit), Number(key.dataset.step))
  })
  stage.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    if (!e.repeat) choose(null, e.key === 'ArrowRight' ? 1 : -1)
  })
  button.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    dragged = false
    press = { id: e.pointerId, x: e.clientX, y: e.clientY }
    button.setPointerCapture(e.pointerId)
  })
  button.addEventListener('pointerup', (e) => {
    if (e.pointerId !== press?.id) return
    const dx = e.clientX - press.x,
      dy = e.clientY - press.y
    press = null
    dragged = Math.hypot(dx, dy) > 12
    if (Math.abs(dx) > 39 && Math.abs(dx) > 1.25 * Math.abs(dy)) choose(null, dx < 0 ? 1 : -1)
  })
  button.addEventListener('lostpointercapture', () => {
    press = null
  })
  button.addEventListener('pointermove', () => cycle.delay(0.65))
  picker.addEventListener('pointerdown', () => cycle.delay(0.7))
  window.addEventListener('blur', () => {
    press = null
  })
  indicators()
  function compose() {
    const box = current.getBoundingClientRect()
    w = box.width
    h = box.height
    if (!w || !h) return
    const layout = getComputedStyle(stage)
    x = w * Number(layout.getPropertyValue('--x'))
    y = h * Number(layout.getPropertyValue('--y'))
    scale = w <= 740 ? Math.min(w / 485, h / 295) : Math.min(w / 990, h / 530, 1.76)
    dpr = Math.min(Math.max(devicePixelRatio || 1, 1.1), 1.65, Math.sqrt(3456000 / (w * h)))
    current.width = Math.ceil(w * dpr)
    current.height = Math.ceil(h * dpr)
    rgb = getComputedStyle(root).getPropertyValue('--rgb')
    current.style.maskImage =
      w <= 740
        ? 'linear-gradient(transparent 5%,#000 19%,#000 78%,transparent 94%)'
        : 'linear-gradient(transparent 1%,#000 15%,#000 85%,transparent 99%)'
    seed = 1808
    field = particleField(fx, { w, h, x, y, scale, rgb, random })
    if (still()) {
      cycle.reset()
      indicators()
    }
    robot?.resize()
    robot?.color(getComputedStyle(root).getPropertyValue('--accent').trim())
    paint(0)
    play()
  }
  function paint(dt) {
    if (!field) return
    if (!still()) {
      const prev = model.index,
        phase = model.phase
      cycle.tick(dt, !!press)
      if (prev !== model.index || phase !== model.phase) {
        if (model.phase === 'enter') charge = elapsed
        indicators()
      }
    }
    if (stage.dataset.phase !== model.phase) stage.dataset.phase = model.phase
    if (button.style.opacity !== String(model.opacity)) button.style.opacity = model.opacity
    meter.style.strokeDashoffset = 1 - model.progress
    fx.setTransform(dpr, 0, 0, dpr, 0, 0)
    fx.clearRect(0, 0, w, h)
    fx.translate(x, y)
    fx.scale(scale, scale)
    const burst = still() ? 10 : elapsed - charge
    const ease = 1 - Math.exp(-dt * 6)
    const tracking = cursor[0] > -1500
    hx += ((tracking ? Math.tanh(cursor[0] / 250) : 0) - hx) * ease
    hy += ((tracking ? Math.tanh(cursor[1] / 145) : 0) - hy) * ease
    fx.globalCompositeOperation = 'lighter'
    const a = button.clientWidth / scale
    const z = a * 0.235
    const grad = fx.createRadialGradient(0, z, 0, 0, z, a * 0.54)
    grad.addColorStop(0, 'rgba(' + rgb + ',.21)')
    grad.addColorStop(0.58, 'rgba(' + rgb + ',.046)')
    grad.addColorStop(1, 'rgba(' + rgb + ',0)')
    fx.fillStyle = grad
    fx.fillRect(-a, -a, a * 2, a * 2)
    // Project a scanning range sensor onto the ground, below the feet.
    fx.save()
    fx.translate(0, z)
    fx.scale(a, a * 0.255)
    for (let i = 1; i <= 8; i++) {
      const radius = 0.16 + i * 0.044
      fx.beginPath()
      fx.arc(0, 0, radius, 0, Math.PI * 2)
      fx.lineWidth = 0.0014
      fx.strokeStyle = 'rgba(' + rgb + ',' + (i === 6 ? 0.34 : 0.13) + ')'
      fx.stroke()
    }
    for (let i = 0; i < 100; i++) {
      const angle = (2 * Math.PI * i) / 100
      const radius = i % 5 ? 0.46 : 0.474
      fx.beginPath()
      fx.moveTo(0.45 * Math.cos(angle), 0.45 * Math.sin(angle))
      fx.lineTo(radius * Math.cos(angle), radius * Math.sin(angle))
      fx.strokeStyle = 'rgba(' + rgb + ',' + (i % 5 ? 0.24 : 0.7) + ')'
      fx.stroke()
    }
    for (let i = 0; i < 2; i++) {
      const angle = elapsed * 0.85 + i * Math.PI
      fx.beginPath()
      fx.arc(0, 0, 0.424, angle, angle + 0.63)
      fx.lineWidth = 0.003
      fx.strokeStyle = 'rgba(' + rgb + ',.87)'
      fx.stroke()
    }
    fx.restore()
    field(elapsed, still() ? [-2000, -2000] : cursor, burst, scope, still() ? 0.2 : dt)
    fx.globalCompositeOperation = 'source-over'
    // A quick sensor nod acknowledges taps even during an existing movement.
    const nod = Math.sin(Math.min(1, (elapsed - signal) / 0.7) * Math.PI) ** 2
    if (robot)
      robot.render(
        elapsed,
        still() ? 0 : hx,
        still() ? 0 : hy + 0.77 * nod,
        model.action,
        still(),
        model.index,
        model.travel,
        model.exit,
      )
    else button.style.translate = model.travel * 20 + '% 0'
  }
  function play() {
    cancelAnimationFrame(frameId)
    if (!live || document.hidden || still() || document.querySelector('dialog[open]')) return
    frameId = requestAnimationFrame((now) => {
      if (now - last >= 1000 / 38) {
        const dt = Math.min(0.065, (now - last) / 1000)
        elapsed += dt
        last = now
        paint(dt)
      }
      play()
    })
  }
  scopeButton.onclick = () => {
    scope = !scope
    scopeButton.setAttribute('aria-pressed', scope)
    if (still()) paint(0)
    else charge = elapsed
  }
  home.addEventListener('pointermove', (e) => {
    const box = current.getBoundingClientRect()
    cursor = [(e.clientX - box.left - x) / scale, (e.clientY - box.top - y) / scale]
  })
  home.addEventListener('pointerleave', () => (cursor = [-2000, -2000]))
  button.onclick = (event) => {
    if (event.detail && dragged) return
    cycle.react()
    signal = elapsed
    charge = elapsed
    clearTimeout(wait)
    button.dataset.taps = ++taps
    button.querySelectorAll('i').forEach((el, i) => el.classList.toggle('lit', i < taps))
    if (taps === 3) {
      resetTaps()
      onUnlock()
      return
    }
    wait = setTimeout(resetTaps, 1650)
  }
  new ResizeObserver(compose).observe(stage)
  new IntersectionObserver(([entry]) => {
    live = entry.isIntersecting
    play()
  }).observe(stage)
  document.addEventListener('visibilitychange', play)
  document.addEventListener('close', play, true)
  window.addEventListener('settings', compose)
  function fallback() {
    robot = null
    button.classList.remove('ready')
    for (const name of ['robot', 'humanoid', 'rover', 'drone']) new Image().src = name + '.webp'
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    fallback()
  })
  function loadModel() {
    import('./quadruped.js')
      .then(({ buildRobot }) => {
        robot = buildRobot(canvas, getComputedStyle(root).getPropertyValue('--accent').trim())
        if (robot) {
          button.style.translate = ''
          compose()
          button.classList.add('ready')
        } else fallback()
      })
      .catch((e) => {
        fallback()
        console.warn('Using the static robot illustration', e)
      })
  }
  canvas.addEventListener('webglcontextrestored', loadModel)
  loadModel()
}

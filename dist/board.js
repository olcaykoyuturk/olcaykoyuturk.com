import { particleField } from './particles.js'
import { carousel } from './carousel.js'

import { gestures } from './gestures.js'
export function startBoard(engine) {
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
  const posters = ['robot', 'humanoid', 'rover', 'drone'].map((name) => {
    const layer = document.createElement('span')
    layer.className = 'poster'
    layer.style.backgroundImage = 'url(' + name + '.webp)'
    layer.hidden = true
    button.prepend(layer)
    return layer
  })
  function showPosters() {
    posters.forEach((layer, i) => {
      const active = i === model.index
      layer.hidden = !active && i !== model.departing?.index
      if (layer.hidden) return
      const path = active ? model.motion : model.departing.motion
      layer.style.transform =
        'translate(' + ((path?.travel ?? 0) / 4.48) * 100 + '%, ' + -18 * (path?.lift ?? 0) + '%)'
    })
    button.classList.add('illustrated')
  }
  const scopeButton = home.querySelector('#scope')
  const fx = current.getContext('2d')
  const still = () => root.dataset.motion === 'off'
  let w, h, x, y, scale, dpr, rgb, field, robot, frameId
  let scope = false,
    elapsed = 0,
    charge = -8,
    live = false,
    last = 0
  let cursor = [-2000, -2000],
    hx = 0,
    hy = 0
  const controls = gestures(
    button,
    (dir) => choose(null, dir),
    () => {
      charge = elapsed
      model.progress = model.age = 0
    },
  )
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
    controls.clearLights()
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
  button.addEventListener('pointermove', () => cycle.delay(0.65))
  picker.addEventListener('pointerdown', () => cycle.delay(0.7))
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
    field = particleField(fx, { width: button.clientWidth, dpr, rgb })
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
    const response = still() ? null : controls.sample(dt, model.phase === 'show')
    if (!still()) {
      const prev = model.index,
        phase = model.phase
      cycle.tick(dt, response.busy)
      if (prev !== model.index || phase !== model.phase) {
        indicators()
      }
    }
    if (stage.dataset.phase !== model.phase) stage.dataset.phase = model.phase
    meter.style.strokeDashoffset = 1 - model.progress
    fx.setTransform(dpr, 0, 0, dpr, 0, 0)
    fx.clearRect(0, 0, w, h)
    fx.translate(x, y)
    field(elapsed, scope, dt, still())
    const burst = still() ? 10 : elapsed - charge
    const ease = 1 - Math.exp(-dt * 6)
    const tracking = cursor[0] > -1500
    hx += ((tracking ? Math.tanh(cursor[0] / 250) : 0) - hx) * ease
    hy += ((tracking ? Math.tanh(cursor[1] / 145) : 0) - hy) * ease
    const a = button.clientWidth / scale
    if (robot)
      robot.render(
        elapsed,
        still() ? 0 : hx,
        still() ? 0 : hy,
        model.action,
        still(),
        model.index,
        model.motion,
        model.departing,
        model.arrived,
        response,
        {
          dt,
          px: still() ? -5 : cursor[0] / a,
          py: still() ? -5 : cursor[1] / a,
          shock: Math.max(0, 1 - burst / 0.88),
        },
      )
    else showPosters()
  }
  function play() {
    cancelAnimationFrame(frameId)
    if (!live || document.hidden || still() || document.querySelector('dialog[open]')) return
    frameId = requestAnimationFrame((now) => {
      const fps = model.phase === 'show' ? 38 : 65
      if (now - last >= 1000 / fps) {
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
  new ResizeObserver(compose).observe(stage)
  new IntersectionObserver(([entry]) => {
    live = entry.isIntersecting
    play()
  }).observe(stage)
  document.addEventListener('visibilitychange', play)
  document.addEventListener('close', play, true)
  window.addEventListener('settings', compose)
  function fallback() {
    robot?.disposeField()
    robot = null
    button.classList.remove('ready')
    showPosters()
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
          compose()
          button.classList.add('ready')
          posters.forEach((el) => (el.hidden = true))
          const ready = robot
          engine
            .then((lab) => {
              if (!lab || robot !== ready) return
              robot.connectField(lab)
              paint(0)
            })
            .catch((err) => console.warn('Particle layer unavailable', err))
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

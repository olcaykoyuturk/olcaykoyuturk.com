import { orbit } from './orbit.js'
import { createYard } from './yard.js'

const duration = 10.8
const ease = (t, a, b) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
// Both trajectories are evaluated against the same clock. In the return
// journey the cubes stay on their new docks and the robots turn around.
export function dispatch(time, priority = 0) {
  const reverse = time % (duration * 2) >= duration
  const t = time % duration
  const vehicles = [0, 1].map((axis) => {
    const first = axis === priority
    const depart = first ? 1.85 : 1.95
    const arrive = first ? 6.05 : 8.5
    const distance = first
      ? 3.1 * ease(t, depart, arrive)
      : 0.44 * ease(t, depart, 3.13) + 2.66 * ease(t, 5.08, arrive)
    const start = reverse ? 4 : 0,
      end = 4 - start,
      sign = reverse ? -1 : 1
    const pos = start + sign * (0.45 + distance)
    const raise = ease(t, 0.5, 1.13)
    const lower = ease(t, arrive + 0.53, arrive + 1.16)
    const drop = arrive + 1.16
    const turn = ease(t, 1.13, 1.83)
    const extend = ease(t, arrive, arrive + 0.53)
    // The magnet approaches from above, then retracts after the cube lands.
    // End each leg in the exact starting pose of the next one.
    const clearance = 1 - ease(t, 0.06, 0.5) + ease(t, drop + 0.08, drop + 0.64)
    const attach = t >= 0.5 && t <= drop
    const facing = (axis * Math.PI) / 2 + (reverse ? Math.PI : 0)
    return {
      id: axis ? 'B' : 'A',
      axis,
      u: axis ? 2 : pos,
      v: axis ? pos : 2,
      pos,
      angle: facing + (1 - turn) * Math.PI,
      reach: 0.66 - 0.31 * (turn - extend),
      lift: 1 + 36 * (raise - lower) + 13 * clearance,
      cargo: attach,
      dock: t < 0.5 ? start - sign * 0.21 : end + sign * 0.21,
      scan: t < 0.5 ? 1 - ease(t, 0.18, 0.5) : t >= drop ? 1 - ease(t, drop, drop + 0.5) : 0,
      done: t > drop,
      waiting: !first && t >= 3.13 && t < 5.08,
      moving: t >= depart && t < arrive,
    }
  })
  const owner = t >= 2.7 && t < 7.65 ? (t < 5.08 ? priority : 1 - priority) : null
  return { vehicles, t, reverse, owner }
}

export function drawFleet(frame, txt) {
  const play = txt('Oynat', 'Play'),
    pause = txt('Duraklat', 'Pause')
  frame.innerHTML = `
    <div class="telemetry">
      <span><i></i><b></b></span>
      <button type="button" class="priority" title="${txt('Geçiş önceliğini değiştir', 'Swap crossing priority')}">${txt('Öncelik', 'Priority')} <strong>A</strong> ⇄</button>
    </div>
    <div class="fleet-map" tabindex="0" role="group" aria-label="${txt('CubeFleet sahnesi. Sürükleyerek veya ok tuşlarıyla döndür. Fare tekerleği veya artı ve eksi tuşlarıyla yakınlaştır.', 'CubeFleet scene. Drag or use the arrow keys to rotate. Zoom with the wheel or the plus and minus keys.')}" title="${txt('Döndürmek için sürükle · Yakınlaştırmak için tekerleği çevir · Kaydırmak için Shift ile sürükle', 'Drag to rotate · Scroll to zoom · Shift-drag to pan')}">
      <canvas class="sim" aria-hidden="true"></canvas>
    </div>
    <div class="transport">
      <button class="run" type="button"></button>
      <input type="range" aria-label="${txt('Simülasyon zamanı', 'Simulation time')}" min="0" max="2159" value="0">
      <span></span>
    </div>
    <div class="fleet-tools">
      <div class="camera-buttons">
        <button type="button" class="zoom-out" aria-label="${txt('Uzaklaş', 'Zoom out')}">−</button>
        <span class="zoom-value">100%</span>
        <button type="button" class="zoom-in" aria-label="${txt('Yaklaş', 'Zoom in')}">+</button>
        <button type="button" class="view-reset" aria-label="${txt('Görünümü sıfırla', 'Reset view')}" title="${txt('Görünümü sıfırla', 'Reset view')}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v6h6M3.4 10a9 9 0 1 1 1.2 7"/></svg></button>
      </div>
      <button type="button" class="play-fleet" aria-haspopup="dialog">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h8c3 0 4 1.5 5 6l1 5c.7 4-2.5 5-5 2l-2-2H9l-2 2c-2.5 3-5.7 2-5-2l1-5c1-4.5 2-6 5-6ZM6 10.5h4M8 8.5v4M15 11.5h.5M18 9.5h.5"/></svg>
        ${txt('Mini oyunu aç', 'Play CubeFleet Mini')}
      </button>
    </div>`
  const flatCanvas = frame.querySelector('canvas')
  const yard = createYard(flatCanvas)
  const view = orbit(frame, render)
  let viewport = null,
    requested = false
  async function initialiseScene() {
    if (requested) return
    requested = true
    const canvas = flatCanvas.cloneNode(false)
    try {
      const { createFleetScene } = await import('./quadruped.js')
      viewport = createFleetScene(canvas)
      if (!viewport) return
      canvas.addEventListener('webglcontextlost', () => {
        viewport = null
        canvas.replaceWith(flatCanvas)
        render()
      })
      flatCanvas.replaceWith(canvas)
      render()
    } catch (error) {
      console.warn('CubeFleet 3D unavailable', error)
      viewport = null
      canvas.replaceWith(flatCanvas)
      render()
    }
  }
  const desc = frame.querySelector('.telemetry b'),
    lamp = frame.querySelector('.telemetry i')
  const button = frame.querySelector('.run'),
    slider = frame.querySelector('input')
  const order = frame.querySelector('.priority'),
    clock = frame.querySelector('.transport span')
  const reduced = () => document.documentElement.dataset.motion === 'off'
  let active = false,
    running = !reduced(),
    time = reduced() ? 3.93 : 0,
    priority = 0,
    requestedOrder = 0,
    raf,
    previous
  let colors
  function palette() {
    const primary = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    colors = [primary, document.documentElement.dataset.theme === 'amber' ? '#6cdaff' : '#ffab5f']
    frame.style.setProperty('--unit-b', colors[1])
  }
  function render() {
    const state = dispatch(time, priority)
    const { vehicles, t, owner } = state
    const first = vehicles[priority],
      second = vehicles[1 - priority]
    const reserved = owner !== null
    const label =
      t < 1.85
        ? t < 0.5
          ? txt('Kollar yaklaşıyor', 'Approaching cubes')
          : txt('Küpler alınıyor', 'Picking up')
        : second.waiting
          ? txt(
              first.id + ' geçiyor · ' + second.id + ' bekliyor',
              first.id + ' crossing · ' + second.id + ' waiting',
            )
          : second.done
            ? txt('Teslim edildi', 'Delivered')
            : !second.moving && first.done
              ? txt(second.id + ' küpü bırakıyor', second.id + ' unloading')
              : reserved && owner === second.axis
                ? txt(second.id + ' geçiyor', second.id + ' crossing')
                : txt('Taşınıyor', 'In transit')
    if (desc.textContent !== label) {
      desc.replaceChildren(
        ...label.split(/(\b[AB]\b)/).map((word) => {
          if (word !== 'A' && word !== 'B') return word
          const mark = document.createElement('strong')
          mark.className = 'unit-' + word
          mark.textContent = word
          return mark
        }),
      )
    }
    lamp.style.background = colors[reserved ? owner : priority]
    if (viewport) viewport(state, colors, view)
    else drawFlat(vehicles, t, owner)
    slider.value = Math.min(+slider.max, Math.round(time * 100))
    slider.style.setProperty('--fraction', (time / (duration * 2)) * 100 + '%')
    const value = '00:' + String(Math.floor(time)).padStart(2, '0')
    if (clock.textContent !== value) clock.textContent = value
    slider.setAttribute('aria-valuetext', value)
  }
  function drawFlat(vehicles, t, owner) {
    yard.start(view)
    for (const r of vehicles) {
      const color = colors[r.axis]
      for (const i of r.axis ? [2, 22] : [10, 14]) yard.pad(i, color)
      const path = r.axis
        ? [
            [2, 0],
            [2, 4],
          ]
        : [
            [0, 2],
            [4, 2],
          ]
      yard.route(time < duration ? path : path.reverse(), color, time)
      if (!r.cargo) yard.crate(r.axis ? 2 : r.dock, r.axis ? r.dock : 2, 1, color)
    }
    if (owner !== null) {
      yard.pad(12, colors[owner], '', 0.435)
      yard.ping(12, colors[owner], (t * 1.3) % 1)
    }
    for (const r of vehicles.sort((a, b) => yard.depth(a) - yard.depth(b))) {
      if (r.waiting)
        yard.ping(time < duration ? (r.axis ? 7 : 11) : r.axis ? 17 : 13, colors[r.axis], (t * 1.8) % 1)
      yard.robot({ ...r, col: colors[r.axis] })
    }
  }
  function orderDisplay() {
    const next = requestedOrder !== priority
    order.firstChild.textContent = next ? txt('Sıradaki ', 'Next ') : txt('Öncelik ', 'Priority ')
    const symbol = order.querySelector('strong')
    symbol.textContent = requestedOrder ? 'B' : 'A'
    symbol.className = 'unit-' + symbol.textContent
    order.title = next
      ? txt('Sonraki geçiş için seçildi', 'Selected for the next crossing')
      : txt('Geçiş önceliğini değiştir', 'Swap crossing priority')
  }
  function frameTick(now) {
    if (!active || !running || document.hidden || document.querySelector('dialog[open]')) return
    if (previous === undefined) previous = now
    if (now - previous >= 1000 / 40) {
      time = (time + Math.min(0.09, (now - previous) / 1000)) % (duration * 2)
      if (time % duration < 1.85 && priority !== requestedOrder) {
        priority = requestedOrder
        orderDisplay()
      }
      previous = now
      render()
    }
    raf = requestAnimationFrame(frameTick)
  }
  function sync() {
    cancelAnimationFrame(raf)
    previous = undefined
    button.setAttribute('aria-label', running ? pause : play)
    button.title = running ? pause : play
    button.dataset.playing = running
    render()
    if (active && running) raf = requestAnimationFrame(frameTick)
  }
  button.onclick = () => {
    running = !running
    sync()
  }
  order.onclick = () => {
    requestedOrder = 1 - requestedOrder
    // Never teleport a moving vehicle on a priority change.
    if (!running || time % duration < 1.85) priority = requestedOrder
    orderDisplay()
    sync()
  }
  slider.oninput = () => {
    running = false
    time = Number(slider.value) / 100
    priority = requestedOrder
    orderDisplay()
    sync()
  }
  palette()
  orderDisplay()
  sync()
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting
    sync()
  }).observe(frame)
  const preload = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      preload.disconnect()
      initialiseScene()
    },
    { rootMargin: '80px' },
  )
  preload.observe(frame)
  new ResizeObserver(() => {
    if (!running && active) render()
  }).observe(frame)
  document.addEventListener('visibilitychange', sync)
  document.addEventListener('close', sync, true)
  let wasReduced = reduced()
  window.addEventListener('settings', () => {
    if (wasReduced !== reduced()) {
      wasReduced = reduced()
      running = !wasReduced
    }
    palette()
    sync()
  })
}

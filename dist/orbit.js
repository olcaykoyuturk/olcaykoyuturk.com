// Camera input is independent of the simulation clock. The same normalized
// view also drives the low-power 2D renderer.
const home = { yaw: Math.PI / 4, pitch: Math.atan2(6.53, Math.hypot(7, 7)), zoom: 1, x: 0, y: 0 }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export function orbit(frame, draw, initial = home, surface = frame.querySelector('.fleet-map')) {
  const minus = frame.querySelector('.zoom-out'),
    plus = frame.querySelector('.zoom-in')
  const reset = frame.querySelector('.view-reset'),
    amount = frame.querySelector('.zoom-value')
  const view = { ...initial },
    touches = new Map()
  const min = 0.75,
    max = 3
  let raf = 0
  function refresh() {
    const limit = Math.max(0, view.zoom - 1) * 0.49
    view.x = clamp(view.x, -limit, limit)
    view.y = clamp(view.y, -limit, limit)
    view.pitch = clamp(view.pitch, 0.22, 1.42)
    amount.textContent = Math.round(view.zoom * 100) + '%'
    minus.disabled = view.zoom <= min
    plus.disabled = view.zoom >= max
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        draw()
      })
  }
  function turn(dx, dy) {
    view.yaw -= dx
    view.pitch += dy
    refresh()
  }
  function zoom(factor, x = 0, y = 0) {
    const next = clamp(view.zoom * factor, min, max)
    const ratio = next / view.zoom
    view.x = x - (x - view.x) * ratio
    view.y = y - (y - view.y) * ratio
    view.zoom = next
    refresh()
  }
  function restore() {
    Object.assign(view, initial)
    refresh()
  }
  plus.onclick = () => zoom(1.2)
  minus.onclick = () => zoom(1 / 1.2)
  reset.onclick = restore
  // A wheel gesture already scrolling the page should pass through the camera.
  // A fresh gesture over the view (or a deliberate click) still zooms.
  let lastScroll = -Infinity
  window.addEventListener(
    'scroll',
    () => {
      lastScroll = performance.now()
    },
    { passive: true },
  )
  surface.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY || performance.now() - lastScroll < 200) return
      if ((view.zoom <= min && e.deltaY > 0) || (view.zoom >= max && e.deltaY < 0)) return
      e.preventDefault()
      const b = surface.getBoundingClientRect()
      const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? b.height : 1)
      zoom(
        Math.exp(-clamp(d, -160, 160) * 0.0019),
        (e.clientX - b.left) / b.width - 0.5,
        (e.clientY - b.top) / b.height - 0.5,
      )
    },
    { passive: false },
  )
  surface.onpointerdown = (e) => {
    if (e.button !== 0 || touches.size >= 2) return
    lastScroll = -Infinity
    surface.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    surface.classList.add('grabbing')
  }
  surface.onpointermove = (e) => {
    const prev = touches.get(e.pointerId)
    if (!prev) return
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y
    const b = surface.getBoundingClientRect()
    if (touches.size === 2) {
      const other = [...touches.values()].find((p) => p !== prev)
      const before = Math.hypot(prev.x - other.x, prev.y - other.y)
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y)
      view.x += dx / (2 * b.width)
      view.y += dy / (2 * b.height)
      zoom(
        before > 2 ? after / before : 1,
        ((e.clientX + other.x) / 2 - b.left) / b.width - 0.5,
        ((e.clientY + other.y) / 2 - b.top) / b.height - 0.5,
      )
    } else if (e.shiftKey && view.zoom > 1) {
      view.x += dx / b.width
      view.y += dy / b.height
      refresh()
    } else turn((dx * 4.8) / b.width, (dy * 2.5) / b.height)
    prev.x = e.clientX
    prev.y = e.clientY
  }
  function release(e) {
    touches.delete(e.pointerId)
    if (!touches.size) surface.classList.remove('grabbing')
  }
  surface.onpointerup = surface.onpointercancel = surface.onlostpointercapture = release
  surface.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const actions = {
      ArrowLeft: () => turn(-0.15, 0),
      ArrowRight: () => turn(0.15, 0),
      ArrowUp: () => turn(0, 0.12),
      ArrowDown: () => turn(0, -0.12),
      '+': () => zoom(1.2),
      '=': () => zoom(1.2),
      '-': () => zoom(1 / 1.2),
      Home: restore,
      0: restore,
    }
    if (Object.hasOwn(actions, e.key)) {
      e.preventDefault()
      actions[e.key]()
    }
  }
  return view
}

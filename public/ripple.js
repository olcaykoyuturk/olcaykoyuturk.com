// A shallow field of points. Each point has its own damped displacement from
// the moving surface, so a sweep leaves a short wake that springs back.
export function ripple(button) {
  const canvas = button.querySelector('canvas'),
    ctx = canvas.getContext('2d')
  const html = document.documentElement
  const still = () => html.dataset.motion === 'off'
  const clamp = (v) => Math.min(1, Math.max(0, v))
  const mark = new Path2D(document.querySelector('.mark path').getAttribute('d'))
  const samples = []
  for (let x = 0.5; x < 76; x++)
    for (let y = 0.5; y < 40; y++)
      if (ctx.isPointInPath(mark, x, y, 'evenodd')) samples.push([x - 38, y - 20])
  let w,
    h,
    dpr,
    rgb,
    points,
    frame,
    last,
    visible = false,
    time = 0
  let pointer = null,
    down = null,
    key = false,
    identity = still() ? 1 : 0,
    charge = 0,
    press = 0,
    linger = 0
  const waves = []
  const spark = document.createElement('canvas')
  spark.width = spark.height = 36
  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    dpr = w < 400 ? 2 : Math.min(devicePixelRatio || 1, 2)
    canvas.width = w * dpr
    canvas.height = h * dpr
    rgb = getComputedStyle(html).getPropertyValue('--rgb')
    const pen = spark.getContext('2d')
    const glow = pen.createRadialGradient(18, 18, 0, 18, 18, 18)
    for (const [r, a] of [
      [0, 1],
      [0.13, 0.95],
      [0.23, 0.41],
      [0.5, 0.083],
      [1, 0],
    ])
      glow.addColorStop(r, 'rgba(' + rgb + ',' + a + ')')
    pen.clearRect(0, 0, 36, 36)
    pen.fillStyle = glow
    pen.fillRect(0, 0, 36, 36)
    // Each sampled point in the actual header logo gets a unique particle.
    // Assign them in column order so the wave folds into the mark without crossing itself.
    const rows = 21
    const cols = Math.ceil(samples.length / rows) + 32
    const count = rows * cols
    let seed = 76
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    points = Array.from({ length: count }, (_, i) => {
      const index = Math.floor((i * samples.length) / count)
      const lit = index !== Math.floor(((i - 1) * samples.length) / count)
      return {
        u: Math.floor(i / rows) / (cols - 1),
        v: (i % rows) / (rows - 1),
        dx: 0,
        dy: 0,
        vx: 0,
        vy: 0,
        weight: rnd(),
        badge: lit ? samples[index] : null,
      }
    })
    if (still()) {
      identity = 1
      charge = 0
      waves.length = 0
    }
    draw(0)
    sync()
  }
  function draw(dt) {
    if (!w || !h) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = 'rgb(' + rgb + ')'
    time += dt
    while (waves.length && time - waves[0].time > 1.8) waves.shift()
    const active = down !== null || key
    press = active ? press + dt : 0
    if (press > 0.34) linger = time + 0.42
    const held = press > 0.32 || time < linger
    const reveal = clamp((innerHeight - canvas.getBoundingClientRect().top) / h)
    if (!still()) {
      identity += ((held ? 1 : reveal * reveal * (3 - 2 * reveal)) - identity) * (1 - Math.exp(-dt * 8))
      charge += (Number(held) - charge) * (1 - Math.exp(-dt * 6))
    }
    const stamp = clamp((identity - 0.04) / 0.94)
    const width = Math.min(w * 0.62, h * 1.1) * (1 + 0.08 * charge)
    const center = w / 2
    const px = pointer?.x ?? -400,
      py = pointer?.y ?? -400
    const radius = Math.min(h * 0.41, 96)
    const damp = Math.exp(-dt * 8.5)
    for (const p of points) {
      const { u, v, weight } = p
      const z = v - 0.5
      let x = w * (0.5 + (u - 0.5) * (1 + 0.14 * v)) + 11 * Math.sin(12 * u + time * 0.32 + z)
      const a = 9.6 * u - 2.9 * z + time * 0.64
      const b = 14 * u + 3.4 * z - time * 0.58
      let y =
        h * (0.5 + 0.36 * z + 0.15 * Math.sin(a) + 0.087 * Math.sin(b) + 0.056 * Math.cos(a * 1.61 - 1.3 * z))
      const t = p.badge ? clamp(stamp * 1.25 - weight * 0.25) : 0
      if (t > 0) {
        x += (center + (p.badge[0] * width) / 76 - x) * t
        y += (h / 2 + (p.badge[1] * width) / 76 - y) * t
      }
      const dx = x - px,
        dy = y - py
      const pull = Math.max(0, 1 - (dx * dx + dy * dy) / (radius * radius)) ** 2
      const strength = pull * (active ? -1.6 : 1.25) * (1 - charge)
      p.vx += (strength * (dx + dy * 0.49) - p.dx) * dt * 89
      p.vy += (strength * (dy - dx * 0.49) - p.dy) * dt * 89
      p.dx += (p.vx *= damp) * dt
      p.dy += (p.vy *= damp) * dt
      let wake = 0
      for (const wave of waves) {
        const age = time - wave.time,
          dist = Math.hypot(x - wave.x, y - wave.y)
        const edge = (dist - age * 465) / 36
        if (Math.abs(edge) < 3) wake += Math.cos(edge * 1.9) * Math.exp(-edge * edge * 0.73 - age * 1.48)
      }
      const X = x + p.dx,
        Y = y + p.dy - wake * h * 0.14
      const edge = clamp(Math.min(u, 1 - u) * 6)
      const crest = Math.abs(wake)
      let alpha = (0.16 + 0.27 * weight + 0.21 * v + 0.14 * Math.cos(a + b)) * edge
      let size = 0.7 + 0.7 * v + weight * 0.5
      if (p.badge) {
        const sheen = Math.max(0, Math.sin(time * 1.45 - x * 0.026 + y * 0.013)) ** 8
        alpha += (0.55 + weight * 0.21 + sheen * 0.25 + charge * 0.22 - alpha) * t
        size += ((width / 76) * (0.55 + charge * 0.15) - size) * t
      } else {
        alpha *= 1 - stamp * (1 - 0.5 * clamp((Math.abs(x - center) / width - 0.3) * 4))
      }
      alpha += (crest * 0.75 + pull * 0.52 * (1 - charge)) * edge
      size += crest * 0.85 + pull * 0.62 * (1 - charge)
      ctx.globalAlpha = clamp(alpha) * clamp(Math.min(Y, h - Y) / (h * 0.115))
      if (ctx.globalAlpha < 0.01) continue
      if (weight > 0.84 || crest > 0.2 || (charge > 0.74 && weight > 0.5)) {
        const s = size * 3.15
        ctx.drawImage(spark, X - s, Y - s, s * 2, s * 2)
      } else ctx.fillRect(X - size / 2, Y - size / 2, size, size)
    }
    ctx.globalAlpha = 1
  }
  function run(now) {
    if (document.querySelector('dialog[open]')) return
    if (now - last > 24) {
      draw(Math.min(0.048, (now - last) / 1000))
      last = now
    }
    frame = requestAnimationFrame(run)
  }
  function sync() {
    cancelAnimationFrame(frame)
    last = performance.now()
    if (visible && !still() && !document.hidden) frame = requestAnimationFrame(run)
  }
  function locate(e) {
    const r = canvas.getBoundingClientRect()
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  function impulse() {
    if (still()) {
      identity = identity > 0.5 ? 0 : 1
      draw(0)
    } else {
      waves.push({ time, x: pointer?.x ?? w / 2, y: pointer?.y ?? h / 2 })
      if (waves.length > 3) waves.shift()
    }
  }
  button.onpointermove = locate
  button.onpointerleave = () => {
    if (down === null) pointer = null
  }
  button.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    locate(e)
    down = e.pointerId
    button.setPointerCapture(down)
    impulse()
  }
  button.onlostpointercapture = button.onpointercancel = () => {
    down = pointer = null
  }
  button.onpointerup = (e) => {
    if (e.pointerId === down) {
      down = null
      if (!still()) impulse()
    }
  }
  button.oncontextmenu = (e) => e.preventDefault()
  button.onkeydown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (!key) impulse()
      key = true
    }
  }
  button.onkeyup = button.onblur = () => {
    key = false
  }
  button.onclick = (e) => {
    if (!e.detail && !key) impulse()
  }
  window.addEventListener('blur', () => {
    down = pointer = null
    key = false
  })
  new ResizeObserver(resize).observe(button)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    // Avoid leaving a bent or half-formed logo when a quick scroll pauses the canvas.
    if (!visible && !still() && points) {
      waves.length = 0
      charge = press = linger = 0
      pointer = down = null
      key = false
      for (const p of points) p.dx = p.dy = p.vx = p.vy = 0
      identity = 1
      draw(0)
      identity = 0
    }
    sync()
  }).observe(button)
  document.addEventListener('visibilitychange', sync)
  document.addEventListener('close', sync, true)
  window.addEventListener('settings', resize)
}

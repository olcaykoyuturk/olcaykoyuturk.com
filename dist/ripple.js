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
    cols,
    rows,
    points,
    frame,
    last,
    visible = false,
    time = 0
  let pointer = null,
    down = null,
    key = false,
    identity = 0,
    press = 0,
    linger = 0
  const waves = []
  const spark = document.createElement('canvas')
  spark.width = spark.height = 36
  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    dpr = Math.min(devicePixelRatio || 1, 2)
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
    cols = Math.ceil(Math.min(356, w / 5.3))
    rows = w < 620 ? 19 : 26
    let seed = 76
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    points = Array.from({ length: cols * rows }, (_, i) => {
      const u = (i % cols) / (cols - 1),
        v = Math.floor(i / cols) / (rows - 1)
      const sample = samples[Math.floor(rnd() * samples.length)]
      return {
        u,
        v,
        dx: 0,
        dy: 0,
        vx: 0,
        vy: 0,
        weight: rnd(),
        badge: sample,
        lit: rnd() < (w < 620 ? 0.73 : 0.26),
      }
    })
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
    if (press > 0.51) linger = time + 0.88
    const show = press > 0.35 || time < linger
    identity += (Number(show) - identity) * (1 - Math.exp(-dt * (show ? 6 : 4)))
    const stamp = clamp((identity - 0.1) / 0.86)
    const width = Math.min(w * 0.86, h * 1.3)
    const center = w / 2
    const px = pointer?.x ?? -400,
      py = pointer?.y ?? -400
    const radius = Math.min(h * 0.76, 136)
    const damp = Math.exp(-dt * 8.5)
    for (const p of points) {
      const { u, v, weight } = p
      const z = v - 0.5
      const x = w * (0.5 + (u - 0.5) * (1 + 0.14 * v)) + 11 * Math.sin(12 * u + time * 0.32 + z)
      const a = 9.6 * u - 2.9 * z + time * 0.64
      const b = 14 * u + 3.4 * z - time * 0.58
      const y =
        h * (0.5 + 0.36 * z + 0.15 * Math.sin(a) + 0.087 * Math.sin(b) + 0.056 * Math.cos(a * 1.61 - 1.3 * z))
      const dx = x - px,
        dy = y - py
      const pull = Math.max(0, 1 - (dx * dx + dy * dy) / (radius * radius)) ** 2
      const strength = pull * (active ? -2.3 : 1.73)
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
      let X = x + p.dx,
        Y = y + p.dy - wake * h * 0.235
      const edge = clamp(Math.min(u, 1 - u) * 10)
      let alpha =
        (0.22 + 0.32 * weight + 0.3 * v + 0.23 * Math.cos(a + b) + Math.abs(wake) * 0.85 + pull * 0.94) * edge
      let size = 0.68 + 0.97 * v + weight * 0.52 + Math.abs(wake) * 1.25 + pull * 1.26
      if (stamp > 0) {
        if (p.lit) {
          const t = clamp(stamp * 1.29 - weight * 0.29)
          X += (center + (p.badge[0] * width) / 76 - X) * t
          Y += (h / 2 + (p.badge[1] * width) / 76 - Y) * t
          alpha += (0.74 - alpha) * t
          size += ((width / 76) * 0.69 - size) * t
        } else alpha *= 1 - stamp * clamp(1.4 - Math.abs(x - center) / width)
      }
      ctx.globalAlpha = clamp(alpha) * clamp(Math.min(Y, h - Y) / (h * 0.115))
      if (weight > 0.85 || size > 2.32 || Math.abs(wake) > 0.2) {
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
  new ResizeObserver(resize).observe(button)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(button)
  document.addEventListener('visibilitychange', sync)
  document.addEventListener('close', sync, true)
  window.addEventListener('settings', resize)
}

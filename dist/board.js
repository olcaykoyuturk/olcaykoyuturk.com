// Orthographic circuit scene. The copper, moulding and gull-wing leads are
// rasterised on resize. Only signal packets and suspended dust need new frames.
export function startBoard(onUnlock) {
  const root = document.documentElement
  const stage = document.querySelector('.stage')
  const board = document.querySelector('#board')
  const current = document.querySelector('#current')
  const chip = document.querySelector('#chip')
  const base = board.getContext('2d')
  const fx = current.getContext('2d')
  const tau = Math.PI * 2
  let w, h, x, y, scale, dpr, rgb, seed, routes, particles, glows
  let frameId,
    live = true,
    last = 0,
    elapsed = 0,
    charge = -5,
    taps = []
  let cursor = [-2000, -2000]
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const tint = (a) => 'rgba(' + rgb + ',' + a + ')'
  const axes = (u, v, z = 0) => [0.7986 * u - 0.6018 * v, (0.6018 * u + 0.7986 * v) * 0.672 - 0.74 * z + 25]
  const local = (side, u, v, z = 0) => {
    for (let i = 0; i < side; i++) [u, v] = [-v, u]
    return axes(u, v, z)
  }
  function line(c, points, fill, stroke, width = 1) {
    c.beginPath()
    for (const p of points) c.lineTo(...p)
    if (fill) {
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke()
    }
  }
  function grad(a, b, colors) {
    const g = base.createLinearGradient(...a, ...b)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  function disk(c, p, r, fill, outline, width = 1) {
    c.beginPath()
    c.arc(...p, r, 0, tau)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (outline) {
      c.strokeStyle = outline
      c.lineWidth = width
      c.stroke()
    }
  }
  function flare(c, [a, b], r, alpha, aspect = 1) {
    c.save()
    c.translate(a, b)
    c.scale(1, aspect)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, tint(alpha))
    g.addColorStop(0.27, tint(alpha * 0.49))
    g.addColorStop(1, tint(0))
    c.fillStyle = g
    c.fillRect(-r, -r, 2 * r, 2 * r)
    c.restore()
  }
  function wire(points, level, width) {
    const strength = level ** 2
    if (level > 0.51) {
      line(base, points, null, tint(0.03 * strength), 13)
      line(base, points, null, tint(0.095 * strength), 4)
    }
    line(base, points, null, tint(0.075 + 0.78 * strength), width)
    const end = points.at(-1)
    if (rnd() > 0.36) {
      disk(base, end, 2.3, '#060f11', tint(0.25 + 0.6 * strength), 0.78)
      if (level > 0.65) {
        flare(base, end, 10, 0.58)
        disk(base, end, 1.2, '#d7fff9')
      }
    }
    if (level > 0.32) {
      let total = 0
      const seg = points.slice(1).map(([a, b], i) => {
        const [u, v] = points[i]
        const len = Math.hypot(a - u, b - v)
        total += len
        return { x: u, y: v, dx: (a - u) / len, dy: (b - v) / len, len }
      })
      routes.push({ seg, total, phase: rnd(), speed: (rnd() * 70 + 60) * (rnd() < 0.35 ? -1 : 1), strength })
    }
  }
  function copper() {
    flare(base, [0, 12], 470, 0.15, 0.82)
    // Pads and traces stay on the same plane as the leads.
    for (let side = 0; side < 4; side++) {
      const p = (u, v) => local(side, u, v)
      for (let i = -36; i <= 36; i++) {
        const d = i * 14,
          start = 152 + Math.abs(d)
        for (let j = 0; j < 6; j++) {
          if (rnd() > 0.48) continue
          const pos = p(start + 14 * j, d)
          disk(base, pos, 1, null, tint(0.18), 0.6)
        }
      }
      for (let i = -27; i < 28; i++) {
        const lane = i * 9.5,
          sign = i < 0 ? -1 : 1
        const begin = 154 + Math.max(0, Math.abs(i) - 11) * 10
        const a = begin + 9 + Math.floor(rnd() * 7) * 10
        const b = 14 + rnd() * 77
        const c = sign * (Math.abs(i) * 5 + rnd() * 52 + 12)
        const d = a + Math.abs(c) + b
        const e = sign * (18 + rnd() * 55)
        const points = [
          p(begin, lane),
          p(a, lane),
          p(a + Math.abs(c), lane + c),
          p(d, lane + c),
          p(d + Math.abs(e), lane + c + e),
          p(d + Math.abs(e) + 30 + rnd() * 245, lane + c + e),
        ]
        const end = 2 + Math.floor(rnd() * 5)
        wire(points.slice(0, end), rnd() * (Math.abs(i) > 12 ? 0.51 : 0.91), 0.42 + rnd() * 0.68)
        if (Math.abs(i) > 11) continue
        const pos = p(140, lane)
        line(base, [p(132, lane), p(156, lane)], null, '#071013', 7)
        line(base, [p(132, lane), p(156, lane)], null, tint(0.6), 4.9)
        flare(base, pos, 16, 0.34)
      }
    }
    // Fine concentric board markings and via arrays near the package corners.
    for (let k = 0; k < 4; k++) {
      const p = (u, v) => local(k, u, v)
      for (let i = 0; i < 5; i++) {
        const q = 133 + i * 6
        line(base, [p(111, q), p(q - 6, q), p(q, q - 6), p(q, 111)], null, tint(0.3 - i * 0.045), 0.75)
      }
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          const q = p(143 + i * 9, 166 + j * 9)
          disk(base, q, 1.4, '#071113', tint(0.27), 0.65)
        }
    }
    flare(base, [0, 30], 273, 0.33, 0.645)
    for (let k = 0; k < 4; k++)
      for (let i = -4; i <= 4; i++) flare(base, local(k, 122, i * 25), 47, 0.38, 0.66)
  }
  function lead(side, v) {
    const p = (u, b, z) => local(side, u, v + b, z)
    const shape = [
      [115, 31],
      [127, 31],
      [130, 30],
      [133, 26],
      [136, 10],
      [138, 7],
      [149, 7],
      [151, 5],
      [151, 3],
      [137, 3],
      [133, 6],
      [129, 24],
      [127, 26],
      [115, 26],
    ]
    const front = side === 0 || side === 3 ? 2.98 : -2.98
    line(
      base,
      shape.map(([u, z]) => p(u, front, z)),
      '#0d1b22',
      '#071317',
      0.48,
    )
    const colors = [
      '#728f95',
      '#b8dbde',
      '#edffff',
      '#548389',
      '#256768',
      '#62b4ad',
      '#b9dddb',
      '#35595d',
      '#0a2d32',
      '#091e26',
    ]
    for (let i = 0; i < 9; i++) {
      const [u, z] = shape[i],
        [a, b] = shape[i + 1]
      const color = grad(p(u, -front, z), p(u, front, z), ['#20333b', colors[i], colors[i], '#b8f8e9'])
      line(base, [p(u, -front, z), p(a, -front, b), p(a, front, b), p(u, front, z)], color)
    }
    line(
      base,
      shape.slice(0, 8).map(([u, z]) => p(u, front, z)),
      null,
      '#bbfff9aa',
      0.55,
    )
  }
  function moulding() {
    const corners = (size, z, b = 7) =>
      [
        [size - b, size],
        [-size + b, size],
        [-size, size - b],
        [-size, -size + b],
        [-size + b, -size],
        [size - b, -size],
        [size, -size + b],
        [size, size - b],
      ].map(([u, v]) => axes(u, v, z))
    function slab(a, z, b, t, light, dark, edge) {
      const up = corners(b, t),
        lo = corners(a, z)
      for (let i of [0, 6, 1, 7, 5]) {
        const j = (i + 1) % 8
        line(base, [up[i], up[j], lo[j], lo[i]], i === 0 ? light : i === 6 ? dark : edge)
      }
      line(base, up, '#101518')
    }
    const bevel = grad([-146, 32], [150, 35], ['#4c686b', '#1a2329', '#142126', '#4d6767', '#101d22'])
    const side = grad([0, 0], [0, 120], ['#060a0c', '#142127', '#253336', '#0a1116'])
    slab(114, 5, 120, 25, side, '#0e181e', '#1d2b32')
    slab(120, 25, 120, 31, '#04080c', '#04080c', '#172127')
    slab(120, 31, 118, 49, bevel, side, '#1c2c31')
    slab(118, 49, 114, 54, '#718689', '#305056', '#637779')
    // Edge seam, recessed die and graphite top.
    const lip = corners(114, 54)
    line(
      base,
      [...lip, lip[0]],
      grad([-140, 0], [145, 45], ['#2e3e46', '#121b22', '#081318']),
      '#93b9bba1',
      1,
    )
    slab(110, 54, 108, 57, '#06090d', '#0a1316', '#34434b')
    const top = corners(108, 57)
    const resin = grad([-70, -119], [40, 72], ['#35454b', '#202b31', '#141c23', '#0f151a'])
    line(base, [...top, top[0]], resin, '#61757e', 0.8)
    base.save()
    base.clip()
    // Seeded grain avoids the plastic look of flat fills.
    const grain = document.createElement('canvas')
    grain.width = grain.height = 240
    const gc = grain.getContext('2d')
    const img = gc.createImageData(240, 240)
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = img.data[i + 1] = img.data[i + 2] = rnd() > 0.5 ? 255 : 0
      img.data[i + 3] = rnd() * 17
    }
    gc.putImageData(img, 0, 0)
    base.scale(0.44, 0.44)
    base.fillStyle = base.createPattern(grain, 'repeat')
    base.fillRect(-450, -350, 900, 650)
    base.restore()
    const P = (u, v) => axes(u, v, 57)
    base.save()
    base.transform(0.7986, 0.6018 * 0.672, -0.6018, 0.7986 * 0.672, ...P(0, 0))
    disk(base, [-88, -88], 5, '#0c151b', '#719396', 0.8)
    disk(base, [-88, -88], 2.6, tint(0.9))
    flare(base, [-88, -88], 16, 0.4)
    base.fillStyle = '#98a7af'
    base.textAlign = 'center'
    base.font = '7px monospace'
    base.fillText('O K   /   E S P 3 2', 0, 65)
    for (let j = 0; j < 56; j++) {
      const a = 1 + rnd() * 1.2
      if (rnd() > 0.46) {
        base.fillStyle = '#a5bdc59c'
        base.fillRect(j * 1.56 - 43, 75, a, 7)
      }
    }
    // Screen print and the illuminated custom monogram.
    base.translate(-57, -40)
    base.scale(1.5, 1.5)
    const logo = new Path2D(document.querySelector('.mark path').getAttribute('d'))
    base.shadowColor = '#000'
    base.shadowBlur = 4
    base.shadowOffsetY = 2
    base.fillStyle = '#060a0d'
    base.fill(logo, 'evenodd')
    base.shadowOffsetY = 0
    base.shadowBlur = 18 * scale * dpr
    base.shadowColor = tint(0.7)
    base.fillStyle = tint(0.98)
    base.fill(logo, 'evenodd')
    base.shadowBlur = 4 * scale * dpr
    base.fillStyle = '#e0fffc'
    base.fill(logo, 'evenodd')
    base.restore()
  }
  function specks() {
    particles = []
    glows = []
    for (let i = 0; i < 4300; i++) {
      const a = rnd() * tau,
        dist = 120 + Math.pow(rnd(), 1.8) * 610
      const u = Math.cos(a) * dist,
        v = Math.sin(a) * dist * 0.85
      if (Math.abs(u) * 0.63 + Math.abs(v) < 134) continue
      const alpha = (0.12 + 0.88 * rnd()) * (1 - Math.min(1, dist / 720))
      const r = 0.14 + rnd() ** 4 * 1.05
      if (i % 10 === 0) particles.push([u, v, r, alpha, rnd() * 6, rnd() * 2])
      else if (i % 57 === 0) glows.push([u, v, r + 0.65, alpha])
      else disk(base, [u, v], r, tint(alpha))
    }
    for (const [u, v, r, alpha] of glows) {
      flare(base, [u, v], r * 8, alpha * 0.6)
      disk(base, [u, v], r, tint(alpha))
    }
  }
  function setView(c) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, h)
    c.translate(x, y)
    c.scale(scale, scale)
    c.lineCap = 'round'
    c.lineJoin = 'round'
  }
  function compose() {
    const box = board.getBoundingClientRect()
    w = box.width
    h = box.height
    if (!w || !h) return
    const layout = getComputedStyle(stage)
    x = w * Number(layout.getPropertyValue('--x'))
    y = h * Number(layout.getPropertyValue('--y'))
    scale = w <= 740 ? Math.min(w / 485, h / 295) : Math.min(w / 990, h / 530, 1.76)
    dpr = Math.min(Math.max(devicePixelRatio || 1, 1.5), 2, Math.sqrt(6500000 / (w * h)))
    for (let el of [board, current]) {
      el.width = Math.ceil(w * dpr)
      el.height = Math.ceil(h * dpr)
    }
    rgb = getComputedStyle(root).getPropertyValue('--rgb')
    seed = 1808
    routes = []
    setView(base)
    copper()
    specks()
    for (let side of [2, 3]) for (let i = -11; i <= 11; i++) lead(side, i * 9.5)
    moulding()
    for (let i = -11; i <= 11; i++) lead(0, i * 9.5)
    for (let i = 11; i >= -11; i--) lead(1, i * 9.5)
    const fade =
      w <= 740
        ? 'linear-gradient(transparent 6%,#000 22%,#000 77%,transparent 93%)'
        : 'linear-gradient(90deg,transparent 31%,#0001 42%,#000 56%),linear-gradient(transparent 3%,#000 21%,#000 78%,transparent 98%)'
    for (const el of [board, current]) {
      el.style.maskImage = fade
      el.style.maskComposite = 'intersect'
    }
    paint()
    play()
  }
  function paint() {
    setView(fx)
    fx.globalCompositeOperation = 'lighter'
    const burst = elapsed - charge
    for (const { phase, total, seg, speed, strength } of routes) {
      const t = burst < 1.3 ? burst * (0.68 + phase * 0.28) : (phase + (elapsed * speed) / total + 1e4) % 1
      let distance = total * t
      for (const { x: a, y: b, len, dx, dy } of seg) {
        if (distance > len) {
          distance -= len
          continue
        }
        const u = a + distance * dx,
          v = b + distance * dy
        const tail = Math.min(distance, 32)
        const gradient = fx.createLinearGradient(u - tail * dx, v - tail * dy, u, v)
        gradient.addColorStop(0, tint(0))
        gradient.addColorStop(1, tint(0.9))
        line(
          fx,
          [
            [u - tail * dx, v - tail * dy],
            [u, v],
          ],
          null,
          gradient,
          0.8 + strength,
        )
        flare(fx, [u, v], 10, 0.28 + strength * 0.4)
        disk(fx, [u, v], 0.85 + strength * 0.48, '#c5fff9')
        break
      }
    }
    for (const [a, b, r, alpha, phase, s] of particles) {
      const t = elapsed * s * 0.36 + phase
      let u = a + Math.sin(t) * 10,
        v = b + Math.cos(t) * 14
      const dist = Math.hypot(cursor[0] - u, cursor[1] - v)
      const near = Math.max(0, 1 - dist / 90)
      u += (u - cursor[0]) * near * 0.8
      v += (v - cursor[1]) * near * 0.8
      disk(fx, [u, v], r + 0.32 + near, tint(alpha * (0.68 + 0.32 * Math.cos(t * 5))))
    }
    if (burst < 1.3) {
      flare(fx, [0, -15], 265, 0.66 * (1 - burst / 1.3), 0.6)
      const r = 118 + 175 * burst
      const border = [axes(-r, -r), axes(r, -r), axes(r, r), axes(-r, r), axes(-r, -r)]
      line(fx, border, null, tint(0.5 * (1 - burst / 1.3)), 1.25)
    }
    fx.globalCompositeOperation = 'source-over'
  }
  function play() {
    cancelAnimationFrame(frameId)
    if (!live || document.hidden || root.dataset.motion === 'off' || document.querySelector('dialog[open]'))
      return
    frameId = requestAnimationFrame((now) => {
      if (now - last >= 1000 / 42) {
        elapsed += Math.min(0.06, (now - last) / 1000)
        last = now
        paint()
      }
      play()
    })
  }
  new ResizeObserver(compose).observe(stage)
  new IntersectionObserver(([entry]) => {
    live = entry.isIntersecting
    play()
  }).observe(stage)
  document.addEventListener('visibilitychange', play)
  document.addEventListener('close', play, true)
  window.addEventListener('settings', compose)
  stage.addEventListener('pointermove', (e) => {
    const box = board.getBoundingClientRect()
    cursor = [(e.clientX - box.left - x) / scale, (e.clientY - box.top - y) / scale]
  })
  stage.addEventListener('pointerleave', () => (cursor = [-2000, -2000]))
  chip.addEventListener('click', () => {
    charge = elapsed
    const now = performance.now()
    taps = taps.filter((t) => now - t < 2000)
    taps.push(now)
    if (taps.length === 3) {
      taps = []
      onUnlock()
    }
    if (root.dataset.motion === 'off') chip.title = 'OK · ' + taps.length + '/3'
  })
}

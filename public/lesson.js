import { solveArm } from './kinematics.js'

export function illustrate(figure) {
  const preview = !!figure.dataset.post
  const kind = figure.dataset.kind || figure.dataset.post
  const canvas = figure.querySelector('canvas'),
    c = canvas.getContext('2d')
  const root = document.documentElement,
    txt = (tr, en) => (root.lang === 'tr' ? tr : en)
  const readAccent = () => getComputedStyle(root).getPropertyValue('--accent').trim()
  let accent = readAccent()
  let motion = root.dataset.motion !== 'off'
  const white = '#e6f0f6',
    sub = '#9fadc1',
    gold = '#ffa57f',
    ink = '#0b121b',
    line = '#354553'
  const scale = figure.querySelector('input'),
    play = figure.querySelector('button'),
    output = figure.querySelector('output')
  const pi = Math.PI,
    tau = 2 * pi
  let w, h, dpr, fs
  function path(points, color = accent, width = 2) {
    c.beginPath()
    for (const p of points) c.lineTo(...p)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function dot(x, y, r = 5, color = accent) {
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  function label(str, x, y, color = sub, align = 'center', size = fs) {
    c.fillStyle = color
    c.textAlign = align
    c.font = size + 'px mono,monospace'
    c.fillText(str, x, y)
  }
  function shade(x, y, b, h, col = accent, opacity = 0.12) {
    c.globalAlpha = opacity
    c.fillStyle = col
    c.fillRect(x, y, b, h)
    c.globalAlpha = 1
  }
  const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))
  const ease = (x) => 0.5 - 0.5 * Math.cos(pi * Math.max(0, Math.min(1, x)))
  const fmt = (n, k = 1) => n.toFixed(k).replace('.', txt(',', '.'))
  const scenes = {
    kol(p) {
      const u = tau * p,
        x = 140 + 42 * Math.sin(u),
        y = 80 + 45 * Math.sin(2 * u)
      const { q1, q2 } = solveArm(x, y)
      const s = Math.min((w - 70) / 215, (h - 65) / 140),
        ox = w / 2 - 87 * s,
        oy = h - 34
      const base = [ox, oy],
        elbow = [ox + 120 * s * Math.cos(q1), oy - 120 * s * Math.sin(q1)],
        tip = [ox + s * x, oy - s * y]
      path(
        [
          [ox - 26, oy],
          [ox + 197 * s, oy],
        ],
        line,
      )
      path(
        [
          [ox, oy + 8],
          [ox, 19],
        ],
        line,
      )
      path(
        samples(160, (t) => [
          ox + s * (140 + 42 * Math.sin(t * tau)),
          oy - s * (80 + 45 * Math.sin(2 * t * tau)),
        ]),
        '#467779',
        1.3,
      )
      c.setLineDash([4, 5])
      path([[ox, tip[1]], tip, [tip[0], oy]], sub, 1)
      c.setLineDash([])
      for (const [a, b, col] of [
        [base, elbow, white],
        [elbow, tip, accent],
      ]) {
        path([a, b], ink, 18)
        path([a, b], col, 11)
        path([a, b], ink, 3)
      }
      for (const pt of [base, elbow, tip]) {
        dot(...pt, 11, ink)
        dot(...pt, 8, white)
        dot(...pt, 4, ink)
      }
      dot(...tip, 6, accent)
      label('X', ox + s * 197, oy + 18)
      label('Y', ox - 18, 21)
      label('θ₁', ox - 22, oy - 16, white)
      label('θ₂', elbow[0] - 13, elbow[1] - 19, white)
      return Math.round(x) + ' × ' + Math.round(y) + ' mm'
    },
    uart(p) {
      const bits = [0, 1, 1, 1, 1, 0, 0, 1, 0, 1]
      const pitch = (w - 42) / 10,
        at = Math.min(9, Math.floor(p * 10)),
        cursor = 21 + p * (w - 42)
      const hi = h * 0.32,
        lo = h * 0.69
      shade(21 + pitch * at, 41, pitch, h - 78)
      const wire = [
        [7, hi],
        [21, hi],
      ]
      bits.forEach((b, i) => {
        const x = 21 + pitch * i,
          y = b ? hi : lo
        wire.push([x, y], [x + pitch, y])
        path(
          [
            [x, 42],
            [x, h - 34],
          ],
          line,
          0.9,
        )
        label(i === 0 ? 'S' : i === 9 ? 'T' : 'D' + (i - 1), x + pitch * 0.5, 23, i === at ? accent : sub)
        label(String(b), x + pitch * 0.5, h - 20, i === at ? accent : white)
      })
      wire.push([w - 7, hi])
      path(wire, white, 2.6)
      path(
        [
          [cursor, 40],
          [cursor, h - 35],
        ],
        accent,
        1.5,
      )
      dot(cursor, bits[at] ? hi : lo, 6)
      return (
        (at === 0 ? txt('Başla', 'Start') : at === 9 ? txt('Dur', 'Stop') : 'D' + (at - 1)) +
        ' · ' +
        fmt((1e6 * p * 10) / 115200) +
        ' µs'
      )
    },
    adc(p) {
      const x = (t) => 24 + (w - 48) * t,
        y = (v) => h - 39 - v * (h - 84)
      const v = (t) => 0.5 + 0.465 * Math.sin(t * tau)
      const analog = samples(480, (t) => [x(t), y(v(t))])
      const staircase = []
      for (let i = 0; i <= 480; i++) {
        const t = i / 480,
          code = Math.round(v(t) * 15)
        if (i) staircase.push([x(t), staircase.at(-1)[1]])
        staircase.push([x(t), y(code / 15)])
      }
      label('Vin', 24, 21, white, 'left')
      label('4 bit · 0 – 15', w - 24, 21, accent, 'right')
      path(
        [
          [24, 37],
          [24, h - 39],
          [w - 24, h - 39],
        ],
        line,
      )
      path(analog, white, 1.6)
      path(staircase, accent, 2.6)
      const code = Math.round(15 * v(p))
      path(
        [
          [x(p), 36],
          [x(p), h - 35],
        ],
        gold,
        1.3,
      )
      dot(x(p), y(v(p)), 5, white)
      dot(x(p), y(code / 15), 4, gold)
      label('0 V', 24, h - 18, sub, 'left')
      label(txt('Vref 3,3 V', 'Vref 3.3 V'), w - 24, h - 18, sub, 'right')
      return fmt(v(p) * 3.3, 2) + ' V → ' + code
    },
    bcd(p) {
      const mid = w / 2,
        b = Math.min(67, (w - 50) / 8),
        mode = p < 0.5
      for (let i = 0; i < 8; i++) {
        const x = mid + (i - 3.5) * b + (i < 4 ? -5 : 5),
          on = i === 1 || i === 6
        const active = Math.floor(((p * 2) % 1) * 8) === i
        const col = mode ? (i < 4 ? accent : gold) : white
        shade(x - b / 2 + 2, h * 0.28, b - 4, h * 0.24, col, active ? 0.82 : on ? 0.2 : 0.055)
        label(String(+on), x, h * 0.4, active ? ink : col, 'center', fs * 1.43)
        label(mode ? 2 ** (3 - (i % 4)) : 2 ** (7 - i), x, h * 0.64, on ? col : sub)
      }
      label('0x42', mid, h * 0.14, white)
      label(
        mode ? 'BCD    4 × 10 + 2 = 42' : 'UINT8    64 + 2 = 66',
        mid,
        h * 0.85,
        accent,
        'center',
        fs * 1.14,
      )
      return mode ? 'BCD · 42' : 'UINT8 · 66'
    },
    fft(p) {
      const start = Math.min(3, Math.floor(p * 4)),
        x = (t) => 23 + t * (w - 46),
        y = h * 0.52
      const wave = (t) => Math.sin(18 * t * tau) + 0.52 * Math.sin(31 * t * tau)
      const alpha = (t) => Math.sin(pi * t) ** 2
      const amp = h * 0.21,
        left = start / 5
      shade(x(left), 39, x(0.4) - 23, h - 77)
      if (start) shade(x(left), 39, x(0.2) - 23, h - 77, gold, 0.14)
      path(
        samples(780, (t) => [x(t), y - amp * wave(t)]),
        line,
        1.5,
      )
      path(
        samples(240, (t) => [x(left + 0.4 * t), y - amp * 1.52 * alpha(t)]),
        gold,
        1.2,
      )
      path(
        samples(440, (t) => [x(left + 0.4 * t), y - amp * wave(left + 0.4 * t) * alpha(t)]),
        accent,
        2,
      )
      for (let i = 0; i <= 5; i++) label(String(i * 50), x(i / 5), h - 20)
      label('Hann · 100 ms', 23, 21, gold, 'left')
      label('Δf 10 Hz', w - 23, 21, accent, 'right')
      return start * 50 + ' – ' + (start + 2) * 50 + ' ms'
    },
    kavsak(p) {
      const cx = w / 2,
        y = h * 0.31,
        bottom = h - 43
      const t = ease((p - 0.03) / 0.64),
        r = ease((p - 0.57) / 0.36)
      for (const [color, width] of [
        [line, 48],
        ['#12202b', 45],
      ]) {
        path(
          [
            [40, y],
            [w - 40, y],
          ],
          color,
          width,
        )
        path(
          [
            [cx, y],
            [cx, bottom],
          ],
          color,
          width,
        )
      }
      c.setLineDash([4, 6])
      path(
        [
          [36, y],
          [w - 36, y],
        ],
        sub,
        1,
      )
      path(
        [
          [cx, y],
          [cx, bottom],
        ],
        sub,
        1,
      )
      c.setLineDash([])
      const first = p < 0.57
      shade(cx - 25, y - 25, 50, 50, first ? accent : gold, 0.23)
      label('X', cx, y - 39, first ? accent : gold)
      label('A', 40, y - 39)
      label('B', w - 40, y - 39)
      label('C', cx, bottom + 30)
      function bot(x, y, a, col) {
        c.save()
        c.translate(x, y)
        c.rotate(a)
        for (const i of [-1, 1]) for (const j of [-1, 1]) shade(i * 9 - 6, j * 13 - 3, 12, 6, white, 1)
        shade(-18, -12, 36, 24, col, 1)
        shade(-12, -9, 20, 18, ink, 1)
        dot(-2, 0, 4, col)
        path(
          [
            [13, -6],
            [13, 6],
          ],
          ink,
          3,
        )
        c.restore()
      }
      bot(40 + (w - 80) * t, y, 0, accent)
      bot(cx, bottom + (y - bottom) * r, -pi / 2, gold)
      return first ? 'A → X → B' : 'C → X'
    },
  }
  const initial = { kol: 0.02, uart: 0.67, adc: 0.38, kavsak: 0.24, bcd: 0.26, fft: 0.58 }
  let p = preview ? initial[kind] : 0,
    handle = 0,
    last = 0,
    visible = true,
    run = !preview && motion
  function paint() {
    if (!w || !h) return
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, h)
    c.fillStyle = '#2b3a46'
    for (let x = 12; x < w; x += 24) for (let y = 12; y < h; y += 24) c.fillRect(x, y, 1.5, 1.5)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.textBaseline = 'middle'
    const desc = scenes[kind](p)
    if (preview) return
    if (output.value !== desc) {
      output.value = desc
      scale.setAttribute('aria-valuetext', desc)
    }
    scale.value = Math.round(p * 1000)
  }
  function step(now) {
    if (last) p = (p + Math.min(100, now - last) / 8000) % 1
    last = now
    paint()
    handle = requestAnimationFrame(step)
  }
  function sync() {
    cancelAnimationFrame(handle)
    last = 0
    play?.setAttribute('aria-pressed', run)
    play?.setAttribute('aria-label', run ? txt('Duraklat', 'Pause') : txt('Oynat', 'Play'))
    if (run && visible && !document.hidden) handle = requestAnimationFrame(step)
  }
  function activate() {
    run =
      motion &&
      (!preview ||
        figure.matches(':focus-visible') ||
        (matchMedia('(hover:hover)').matches && figure.matches(':hover')))
    sync()
  }
  window.addEventListener('settings', () => {
    accent = readAccent()
    const enabled = root.dataset.motion !== 'off'
    if (enabled !== motion) {
      motion = enabled
      activate()
    }
    paint()
  })
  if (preview) {
    for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur'])
      figure.addEventListener(event, activate)
  } else {
    scale.oninput = () => {
      p = scale.value / 1000
      run = false
      sync()
      paint()
    }
    play.onclick = () => {
      run = !run
      sync()
    }
  }
  document.addEventListener('visibilitychange', sync)
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    sync()
  }).observe(figure)
  new ResizeObserver(() => {
    w = canvas.clientWidth
    h = canvas.clientHeight
    dpr = Math.min(2, devicePixelRatio)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    fs = Math.min(16, Math.max(11, w / 30))
    paint()
  }).observe(canvas)
  document.fonts.ready.then(paint)
  sync()
}

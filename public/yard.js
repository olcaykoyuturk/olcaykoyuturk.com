// Shared projection and geometry for the live demo and the dispatch puzzles.
// Map coordinates are in tiles. Elevations are in projected pixels.
const tau = Math.PI * 2
const center = (i) => [i % 5, Math.floor(i / 5)]

export function createYard(canvas) {
  const cached = document.createElement('canvas')
  const pixelRatio = Math.max(1, Math.min(2, Math.ceil((canvas.clientWidth / 640) * devicePixelRatio)))
  cached.width = canvas.width = 640 * pixelRatio
  cached.height = canvas.height = 423 * pixelRatio
  const bg = cached.getContext('2d'),
    fg = canvas.getContext('2d')
  let c = bg
  // The game keeps its original isometric view and hit coordinates.
  let bearing = Math.PI / 4,
    incline = Math.asin(31.5 / 59)
  let sx = 1,
    sz = 1,
    slope = 31.5,
    rise = 1
  const depth = ({ u, v }) => (u - 2) * sx + (v - 2) * sz
  const project = (u, v, z = 0) => [
    320 + ((u - 2) * sz - (v - 2) * sx) * 59,
    209 + depth({ u, v }) * slope - z * rise,
  ]
  for (const pen of [bg, fg]) {
    pen.scale(pixelRatio, pixelRatio)
    pen.lineJoin = 'round'
    pen.lineCap = 'round'
  }
  function stroke(points, color, width = 1, fill = null) {
    c.beginPath()
    for (const point of points) c.lineTo(...point)
    if (fill) {
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    if (color) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
  }
  function circle(p, r, color, aspect = 1) {
    c.beginPath()
    c.ellipse(...p, r, r * aspect, 0, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  function glow(p, r, color, aspect = 1) {
    const g = c.createRadialGradient(...p, 0, ...p, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    circle(p, r, g, aspect)
  }
  function label(p, word, color, size = 14) {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + size + 'px monospace'
    c.fillText(word, ...p)
  }
  function corners(u, v, z, a, b) {
    return [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ].map(([x, y]) => project(u + x, v + y, z))
  }
  function slab(u, v, z, a, b, t, top, left, right, edge = '#061117', line = 1.3) {
    const floor = corners(u, v, z, a, b),
      lid = corners(u, v, z + t, a, b)
    const side = (a, b, fill) => stroke([floor[a], floor[b], lid[b], lid[a]], edge, line, fill)
    if (sx > 0) side(1, 2, right)
    else side(0, 3, right)
    if (sz > 0) side(3, 2, left)
    else side(0, 1, left)
    stroke(lid, edge, line, top)
  }
  function fitToView(pen, fit) {
    pen.translate(320, 211.5)
    pen.scale(fit, fit)
    pen.translate(-320, -211.5)
  }
  function floor(fit = 1) {
    c = bg
    c.clearRect(0, 0, 640, 423)
    c.save()
    fitToView(c, fit)
    glow([320, 260], 320, '#12566a52', 0.54)
    slab(2, 2, -21, 2.55, 2.55, 16, '#203540', '#14242f', '#0c1923', '#324a58', 1.5)
    slab(2, 2, -6, 2.54, 2.54, 5, '#14232b', '#263c4b', '#162a36', '#385360', 1)
    // Serial LEDs and cooling slots on the chamfered front edge.
    for (let i = 0; i < 50; i++) {
      const x = i / 10 - 0.43
      stroke([project(x, sz > 0 ? 4.55 : -0.55, -10), project(x, sz > 0 ? 4.55 : -0.55, -16)], '#071017', 3.2)
      stroke(
        [project(sx > 0 ? 4.55 : -0.55, x, -10), project(sx > 0 ? 4.55 : -0.55, x, -16)],
        i % 15 === 0 ? '#83ecdd' : '#071017',
        3.2,
      )
    }
    for (let i = 0; i < 25; i++) {
      const [u, v] = center(i)
      slab(
        u,
        v,
        -2,
        0.486,
        0.486,
        2,
        (u + v) % 2 ? '#152832' : '#13242e',
        '#07151e',
        '#0f1d25',
        '#385260',
        0.85,
      )
      for (const a of [-0.39, 0.39])
        for (const b of [-0.39, 0.39]) {
          circle(project(u + a, v + b), 1.5, '#597382', 0.54)
        }
    }
    for (let i = 0; i < 5; i++) {
      for (const pair of [
        [
          [-0.4, i],
          [4.4, i],
        ],
        [
          [i, -0.4],
          [i, 4.4],
        ],
      ]) {
        const path = pair.map((p) => project(...p))
        stroke(path, '#071118', 6.5)
        stroke(path, '#416675', 1.25)
      }
    }
    for (let i = 0; i < 25; i++) {
      const [u, v] = center(i)
      const pos = project(u, v)
      circle(pos, 7.2, '#07141d', 0.55)
      circle(pos, 4, '#5f7886', 0.55)
      circle(pos, 2.1, '#203640', 0.55)
    }
    c.restore()
    c = fg
  }
  function pad(i, col, word = '', radius = 0.38) {
    const [u, v] = center(i)
    const shape = corners(u, v, 1, radius, radius)
    stroke(shape, col, 2, col + '25')
    if (word) {
      circle(project(u, v, 1), 17, '#06141b', 0.7)
      label(project(u, v, 1), word, col, 18)
    }
  }
  function crate(u, v, bottom, col) {
    const pos = project(u, v, bottom + 10)
    glow(pos, 48, col + '5a')
    slab(u, v, bottom, 0.177, 0.177, 22, col, col + 'cc', col + '83', '#081820')
    const shape = corners(u, v, bottom + 22.5, 0.12, 0.12)
    stroke([...shape, shape[0]], '#ffffffc0', 1.5)
    stroke([project(u + 0.18, v, bottom + 2), project(u + 0.18, v, bottom + 20)], '#081820aa', 4)
    stroke([project(u, v + 0.18, bottom + 2), project(u, v + 0.18, bottom + 20)], '#081820aa', 4)
  }
  function wall(i, gate = false) {
    const [u, v] = center(i)
    const cap = gate ? '#7b2e39' : '#415361'
    slab(u, v, 0, 0.423, 0.423, 21, cap, '#253746', '#172a36', '#0a161f')
    slab(u, v, 21, 0.39, 0.39, 2, cap, '#1c2b36', '#142634', '#677989')
    for (let n = -2; n <= 2; n++) {
      stroke(
        [project(u - 0.29, v + n * 0.13, 24), project(u + 0.29, v + n * 0.13, 24)],
        gate ? '#ff958d' : '#21323f',
        3,
      )
    }
    if (gate) label(project(u, v, 24), '×', '#ffffff', 23)
  }
  function joint(p, col) {
    circle(p, 6.7, '#09121c')
    circle(p, 4.7, '#8c9eaa')
    circle(p, 3, col)
    circle(p, 1.35, '#21323b')
  }
  function robot({
    u,
    v,
    col,
    id,
    axis = 0,
    reach = 0.19,
    angle = 0,
    lift = 39,
    cargo = false,
    active = false,
    scan = 0,
    compact = false,
  }) {
    const origin = project(u, v)
    circle([origin[0], origin[1] + 2], 45, '#0009', 0.55)
    glow(origin, 54, col + '5b', 0.6)
    if (active) {
      const r = corners(u, v, 0, 0.465, 0.465)
      stroke([...r, r[0]], col, 3)
    }
    const pos = (a, b, z) => (axis ? project(u + b, v + a, z) : project(u + a, v + b, z))
    const part = (a, b, z, w, d, h, ...palette) =>
      axis ? slab(u + b, v + a, z, d, w, h, ...palette) : slab(u + a, v + b, z, w, d, h, ...palette)
    // Independently mounted wheel pairs, electronics housing and bumper.
    for (const a of [-0.21, 0.21])
      for (const b of [-0.269, 0.269]) {
        part(a, b, 0, 0.094, 0.075, 14, '#657582', '#101a21', '#0a0f15')
        for (const t of [-0.035, 0.035])
          stroke([pos(a + t, b - 0.057, 14), pos(a + t, b + 0.057, 14)], '#1a2732', 1.8)
        if (b > 0) circle(pos(a, b + 0.076, 7), 3.5, '#8195a1')
      }
    part(0, 0, 8, 0.354, 0.251, 9, '#9ab6c2', '#314553', '#263947')
    part(0, 0, 16, 0.35, 0.258, 4, col, col, col + 'b5')
    part(0, 0, 20, 0.335, 0.245, 4, '#d8e4e9', '#8babb7', '#73919f')
    part(-0.19, 0, 24, 0.095, 0.195, 6, '#243a48', '#091722', '#23313a')
    for (const a of [-0.25, -0.19, -0.13]) stroke([pos(a, -0.14, 30), pos(a, 0.14, 30)], '#617d8d', 1.6)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const p = pos(0.35 * a, 0.17 * b, 14)
        circle(p, 2.1, '#e2fff9')
        glow(p, 9, col + 'a0')
      }
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const hand = project(u + dx * reach, v + dy * reach, lift + 22)
    const anchor = project(u, v, 36)
    const span = Math.hypot(reach * 67, lift - 14)
    const elbowHeight = Math.sqrt(Math.max(0, 34 * 34 - (span * span) / 4))
    const mid = project(u + dx * reach * 0.5, v + dy * reach * 0.5, (36 + lift + 22) * 0.5 + elbowHeight)
    if (scan) {
      c.save()
      c.globalAlpha = scan
      const footprint = corners(u + dx * reach, v + dy * reach, 1, 0.26, 0.26)
      stroke([hand, footprint[0], footprint[3], footprint[2]], col + '60', 1, col + '2f')
      stroke(footprint, col, 1.2, col + '28')
      c.restore()
    }
    if (cargo) crate(u + dx * reach, v + dy * reach, lift, col)
    part(0, 0, 24, 0.122, 0.122, 10, '#435767', '#273e4c', '#1d3441')
    for (const [a, b] of [
      [anchor, mid],
      [mid, hand],
    ]) {
      stroke([a, b], '#09141a', 12)
      stroke([a, b], '#8fa5ae', 9)
      stroke([a, b], '#d5e4ec', 5)
      stroke([a, b], col, 1.7)
    }
    joint(anchor, col)
    joint(mid, col)
    circle(hand, 8, '#112530', 0.55)
    circle([hand[0], hand[1] - 2], 6, col, 0.5)
    // Only the puzzle needs a name on each piece. The simulation has a status line.
    if (!compact) return
    const tag = [origin[0] - 28, origin[1] - 49]
    circle(tag, 12, '#061218')
    c.strokeStyle = col
    c.lineWidth = 1.6
    c.stroke()
    label(tag, id, col, 15)
  }
  function route(points, col, time) {
    const path = points.map((p) => project(...p))
    c.save()
    stroke(path, col + '78', 2)
    c.setLineDash([7, 21])
    c.lineDashOffset = -time * 32
    stroke(path, col, 2)
    c.restore()
  }
  function start(view) {
    const fit = view ? Math.min(1, 0.602 / Math.sin(view.pitch)) : 1
    if (view) {
      if (view.yaw !== bearing || view.pitch !== incline) {
        bearing = view.yaw
        incline = view.pitch
        sx = Math.SQRT2 * Math.sin(bearing)
        sz = Math.SQRT2 * Math.cos(bearing)
        slope = 59 * Math.sin(incline)
        rise = Math.cos(incline) / 0.84
        floor(fit)
      }
      c.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      c.clearRect(0, 0, 640, 423)
      const zoom = view.zoom
      c.translate(320 + 640 * view.x, 211.5 + 423 * view.y)
      c.scale(zoom, zoom)
      c.translate(-320, -211.5)
    } else c.clearRect(0, 0, 640, 423)
    c.drawImage(cached, 0, 0, 640, 423)
    if (view) fitToView(c, fit)
  }
  function ping(i, col, t) {
    const [u, v] = center(i)
    const p = project(u, v, 2)
    glow(p, 55, col + '56', 0.65)
    c.save()
    c.globalAlpha = 1 - t
    c.beginPath()
    c.ellipse(...p, 10 + t * 40, 6 + t * 22, 0, 0, tau)
    c.strokeStyle = col
    c.lineWidth = 2
    c.stroke()
    c.restore()
  }
  function hit(e) {
    const b = canvas.getBoundingClientRect()
    const a = (((e.clientX - b.left) * 640) / b.width - 320) / 59
    const d = (((e.clientY - b.top) * 423) / b.height - 83) / 31.5
    const u = Math.round((d + a) / 2),
      v = Math.round((d - a) / 2)
    return u < 0 || v < 0 || u > 4 || v > 4 ? -1 : v * 5 + u
  }
  floor()
  return { start, depth, route, pad, crate, robot, wall, ping, hit }
}

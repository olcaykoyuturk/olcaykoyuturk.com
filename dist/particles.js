// One continuous stream follows a three-dimensional curve around the robot.
// Pre-baked light sprites avoid several thousand gradients per animation frame.
export function particleField(ctx, { w, h, x, y, scale, rgb, random }) {
  const mobile = w <= 740
  const width = w / scale,
    height = h / scale
  const left = -x / scale,
    top = -y / scale
  const count = mobile ? 1050 : 2350
  const white = '218,250,255'
  const sprite = (color) => {
    const bitmap = document.createElement('canvas')
    bitmap.width = bitmap.height = 40
    const c = bitmap.getContext('2d')
    const g = c.createRadialGradient(20, 20, 0, 20, 20, 20)
    for (const [p, a] of [
      [0, 1],
      [0.13, 1],
      [0.22, 0.68],
      [0.37, 0.24],
      [0.6, 0.075],
      [1, 0],
    ])
      g.addColorStop(p, 'rgba(' + color + ',' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 40, 40)
    return bitmap
  }
  const glow = [sprite(rgb), sprite(white)]
  const stars = Array.from({ length: mobile ? 95 : 330 }, () => ({
    u: random(),
    v: random(),
    z: random(),
    phase: random() * 6.28,
    r: 0.45 + random() ** 3 * 1.4,
  }))
  const bits = Array.from({ length: count }, (_, i) => ({
    pos: random(),
    depth: random() - 0.5,
    lane: random() - 0.5,
    phase: random() * 6.28,
    size: 0.6 + random() ** 3 * 1.55,
    drift: 0.012 + 0.014 * random(),
    hot: i % 8 === 0 ? 1 : 0,
    spread: random() ** 3 * 48,
  }))
  const sparks = Array.from({ length: 145 }, (_, i) => ({
    angle: i * 2.39996,
    speed: random(),
    r: 0.7 + random() * 2.2,
  }))
  const clamp = (v) => Math.max(0, Math.min(1, v))
  const sin = Math.sin,
    cos = Math.cos
  const dot = (a, b, r, brightness, hot = 0) => {
    if (brightness < 0.018) return
    ctx.globalAlpha = Math.min(1, brightness)
    if (r < 1.12) {
      ctx.fillRect(a - r * 0.5, b - r * 0.5, r, r)
    } else ctx.drawImage(glow[hot], a - r * 3, b - r * 3, r * 6, r * 6)
  }
  let px = 0,
    py = 0,
    pulse = 0
  return (time, cursor, burst, scope, dt) => {
    const [cx, cy] = cursor
    const ease = 1 - Math.exp(-dt * 4.8)
    px += ((cx < -1500 ? 0 : clamp((cx - left) / width) - 0.5) - px) * ease
    py += ((cx < -1500 ? 0 : clamp((cy - top) / height) - 0.5) - py) * ease
    pulse += (Number(scope) - pulse) * Math.min(1, ease * 1.85)
    ctx.fillStyle = 'rgb(' + rgb + ')'
    for (const p of stars) {
      const a = left + p.u * width + 16 * sin(time * 0.25 + p.phase) + px * p.z * 35
      const b = top + height * ((p.v + 1 - ((time * (0.006 + 0.012 * p.z)) % 1)) % 1) + py * p.z * 22
      if (Math.abs(a) * 0.65 + Math.abs(b) < 151) continue
      const opacity = clamp((Math.abs(b) - 75) / 125 + 0.25) * (0.35 + 0.19 * sin(time * 1.8 + p.phase))
      dot(a, b, p.r, opacity, p.z > 0.72 ? 1 : 0)
    }
    for (const p of bits) {
      const f = (p.pos + time * p.drift) % 1
      const a = left + f * width
      // The left-hand tail passes below the copy, then bends up behind the robot.
      const depth = p.depth + 0.24 * sin(f * 14 - time * 0.9 + p.phase)
      const roll = f * 12 + time * 0.55
      const band = sin(f * 10 - time * 0.42)
      const walk = mobile ? f : (f - 0.34) / 0.66
      const sweep = mobile ? 0.52 + 0.24 * cos(walk * 4.2 - 0.6) : 0.839 - 0.555 * clamp(walk) ** 1.55
      const signal = sin(23 * f - time * 1.25)
      const wave = (1 - pulse) * sin(f * 14 - time * 0.6) + pulse * Math.tanh(8 * signal)
      const waveDepth = mobile ? 16 : 12 + 34 * clamp(walk * 2)
      let u = a + p.lane * 14 + depth * px * 52
      let v =
        top +
        height * sweep +
        waveDepth * wave +
        band * 9 +
        depth * py * 37 +
        p.lane * (12 + 35 * cos(roll)) +
        depth * 25 * sin(roll) +
        sin(p.phase + time * 0.57) * p.spread
      const dist = Math.abs(u) * 0.63 + Math.abs(v)
      const occlusion = clamp((dist - 136) / 42)
      if (occlusion === 0) continue
      const dx = u - cx,
        dy = v - cy
      const response = clamp(1 - (dx * dx + dy * dy) / 11000)
      u += response * (dx * 0.75 - dy * 0.34)
      v += response * (dy * 0.75 + dx * 0.34)
      const edge = Math.min(1, f * 14, (1 - f) * 16)
      const alpha =
        occlusion *
        edge *
        (0.55 + 0.3 * sin(p.phase + time * 1.6) + response * 0.7) *
        (mobile ? 0.95 : 0.36 + 0.64 * clamp((f - 0.27) * 4))
      dot(u, v, p.size * (1 + depth * 0.55 + response * 0.7), alpha, p.hot)
    }
    // Range samples brighten just after the beam passes, then decay in place.
    const extent = document.getElementById('quadruped').clientWidth / scale
    for (let i = 0; i < bits.length; i += 2) {
      const p = bits[i],
        angle = p.pos * Math.PI * 2
      const radius = extent * (0.24 + (0.5 + p.depth) * 0.335)
      const lag = (time * 0.85 + Math.PI - (angle % Math.PI)) % Math.PI
      const power = Math.exp(-lag * 3.7)
      const u = radius * cos(angle)
      const v = extent * 0.235 + radius * sin(angle) * 0.255 - p.spread * (0.1 + power)
      dot(u, v, p.size * (0.76 + power), (0.22 + power * 0.95) * clamp(1.4 - p.depth * 2), p.hot)
    }
    // Lift a fan of sparks on each clock pulse.
    if (burst >= 0 && burst < 1.45) {
      const t = burst / 1.45
      for (const p of sparks) {
        const radius = 105 + (1 - (1 - t) ** 3) * (105 + p.speed * 205)
        const angle = p.angle + 0.38 * t
        const u = radius * cos(angle),
          v = radius * sin(angle) * 0.65 - 85 * t * (1 - t)
        dot(u, v, p.r * (1.4 - t * 0.7), (1 - t) ** 1.4, p.speed > 0.7 ? 1 : 0)
      }
    }
    ctx.globalAlpha = 1
  }
}

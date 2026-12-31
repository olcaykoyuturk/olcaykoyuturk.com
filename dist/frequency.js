// Log-spaced FFT columns around a pair of mirrored arcs. Analyse only the site's
// ambience bus, after its volume control; no microphone or game sounds enter it.
export function frequency() {
  const count = 88,
    columns = new Float32Array(count)
  const clamp = (v) => Math.max(0, Math.min(1, v))
  const peaks = [0, 0, 0]
  function measure(s, data, dt) {
    peaks.fill(0)
    for (let j = 0; j < count; j++) {
      const hz = 36 * 240 ** (j / count)
      let magnitude = 0
      if (data) {
        const start = Math.max(1, Math.round(hz / data.hz))
        const end = Math.min(
          data.bins.length,
          Math.max(start + 1, Math.round((hz * 240 ** (1 / count)) / data.hz)),
        )
        let db = -140
        for (let k = start; k < end; k++) db = Math.max(db, data.bins[k])
        const band = hz < 176 ? 0 : hz < 1300 ? 1 : 2
        magnitude = clamp((db + [80, 84, 95][band]) / 48)
        peaks[band] = Math.max(peaks[band], magnitude)
      }
      columns[j] += (magnitude - columns[j]) * (1 - Math.exp(-dt * (magnitude > columns[j] ? 16 : 4)))
    }
    for (let i = 0; i < 3; i++) {
      const goal = clamp((peaks[i] - 0.14) * 1.22)
      s.bands[i] += (goal - s.bands[i]) * (1 - Math.exp(-dt * (goal > s.bands[i] ? 12 : 4)))
    }
  }
  function draw(c, s) {
    const level = s.weights[6] * s.strength
    if (level < 0.001) return
    const [bass, mid, high] = s.bands
    const r = s.scale
    c.save()
    c.translate(s.x, s.y)
    c.rotate(-s.angle)
    c.globalCompositeOperation = 'lighter'
    c.lineCap = 'round'
    const brush = c.createLinearGradient(-r, 0, r, 0)
    brush.addColorStop(0, '#ff968a')
    brush.addColorStop(0.35, '#dd76ff')
    brush.addColorStop(0.77, '#6395ff')
    brush.addColorStop(1, '#69ffeb')
    c.strokeStyle = c.fillStyle = brush
    const inner = r * (0.43 + bass * 0.146)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const power = columns[i],
          angle = ((i + 0.5) * Math.PI) / count
        const x = Math.cos(angle),
          y = Math.sin(angle) * sign * 0.82
        c.lineWidth = Math.max(1, r * 0.006)
        c.globalAlpha = clamp(level * (0.21 + 0.72 * power))
        c.beginPath()
        c.moveTo(x * inner, y * inner)
        const tip = inner + r * (0.015 + power ** 1.8 * 0.31)
        c.lineTo(x * tip, y * tip)
        c.stroke()
        if (power < 0.26) continue
        const radius = r * (1.1 + 0.42 * power + 0.13 * Math.sin(3 * angle + s.time * 0.43))
        c.globalAlpha = clamp(level * power * 0.94)
        c.beginPath()
        c.arc(radius * x, radius * y, Math.max(0.65, r * 0.006 * power), 0, Math.PI * 2)
        c.fill()
      }
    }
    // Fine diffraction trails bloom on upper-band transients.
    c.lineWidth = 1.1
    for (let j = 0; j < 110; j++) {
      const a = j * 2.39996 + s.time * 0.026
      const k = (s.time * 0.22 + j * 0.618) % 1
      const radius = r * (0.89 + (0.5 + high) * k + 0.16 * Math.sin(a * 3 + s.time * 0.38))
      c.globalAlpha = clamp(high * (1 - k) ** 2 * level)
      const x = Math.cos(a),
        y = Math.sin(a) * 0.82,
        end = radius + r * 0.126 * high * (1 - k)
      c.beginPath()
      c.moveTo(x * radius, y * radius)
      c.lineTo(x * end, y * end)
      c.stroke()
    }
    c.globalAlpha = clamp(level * 0.82)
    c.lineWidth = 1.45
    c.beginPath()
    for (let i = 0; i <= 160; i++) {
      const x = i / 80 - 1,
        k = 1 - x * x
      const amp = columns[Math.round((i / 160) * (count - 1))]
      c.lineTo(
        x * inner * 0.82,
        r * k * (0.008 + mid * 0.044 + amp * 0.102) * Math.sin(x * (14 + mid * 10) - s.time * 4),
      )
    }
    c.stroke()
    c.restore()
  }
  return { measure, draw }
}

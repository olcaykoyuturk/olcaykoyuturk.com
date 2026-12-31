// The backdrop belongs to the robot stage, leaving the text column clear.
// Cache the diffuse light and grid. Only the hidden scope needs a live trace.
export function particleField(ctx, { width, dpr, rgb }) {
  const bg = document.createElement('canvas')
  bg.width = bg.height = Math.min(1750, Math.round(width * dpr * 1.24))
  const g = bg.getContext('2d'),
    size = bg.width
  g.translate(size / 2, size / 2)
  g.scale(size / 1.24, size / 1.24)
  function light(y, rx, ry, power) {
    g.save()
    g.translate(0, y)
    g.scale(rx, ry)
    const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, 'rgba(' + rgb + ',' + power + ')')
    gradient.addColorStop(0.55, 'rgba(' + rgb + ',' + power * 0.36 + ')')
    gradient.addColorStop(1, 'rgba(' + rgb + ',0)')
    g.fillStyle = gradient
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  light(-0.02, 0.59, 0.455, 0.066)
  light(0.23, 0.53, 0.115, 0.13)
  // An even, stationary reference behind the silhouette.
  for (let j = -12; j <= 10; j++)
    for (let i = -16; i <= 16; i++) {
      const x = i / 28,
        y = j / 28
      const alpha = Math.max(0, 1 - (x / 0.57) ** 2 - ((y + 0.02) / 0.43) ** 2)
      if (!alpha) continue
      g.fillStyle = 'rgba(156,186,202,' + alpha * 0.31 + ')'
      g.beginPath()
      g.arc(x, y, Math.max(0.00108, 0.74 / width), 0, Math.PI * 2)
      g.fill()
    }
  let mix = 0
  return function draw(time, scope, dt, still) {
    ctx.save()
    ctx.scale(width, width)
    ctx.drawImage(bg, -0.62, -0.62, 1.24, 1.24)
    mix += (Number(scope) - mix) * (still ? 1 : 1 - Math.exp(-dt * 8))
    if (mix > 0.005) {
      // The waveform icon reveals a moving logic trace on the work surface.
      ctx.lineWidth = 1.35 / width
      ctx.strokeStyle = 'rgb(' + rgb + ')'
      for (let i = 0; i < 150; i++) {
        const x = (i - 75) / 155
        const voltage = Math.tanh(12 * Math.sin(x * 41 - time * 2.6))
        const y = 0.232 - 0.029 * voltage
        ctx.globalAlpha = mix * Math.max(0, 1 - 4 * x * x) * 0.9
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + 1 / 155, 0.232 - 0.029 * Math.tanh(12 * Math.sin((x + 1 / 155) * 41 - time * 2.6)))
        ctx.stroke()
      }
    }
    ctx.restore()
  }
}

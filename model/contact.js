// Ground traces live in scene space, so the last footprints and wheel marks
// stay where they were made while the next robot walks in.
export function contactEffects(T, scene, renderer, tint, haze) {
  const capacity = 8800
  const vertices = new Float32Array(capacity * 3)
  const rgb = new Float32Array(capacity * 3)
  const geo = new T.BufferGeometry()
  for (const [name, array] of [
    ['position', vertices],
    ['color', rgb],
  ])
    geo.setAttribute(name, new T.BufferAttribute(array, 3).setUsage(T.DynamicDrawUsage))
  const ink = new T.PointsMaterial({
    map: haze,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
    sizeAttenuation: false,
  })
  const dots = new T.Points(geo, ink)
  dots.frustumCulled = false
  dots.renderOrder = 4
  scene.add(dots)
  let n = 0
  const pos = new T.Vector3(),
    axis = new T.Vector3(),
    across = new T.Vector3()
  const history = new WeakMap(),
    stamps = []
  const pi = Math.PI,
    tau = pi * 2
  function dot(x, y, z, l) {
    if (n >= capacity || l < 0.02) return
    const i = 3 * n++
    vertices[i] = x
    vertices[i + 1] = y
    vertices[i + 2] = z
    rgb[i] = tint.r * l
    rgb[i + 1] = tint.g * l
    rgb[i + 2] = tint.b * l
  }
  function touch(node, type, dir, tick, t) {
    node.getWorldPosition(pos)
    const { x, y, z } = pos
    if (type === 'fan') {
      // Rotor thrust follows the current shaft normal. At the floor the jet
      // turns into a spreading spiral, each adjacent blade counter-rotating.
      axis.set(0, 1, 0).transformDirection(node.parent.matrixWorld)
      if (axis.y < 0.18) return
      const drop = Math.max(0.1, y - 0.022)
      for (let i = 0; i < 440; i++) {
        const seed = (i * 0.61803399) % 1
        const jitter = ((i * 157) % 97) / 97
        const age = (i * 0.34786 + t * (0.51 + 0.26 * seed)) % 1
        const air = Math.min(1, age * 1.48)
        const spread = Math.max(0, age - 0.676) * 3.09
        const a = dir * (i * 2.4 + t * 3.8 + age * 4.3 + jitter * 0.61)
        const radius =
          0.09 +
          0.36 * seed +
          spread * (0.32 + 0.56 * seed) +
          air * (0.075 * Math.sin(i + t * 5) + 0.065 * jitter)
        const travel = (drop * air) / Math.max(0.65, axis.y)
        const dx = axis.x * travel,
          dz = axis.z * travel
        dot(
          x - dx + radius * Math.cos(a),
          y - drop * air + spread * seed * 0.125,
          z - dz + radius * Math.sin(a),
          (0.38 + 0.71 * seed) * Math.sin(pi * age) * axis.y,
        )
      }
      return
    }
    let previous = history.get(node)
    const fresh = !previous || previous.tick !== tick - 1
    if (fresh) {
      previous = { x, z, tick, high: false }
      history.set(node, previous)
    }
    previous.tick = tick
    if (type === 'wheel') {
      across.set(0, 0, 1).transformDirection(node.matrixWorld)
      const dist = Math.hypot(x - previous.x, z - previous.z)
      // Interpolate tread stamps by distance rather than by frame count.
      if (dist > 0.071) {
        const segments = Math.min(8, Math.floor(dist / 0.071))
        for (let i = 1; i <= segments; i++) {
          stamps.push({
            x: previous.x + ((x - previous.x) * i) / segments,
            z: previous.z + ((z - previous.z) * i) / segments,
            ax: across.x,
            az: across.z,
            t,
            type,
          })
        }
        previous.x = x
        previous.z = z
      }
    } else {
      const clearance = y - (type === 'paw' ? 0.134 : 0.159)
      if (clearance > 0.047) previous.high = true
      if (previous.high && clearance < 0.019) {
        stamps.push({ x, z, t, type })
        previous.high = false
      }
    }
  }
  let tick = 0
  return (sources, t, still) => {
    tick++
    n = 0
    ink.size = Math.max(4, renderer.domElement.clientWidth * 0.012)
    if (still) stamps.length = 0
    for (const { node, type, dir } of sources) if (!still || type === 'fan') touch(node, type, dir, tick, t)
    while (stamps.length > 260 || (stamps.length && t - stamps[0].t > 2.8)) stamps.shift()
    for (const p of stamps) {
      const age = t - p.t
      if (p.type === 'wheel') {
        const glow = 0.82 * (1 - age / 2.8) ** 2
        for (let k = -5; k <= 5; k++) {
          const d = k * 0.026,
            h = Math.abs(d) * 0.44
          dot(
            p.x + d * p.ax - h * p.az,
            0.015,
            p.z + d * p.az + h * p.ax,
            glow * (Math.abs(k) === 5 ? 1.33 : 0.72),
          )
        }
        if (age < 0.64)
          for (let i = 0; i < 7; i++) {
            const a = i * 2.4 + 17 * p.x
            dot(
              p.x + Math.cos(a) * age * 0.43,
              0.037 + Math.sin((age * pi) / 0.64) * (0.047 + i * 0.024),
              p.z + Math.sin(a) * age * 0.58,
              (1 - age / 0.64) * 0.77,
            )
          }
      } else if (age < 1.14) {
        const f = age / 1.14
        for (let ring = 0; ring < 2; ring++) {
          const a = f - 0.138 * ring
          if (a < 0) continue
          const radius = 0.088 + (p.type === 'paw' ? 1.04 : 0.89) * (1 - (1 - a) ** 2)
          for (let j = 0; j < 146; j++) {
            const theta = (tau * j) / 146
            dot(
              p.x + radius * Math.cos(theta),
              0.021,
              p.z + radius * Math.sin(theta),
              (1 - f) ** 1.65 * (ring ? 0.59 : 1.48),
            )
          }
        }
        for (let j = 0; j < 32; j++) {
          const d = 0.12 + 0.52 * f,
            angle = j * 2.4
          dot(
            p.x + d * Math.cos(angle),
            0.021 + (j % 8) * 0.022 * Math.sin(pi * f),
            p.z + d * Math.sin(angle),
            0.92 * (1 - f),
          )
        }
      }
    }
    geo.setDrawRange(0, n)
    geo.attributes.position.needsUpdate = true
    geo.attributes.color.needsUpdate = true
  }
}

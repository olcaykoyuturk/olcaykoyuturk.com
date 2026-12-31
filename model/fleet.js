import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One world unit per RFID tile. Orbit around the centre of the crossing.
export function createFleetScene(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setClearColor(0, 0)
  const scene = new T.Scene(),
    pi = Math.PI
  const size = 3.86,
    height = (size * 423) / 640
  const camera = new T.OrthographicCamera(-size, size, height, -height, 0.1, 50)
  function orbit({ yaw, pitch, zoom, x, y }) {
    const radius = 12 * Math.cos(pitch)
    camera.position.set(radius * Math.sin(yaw), 0.19 + 12 * Math.sin(pitch), radius * Math.cos(yaw))
    camera.lookAt(0, 0.19, 0)
    // Fit the diagonal when viewed from above, before applying user zoom.
    const scale = zoom * Math.min(1, 0.604 / Math.sin(pitch))
    camera.left = (size * (-1 - 2 * x)) / scale
    camera.right = (size * (1 - 2 * x)) / scale
    camera.top = (height * (1 + 2 * y)) / scale
    camera.bottom = (height * (-1 + 2 * y)) / scale
    camera.updateProjectionMatrix()
  }
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }
  const paint = (color, metalness = 0.18, roughness = 0.55) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const flat = (color) => new T.MeshBasicMaterial({ color })
  const day = new T.HemisphereLight(0xe4f2ff, 0x42505b, 1.55)
  scene.add(day)
  for (const [x, y, z, power, col] of [
    [-3, 7, 3, 2.05, 0xedf8ff],
    [5, 4, -4, 1.75, 0xa1cbf8],
    [4, 1, 4, 0.75, 0xc7dbe4],
  ]) {
    const lamp = new T.DirectionalLight(col, power)
    lamp.position.set(x, y, z)
    scene.add(lamp)
  }
  const pearl = paint(0xe0e8ed),
    rail = paint(0x566979),
    hull = paint(0x263341),
    panel = paint(0x19232c),
    panel2 = paint(0x1b2630),
    trim = paint(0x2c3a47),
    steel = paint(0x8496a5, 0.35, 0.36),
    carbon = paint(0x111922),
    black = paint(0x05090f, 0.04),
    white = flat(0xeafaff)
  const meshes = new Map()
  function part(parent, mat, x, y, z, key, make) {
    if (!meshes.has(key)) meshes.set(key, make())
    const m = new T.Mesh(meshes.get(key), mat)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  const box = (g, mat, x, y, z, w, h, d, r = 0) =>
    part(g, mat, x, y, z, [w, h, d, r].join(','), () =>
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    )
  const hub = (g, mat, x, y, z, r, h, axis = false) => {
    const m = part(g, mat, x, y, z, 'c' + r + '-' + h, () => new T.CylinderGeometry(r, r, h, 24))
    if (axis) m.rotation.x = pi / 2
    return m
  }
  // Batch fixed geometry by finish, keeping just the articulated pieces separate.
  function weld(g) {
    const groups = new Map()
    for (const m of [...g.children]) {
      if (!m.isMesh) continue
      m.updateMatrix()
      const b = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      b.applyMatrix4(m.matrix)
      if (!groups.has(m.material)) groups.set(m.material, [])
      groups.get(m.material).push(b)
      g.remove(m)
    }
    for (const [mat, geometries] of groups) {
      g.add(new T.Mesh(mergeGeometries(geometries), mat))
      for (const geo of geometries) geo.dispose()
    }
  }
  const texture = document.createElement('canvas')
  texture.width = texture.height = 96
  const pen = texture.getContext('2d'),
    gradient = pen.createRadialGradient(48, 48, 1, 48, 48, 48)
  gradient.addColorStop(0, '#ffffff')
  gradient.addColorStop(0.5, '#ffffffaf')
  gradient.addColorStop(1, '#ffffff00')
  pen.fillStyle = gradient
  pen.fillRect(0, 0, 96, 96)
  const soft = new T.CanvasTexture(texture)
  function pool(g, x, y, z, w, d, color, opacity) {
    const mat = new T.MeshBasicMaterial({ map: soft, color, transparent: true, opacity, depthWrite: false })
    const m = part(g, mat, x, y, z, 'plane', () => new T.PlaneGeometry(1, 1))
    m.rotation.x = -pi / 2
    m.scale.set(w, d, 1)
    return m
  }
  const foundation = group(scene)
  const sides = [-1, 1]
  box(foundation, carbon, 0, -0.245, 0, 5.02, 0.17, 5.02, 0.075)
  box(foundation, trim, 0, -0.145, 0, 5.12, 0.15, 5.12, 0.048)
  box(foundation, black, 0, -0.069, 0, 5.06, 0.052, 5.06, 0.018)
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      box(foundation, (i + j) % 2 ? panel : panel2, i, -0.035, j, 0.988, 0.069, 0.988, 0.026)
      if (i && j) {
        hub(foundation, carbon, i, 0.001, j, 0.083, 0.008)
        hub(foundation, rail, i, 0.006, j, 0.048, 0.008)
        for (const s of sides)
          for (const b of sides) hub(foundation, rail, i + 0.412 * s, 0.003, j + 0.412 * b, 0.017, 0.006)
      }
    }
  for (let i = -2; i <= 2; i++) {
    for (const flip of [false, true]) {
      const strip = group(foundation)
      strip.rotation.y = flip ? pi / 2 : 0
      for (let j = -2; j <= 2; j++) {
        box(strip, carbon, i, 0.001, j, 0.075, 0.005, 0.99)
        box(strip, trim, i, 0.004, j, 0.018, 0.004, 0.99)
      }
      for (const s of sides) {
        box(strip, black, i, -0.14, s * 2.559, 0.46, 0.082, 0.012, 0.004)
        for (let k = -3; k <= 3; k++) box(strip, rail, i + k * 0.062, -0.14, s * 2.567, 0.018, 0.055, 0.008)
        box(strip, steel, i + 0.32, -0.145, s * 2.56, 0.06, 0.037, 0.01)
      }
      strip.updateMatrix()
      for (const m of [...strip.children]) {
        m.applyMatrix4(strip.matrix)
        foundation.add(m)
      }
      foundation.remove(strip)
    }
  }
  weld(foundation)
  const cross = group(scene),
    crossLight = flat(0x68919c)
  box(cross, black, 0, 0.014, 0, 0.95, 0.025, 0.95, 0.012)
  box(cross, crossLight, 0, 0.028, 0, 0.88, 0.008, 0.88)
  box(cross, hull, 0, 0.035, 0, 0.83, 0.01, 0.83)
  for (let i = -2; i <= 2; i++)
    box(cross, carbon, i * 0.113, 0.042, -i * 0.113, 0.5 - Math.abs(i) * 0.115, 0.006, 0.044).rotation.y =
      -pi / 4
  weld(cross)
  const crossingGlow = pool(scene, 0, 0.05, 0, 1.4, 1.4, 0xffffff, 0.2)
  function vehicle(index) {
    const ink = flat(0xffffff),
      cargoPaint = paint(0xffffff, 0.03),
      guide = flat(0xffffff),
      signal = flat(0xffffff)
    const rig = group(scene)
    rig.rotation.y = (-index * pi) / 2
    const road = group(rig)
    const docks = []
    for (const s of sides) {
      const dock = group(rig, 2.21 * s, 0, 0)
      box(dock, carbon, 0, 0.012, 0, 0.68, 0.032, 0.83, 0.015)
      box(dock, guide, 0, 0.03, 0, 0.62, 0.015, 0.77)
      box(dock, hull, 0, 0.041, 0, 0.565, 0.014, 0.71)
      for (const b of sides) {
        box(dock, ink, b * 0.27, 0.052, 0, 0.029, 0.015, 0.46)
        for (const a of sides) box(dock, ink, b * 0.217, 0.052, a * 0.23, 0.132, 0.015, 0.026)
      }
      weld(dock)
      docks.push(pool(rig, 2.21 * s, 0.062, 0, 1, 1.05, 0xffffff, 0.22))
      box(road, guide, s * 1.15, 0.012, 0, 1.34, 0.008, 0.035)
    }
    weld(road)
    // Each pair of inlaid lights moves towards its destination. The stop line
    // stays across the lane until the other robot has cleared the centre.
    const routeLights = sides.map((s) => {
      const chase = group(rig)
      for (const b of sides) box(chase, ink, 0, 0.027, 0.033 * b, 0.122, 0.012, 0.031).rotation.y = b * 0.62
      const stop = group(rig, 0.573 * s, 0.02)
      for (const b of sides) box(stop, ink, 0, 0, 0.149 * b, 0.045, 0.019, 0.264)
      const glow = pool(rig, 0.58 * s, 0.032, 0, 0.34, 0.75, 0xffffff, 0.27)
      return { chase, stop, glow, s }
    })
    const body = group(rig)
    const chassis = group(body)
    box(chassis, carbon, 0, 0.167, 0, 0.78, 0.14, 0.57, 0.047)
    box(chassis, pearl, 0, 0.268, 0, 0.84, 0.117, 0.59, 0.036)
    box(chassis, hull, 0, 0.336, 0, 0.76, 0.039, 0.52, 0.015)
    for (const s of sides) {
      box(chassis, black, s * 0.405, 0.214, 0, 0.048, 0.121, 0.54, 0.02)
      box(chassis, ink, s * 0.435, 0.218, 0, 0.018, 0.038, 0.29, 0.006)
      box(chassis, ink, 0, 0.286, s * 0.297, 0.68, 0.05, 0.014, 0.006)
      for (const a of sides) {
        box(chassis, white, s * 0.43, 0.257, a * 0.218, 0.028, 0.04, 0.068, 0.005)
        box(chassis, rail, s * 0.279, 0.36, a * 0.176, 0.095, 0.02, 0.062)
      }
      for (let j = -2; j <= 2; j++) box(chassis, black, 0.062 * j, 0.363, s * 0.211, 0.035, 0.014, 0.063)
    }
    hub(chassis, black, 0, 0.39, 0, 0.212, 0.089)
    hub(chassis, ink, 0, 0.44, 0, 0.2, 0.025)
    hub(chassis, steel, 0, 0.466, 0, 0.17, 0.043)
    weld(chassis)
    const wheels = []
    const wheel = group(body)
    hub(wheel, black, 0, 0, 0, 0.143, 0.127, true)
    hub(wheel, steel, 0, 0, 0, 0.099, 0.139, true)
    hub(wheel, hull, 0, 0, 0, 0.074, 0.152, true)
    hub(wheel, ink, 0, 0, 0, 0.04, 0.16, true)
    for (let i = 0; i < 10; i++) {
      const a = i * pi * 0.2
      box(wheel, hull, 0.136 * Math.cos(a), 0.136 * Math.sin(a), 0, 0.021, 0.035, 0.134).rotation.z = a
    }
    weld(wheel)
    for (const x of sides)
      for (const s of sides) {
        const tire = wheels.length ? wheel.clone() : wheel
        tire.position.set(x * 0.253, 0.149, s * 0.31)
        wheels.push(tire)
        body.add(tire)
      }
    pool(body, 0, 0.058, 0, 1.45, 1.25, 0x000000, 0.98)
    pool(body, 0.045, 0.06, 0.06, 1.17, 0.94, 0x000000, 0.85)
    const load = group(rig)
    box(load, cargoPaint, 0, 0.187, 0, 0.405, 0.375, 0.405, 0.034)
    for (const s of sides) {
      box(load, ink, 0, 0.34, s * 0.202, 0.345, 0.023, 0.011)
      box(load, ink, s * 0.202, 0.34, 0, 0.011, 0.023, 0.345)
      for (const a of sides) {
        box(load, hull, 0.117 * a, 0.173, s * 0.204, 0.027, 0.303, 0.01)
        box(load, hull, s * 0.204, 0.173, 0.117 * a, 0.01, 0.303, 0.027)
      }
    }
    box(load, carbon, 0, 0.377, 0, 0.258, 0.018, 0.258, 0.006)
    hub(load, steel, 0, 0.39, 0, 0.096, 0.012)
    weld(load)
    const shade = pool(rig, 0, 0.062, 0, 0.76, 0.76, 0x000000, 0.62)
    const shoulder = group(body, 0, 0.53)
    const length = 0.493
    const upper = group(shoulder)
    const fore = group(upper, length)
    const tip = group(fore, length)
    for (const link of [upper, fore]) {
      hub(link, hull, 0, 0, 0, 0.104, 0.223, true)
      hub(link, steel, 0, 0, 0, 0.079, 0.234, true)
      hub(link, ink, 0, 0, 0, 0.051, 0.244, true)
      hub(link, carbon, 0, 0, 0, 0.025, 0.254, true)
      box(link, pearl, length / 2, 0, 0, length - 0.031, 0.122, 0.156, 0.032)
      for (const s of sides) box(link, hull, length / 2, 0, s * 0.078, 0.211, 0.057, 0.015, 0.006)
      weld(link)
    }
    hub(tip, carbon, 0, 0, 0, 0.072, 0.173, true)
    hub(tip, signal, 0, 0, 0, 0.043, 0.18, true)
    hub(tip, steel, 0, -0.056, 0, 0.087, 0.09)
    hub(tip, hull, 0, -0.1, 0, 0.135, 0.062)
    hub(tip, signal, 0, -0.13, 0, 0.111, 0.014)
    weld(tip)
    let current
    return (r, color, t, reverse, owner) => {
      if (current !== color) {
        ink.color.set(color)
        cargoPaint.color.set(color)
        for (const d of docks) d.material.color.set(color)
        for (const { glow } of routeLights) glow.material.color.set(color)
        current = color
      }
      const x = r.pos - 2
      const phase = (t * 0.88) % 1
      const sign = reverse ? -1 : 1
      body.position.x = x
      for (const { chase, stop, glow, s } of routeLights) {
        const approach = s !== sign
        chase.position.x = s * (0.62 + (approach ? 1 - phase : phase) * 1.09)
        chase.rotation.y = reverse ? pi : 0
        const enabled = owner === index || owner === null
        chase.visible = !r.done && (enabled || !approach) && sign * (chase.position.x - x) > 0.45
        stop.visible = glow.visible = approach && !enabled && sign * x < 0
        glow.material.opacity = 0.21 + 0.09 * Math.sin(2 * pi * t)
      }
      guide.color
        .copy(ink.color)
        .multiplyScalar(r.waiting ? 0.18 : r.done ? 0.25 : owner === index ? 0.8 : 0.5)
      for (const [i, dock] of docks.entries()) {
        const destination = i === Number(!reverse)
        dock.material.opacity = destination ? (r.done ? 0.53 : 0.25 + 0.1 * Math.sin(t * 5)) : 0.1
      }
      for (const tire of wheels) tire.rotation.z = -x / 0.149
      // Solve a two-link elbow in the moving turret plane. The electromagnet
      // stays level and the cube stays fixed under the magnet until release.
      const yaw = r.angle - (index * pi) / 2
      shoulder.rotation.y = -yaw
      const floor = 0.049
      const lift = floor + (r.lift - 1) / 67
      const dy = lift + 0.396 + 0.137 - 0.53
      const q2 = -2 * Math.acos(Math.min(1, Math.hypot(r.reach, dy) / (2 * length)))
      const q1 = Math.atan2(dy, r.reach) - q2 / 2
      upper.rotation.z = q1
      fore.rotation.z = q2
      tip.rotation.z = -q1 - q2
      signal.color.copy(r.cargo ? ink.color : steel.color)
      const cx = r.cargo ? x + r.reach * Math.cos(yaw) : r.dock - 2
      const cz = r.cargo ? r.reach * Math.sin(yaw) : 0
      load.position.set(cx, r.cargo ? lift : floor, cz)
      load.rotation.y = r.cargo ? -yaw : 0
      shade.position.set(cx, 0.059, cz)
      shade.material.opacity = r.cargo ? 0.56 - (lift - floor) * 0.54 : 0.56
      shade.scale.setScalar(0.68 + (r.cargo ? lift * 0.5 : 0))
    }
  }
  const cars = [vehicle(0), vehicle(1)]
  let resolution = 0
  return (state, colors, view) => {
    orbit(view)
    const next = Math.min(
      1320,
      Math.round(Math.max(320, canvas.clientWidth) * Math.max(1.5, devicePixelRatio)),
    )
    if (next !== resolution) {
      resolution = next
      renderer.setSize(next, Math.round((next * 423) / 640), false)
    }
    const { vehicles, t, owner, reverse } = state
    const active = owner !== null
    crossLight.color.set(active ? colors[owner] : 0x556574)
    crossingGlow.material.color.copy(crossLight.color)
    crossingGlow.material.opacity = active ? 0.27 : 0
    for (const r of vehicles) cars[r.axis](r, colors[r.axis], t, reverse, owner)
    renderer.render(scene, camera)
  }
}

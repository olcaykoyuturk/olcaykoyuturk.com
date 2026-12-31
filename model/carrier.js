import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function carrier(canvas, en, orbit) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setClearColor(0, 0)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 80)
  const paint = (color, metalness = 0.18, roughness = 0.48) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const white = paint(0xd7e5e6),
    side = paint(0x263842),
    steel = paint(0x8096a5, 0.65),
    rubber = paint(0x0b1117, 0, 0.9),
    black = paint(0x121d27),
    gold = paint(0xff9545, 0.4),
    teal = paint(0x136960)
  const lamp = new T.MeshBasicMaterial({ color: 0x50f3cf }),
    dim = paint(0x304959)
  const group = (parent = scene) => {
    const obj = new T.Group()
    parent.add(obj)
    return obj
  }
  const root = group(),
    chassis = group(root),
    lid = group(root),
    arm = group(root),
    wheels = []
  const caches = new Map()
  function add(parent, key, build, m, x, y, z) {
    if (!caches.has(key)) caches.set(key, build())
    const a = new T.Mesh(caches.get(key), m)
    a.position.set(x, y, z)
    parent.add(a)
    return a
  }
  function box(parent, m, x, y, z, w, h, d, r = 0.025) {
    return add(parent, [w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z)
  }
  function disk(parent, m, x, y, z, r, h, axis = 'z') {
    const mesh = add(parent, 'o' + r + ',' + h, () => new T.CylinderGeometry(r, r, h, 40), m, x, y, z)
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    if (axis === 'x') mesh.rotation.z = Math.PI / 2
    return mesh
  }
  function cable(parent, points, m, r = 0.02) {
    const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    parent.add(new T.Mesh(new T.TubeGeometry(line, 32, r, 7, false), m))
  }
  box(chassis, black, 0, 0.58, 0, 2.82, 0.34, 1.72, 0.08)
  box(chassis, side, 0.02, 0.99, 0, 2.72, 0.63, 1.78, 0.08)
  box(chassis, rubber, -1.25, 0.77, 0, 0.54, 0.45, 1.85)
  box(chassis, teal, -1.522, 0.8, 0, 0.026, 0.39, 0.92)
  for (const sign of [-1, 1]) {
    for (const [r, x, m] of [
      [0.18, -1.55, steel],
      [0.138, -1.64, rubber],
      [0.108, -1.647, dim],
      [0.076, -1.65, black],
    ])
      disk(chassis, m, x, 0.81, sign * 0.237, r, x === -1.55 ? 0.187 : 0.01, 'x')
    const wheel = group(root)
    wheel.position.set(0.72, 0.46, sign * 0.879)
    wheels.push(wheel)
    disk(wheel, rubber, 0, 0, 0, 0.443, 0.288)
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16
      box(wheel, black, 0.441 * Math.sin(a), 0.441 * Math.cos(a), 0, 0.047, 0.036, 0.292, 0.008).rotation.z =
        -a
    }
    for (const [m, r, d] of [
      [steel, 0.322, 0.153],
      [white, 0.28, 0.17],
      [side, 0.199, 0.19],
      [steel, 0.125, 0.202],
      [black, 0.054, 0.224],
    ])
      disk(wheel, m, 0, 0, sign * d, r, 0.03)
    for (let i = 0; i < 6; i++)
      disk(
        wheel,
        black,
        0.231 * Math.cos((i * Math.PI) / 3),
        0.231 * Math.sin((i * Math.PI) / 3),
        sign * 0.194,
        0.021,
        0.025,
      )
    disk(chassis, rubber, -1.05, 0.205, sign * 0.67, 0.205, 0.16)
    box(chassis, black, -0.56, 0.98, sign * 0.902, 1.04, 0.38, 0.032)
    for (let i = 0; i < 8; i++)
      box(chassis, dim, -0.93 + 0.1 * i, 0.98, sign * 0.932, 0.044, 0.235, 0.03).rotation.z = -0.29
    box(chassis, lamp, -0.7, 0.662, sign * 0.88, 0.51, 0.024, 0.035)
    box(lid, white, 0.2, 1.359, sign * 0.857, 2.34, 0.22, 0.125)
    box(lid, teal, 0.2, 1.31, sign * 0.928, 1.58, 0.037, 0.01)
    for (const x of [-0.81, 1.24]) disk(lid, side, x, 1.497, sign * 0.768, 0.043, 0.013, 'y')
  }
  box(lid, white, 0.18, 1.428, 0, 2.43, 0.124, 1.84, 0.052)
  box(lid, white, -1.23, 1.29, 0, 0.645, 0.137, 1.84, 0.047).rotation.z = 0.536
  box(lid, side, -1.23, 1.375, 0, 0.3, 0.04, 0.91).rotation.z = 0.536
  for (let i = 0; i < 8; i++)
    box(lid, lamp, -1.26, 1.393, (i - 3.5) * 0.089, 0.138, 0.026, 0.038).rotation.z = 0.536
  for (let i = 0; i < 7; i++) box(lid, side, 1.06, 1.5, (i - 3) * 0.12, 0.31, 0.025, 0.054)
  box(lid, teal, 0.28, 1.525, -0.63, 0.68, 0.053, 0.34)
  for (let i = 0; i < 5; i++) box(lid, gold, 0.08 + i * 0.09, 1.564, -0.72, 0.044, 0.025, 0.088)
  for (const [r, y, m] of [
    [0.59, 1.538, black],
    [0.515, 1.62, steel],
    [0.495, 1.664, lamp],
    [0.51, 1.71, teal],
    [0.399, 1.78, white],
  ])
    disk(arm, m, 0.22, y, 0, r, m === lamp ? 0.018 : 0.078, 'y')
  function axle(x, y, z = 0) {
    const hub = group(arm)
    hub.position.set(x, y, z)
    disk(hub, black, 0, 0, 0, 0.24, 0.59)
    for (const sign of [-1, 1]) {
      for (const [r, d, m] of [
        [0.217, 0.3, steel],
        [0.167, 0.322, black],
        [0.123, 0.35, dim],
        [0.078, 0.37, white],
        [0.031, 0.39, side],
      ])
        disk(hub, m, 0, 0, sign * d, r, 0.037)
      for (let i = 0; i < 4; i++)
        disk(hub, white, 0.144 * Math.sin(i * 1.57), 0.144 * Math.cos(i * 1.57), sign * 0.347, 0.014, 0.018)
    }
    return hub
  }
  function link(len, offset) {
    const beam = group(arm)
    for (const sign of [-1, 1]) {
      box(beam, white, len / 2, 0, sign * offset, len, 0.337, 0.082, 0.052)
      box(beam, teal, len / 2, 0, sign * (offset + 0.046), len - 0.53, 0.12, 0.022, 0.015)
      box(beam, black, len / 2, 0, sign * (offset + 0.061), len - 0.73, 0.04, 0.014)
      for (const x of [0.21, len - 0.21]) disk(beam, steel, x, 0, sign * (offset + 0.049), 0.047, 0.03)
    }
    box(beam, side, len * 0.54, 0, 0, len * 0.41, 0.17, offset * 1.9)
    for (let i = 0; i < 2; i++)
      cable(
        beam,
        [
          [0.04, 0.06, i * 0.05],
          [0.25, 0.22, i * 0.05],
          [len - 0.14, 0.24, i * 0.05],
          [len - 0.04, 0.03, i * 0.05],
        ],
        i ? gold : black,
        0.021,
      )
    return beam
  }
  const L = 1.57,
    M = 1.85
  axle(0.22, 1.99)
  const boom = link(L, 0.25),
    elbow = axle(0, 0),
    stick = link(M, 0.155),
    wrist = axle(0, 0)
  boom.position.set(0.22, 1.99, 0)
  box(wrist, black, 0, -0.244, 0, 0.33, 0.32, 0.42)
  disk(wrist, steel, 0, -0.413, 0, 0.225, 0.154, 'y')
  disk(wrist, teal, 0, -0.5, 0, 0.215, 0.063, 'y')
  disk(wrist, gold, 0, -0.548, 0, 0.178, 0.036, 'y')
  box(wrist, teal, -0.231, -0.195, 0.04, 0.095, 0.31, 0.49)
  disk(wrist, black, -0.315, -0.17, 0.045, 0.127, 0.17, 'x')
  disk(wrist, lamp, -0.407, -0.17, 0.045, 0.066, 0.018, 'x')
  const cube = group(root)
  cube.position.set(-2.19, 0.265, 0)
  box(cube, paint(0xe09b54, 0.45), 0, 0, 0, 0.53, 0.53, 0.53, 0.045)
  box(cube, steel, 0, 0.265, 0, 0.448, 0.009, 0.448, 0.015)
  for (const d of [-1, 1]) box(cube, gold, 0, d * 0.19, 0, 0.538, 0.014, 0.538)
  // Radial contact shadows keep the model legible against every site palette.
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const pen = tile.getContext('2d'),
    grad = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.48, '#ffffff92')
  grad.addColorStop(1, '#fff0')
  pen.fillStyle = grad
  pen.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(tile)
  function shade(x, y, z, w, h) {
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, color: 0, opacity: 0.96, depthWrite: false }),
    )
    plane.position.set(x, y, z)
    plane.rotation.x = -Math.PI / 2
    root.add(plane)
    return plane
  }
  shade(0, 0, 0, 4.8, 3.2)
  const under = shade(-2.19, 0, 0, 1.31, 1.22)
  const grid = new T.GridHelper(13, 26, 0x467272, 0x2d5555)
  grid.material.transparent = true
  grid.material.opacity = 0.23
  root.add(grid)
  scene.add(new T.HemisphereLight(0xd9edff, 0x6d7988, 1.9))
  for (const [x, y, z, color, k] of [
    [-4, 8, 4, 0xfff9ed, 2.25],
    [3, 6, -4, 0x51ffed, 3.3],
    [4, 1, 5, 0xa9caff, 0.9],
  ]) {
    const light = new T.DirectionalLight(color, k)
    light.position.set(x, y, z)
    scene.add(light)
  }
  const view = orbit(canvas.parentElement, schedule, { yaw: -0.69, pitch: 0.33, zoom: 1, x: 0, y: 0 }, canvas)
  let active = false,
    last = 0,
    frame = 0,
    raise = 0,
    apart = 0,
    grab = false,
    split = false
  const lift = document.querySelector('#lift'),
    explode = document.querySelector('#explode')
  function draw(now) {
    frame = 0
    if (!active || document.hidden) return
    const dt = last ? Math.min(0.07, (now - last) * 0.001) : 0
    last = now
    const ease = document.documentElement.dataset.motion === 'off' ? 1 : 1 - Math.exp(-dt * 6)
    const move = (n, v) => (Math.abs(n - v) < 0.001 ? v : n + (v - n) * ease)
    apart = move(apart, Number(split))
    raise = move(raise, Number(grab))
    const fy = 0.265 + Math.max(0, (raise - 0.46) / 0.54) * 1.24
    cube.position.y = fy
    under.material.opacity = 1 - (fy - 0.265) * 0.57
    const ty = fy + 0.831 + Math.max(0, 1 - raise / 0.46) * 1.18
    const r = 2.41,
      v = ty - 1.99,
      h = Math.hypot(r, v)
    const a = Math.atan2(v, r) + Math.acos((h * h + L * L - M * M) / (2 * h * L))
    const u = 0.22 - L * Math.cos(a),
      y = 1.99 + L * Math.sin(a)
    elbow.position.set(u, y, 0)
    stick.position.copy(elbow.position)
    boom.rotation.z = Math.PI - a
    stick.rotation.z = Math.atan2(ty - y, -2.19 - u)
    wrist.position.set(-2.19, ty, 0)
    arm.position.y = 0.74 * apart
    lid.position.y = apart * 0.38
    wheels.forEach((w, i) => (w.position.z = (i ? 1 : -1) * (0.879 + 0.75 * apart)))
    const target = new T.Vector3(-0.47, 1.72 + apart * 0.27, 0)
    const { yaw: angle, pitch, zoom, x, y: panY } = view
    const radius = 8 * Math.cos(pitch)
    camera.position.set(Math.sin(angle) * radius, 8 * Math.sin(pitch), Math.cos(angle) * radius).add(target)
    const aspect = canvas.width / canvas.height
    const span = Math.max(2.47, 2.91 / aspect) / zoom
    camera.left = span * aspect * (-1 - 2 * x)
    camera.right = span * aspect * (1 - 2 * x)
    camera.top = span * (1 + 2 * panY)
    camera.bottom = span * (-1 + 2 * panY)
    camera.updateProjectionMatrix()
    camera.lookAt(target)
    renderer.render(scene, camera)
    if (raise !== Number(grab) || apart !== Number(split)) schedule()
  }
  function schedule() {
    if (!frame && active && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function resetLabels() {
    explode.setAttribute('aria-pressed', String(split))
    explode.textContent = split ? (en ? 'Assemble' : 'Birleştir') : en ? 'Explode view' : 'Parçaları ayır'
    lift.textContent = grab ? (en ? 'Set down' : 'Küpü bırak') : en ? 'Pick up cube' : 'Küpü al'
    schedule()
  }
  lift.onclick = () => {
    split = false
    grab = !grab
    resetLabels()
  }
  explode.onclick = () => {
    split = !split
    grab = false
    resetLabels()
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    schedule()
  }
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting
    last = 0
    schedule()
  }).observe(canvas)
  document.addEventListener('visibilitychange', schedule)
  window.addEventListener('settings', () => {
    lamp.color.set(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())
    schedule()
  })
  resize()
}

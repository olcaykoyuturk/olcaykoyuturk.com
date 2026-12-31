import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// Coordinates in millimetres. Every instrument shares the same camera and lights.
export function inspector(canvas, accent, onBit) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
  if (!gl) return null
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-180, 180, 130, -130, 1, 1400)
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment()
  scene.environment = pm.fromScene(room, 0.05).texture
  scene.environmentIntensity = 0.83
  pm.dispose()
  room.dispose()
  const pi = Math.PI
  const steel = (color, metalness = 0.59, roughness = 0.32) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const flat = (color) => new T.MeshBasicMaterial({ color, toneMapped: false })
  const shell = steel(0xe2ecf2, 0.37),
    silver = steel(0x90a4b9, 0.85),
    carbon = steel(0x25303c),
    black = steel(0x080d12, 0.37),
    titanium = steel(0x485764)
  const led = flat(accent),
    amber = flat(0xff956a),
    dim = flat(0x30454c),
    paper = flat(0xe6f5fa)
  for (const [x, y, z, color, power] of [
    [-2, 4, 4, 0xecf6ff, 2],
    [1, 3, -4, accent, 3.5],
    [4, -1, 2, 0xb7d2ff, 1.1],
  ]) {
    const lamp = new T.DirectionalLight(color, power)
    if (color === accent) lamp.color = led.color
    lamp.position.set(x, y, z)
    scene.add(lamp)
  }
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  const memo = new Map()
  function mesh(parent, m, x, y, z, shape, build) {
    if (!memo.has(shape)) memo.set(shape, build())
    const o = new T.Mesh(memo.get(shape), m)
    parent.add(o)
    o.position.set(x, y, z)
    return o
  }
  const box = (g, m, x, y, z, w, h, d, r = 0) =>
    mesh(g, m, x, y, z, [w, h, d, r].join('/'), () =>
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    )
  function disk(g, m, x, y, z, r, h, vertical = false) {
    const o = mesh(g, m, x, y, z, 'c' + r + '/' + h, () => new T.CylinderGeometry(r, r, h, 48))
    if (!vertical) o.rotation.x = pi / 2
    return o
  }
  function label(g, text, x, y, z, size, color = '#dbebf2') {
    const c = document.createElement('canvas')
    c.width = Math.ceil(size * 5 * text.length * 0.67) + 18
    c.height = Math.ceil(size * 6)
    const p = c.getContext('2d')
    p.font = 'bold ' + size * 5 + 'px monospace'
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.fillStyle = color
    p.fillText(text, c.width / 2, c.height / 2)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const m = new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false })
    mesh(g, m, x, y, z, 'l' + c.width + '/' + c.height, () => new T.PlaneGeometry(c.width / 5, c.height / 5))
  }
  function joint(g, r) {
    for (const s of [-1, 1]) {
      for (const [mat, z, rad, d] of [
        [carbon, 0.39, 1, 0.76],
        [silver, 0.795, 0.92, 0.13],
        [black, 0.853, 0.83, 0.083],
        [led, 0.917, 0.71, 0.05],
        [carbon, 0.962, 0.635, 0.089],
        [silver, 1.014, 0.37, 0.052],
        [black, 1.052, 0.255, 0.029],
      ]) {
        disk(g, mat, 0, 0, s * z * r, r * rad, r * d)
      }
      for (let i = 0; i < 6; i++)
        disk(
          g,
          silver,
          r * 0.49 * Math.cos((i * pi) / 3),
          r * 0.49 * Math.sin((i * pi) / 3),
          s * 1.017 * r,
          r * 0.05,
          0.55,
        )
    }
  }
  function manipulator(g) {
    disk(g, black, 0, -37, 0, 49, 8, true)
    disk(g, silver, 0, -32, 0, 46, 5, true)
    disk(g, carbon, 0, -25, 0, 41, 12, true)
    disk(g, led, 0, -19, 0, 39, 2, true)
    disk(g, shell, 0, -15, 0, 36, 6, true)
    box(g, carbon, 0, -10, 0, 44, 29, 40, 6)
    for (let i = 0; i < 36; i++) {
      const a = (i * pi) / 18
      box(g, i % 3 ? silver : led, 38 * Math.cos(a), -18, 38 * Math.sin(a), 4, 1.6, 1).rotation.y = -a
    }
    const upper = group(g),
      lower = group(upper, 120),
      wrist = group(lower, 90)
    for (const [seg, len, r] of [
      [upper, 120, 22],
      [lower, 90, 17],
    ]) {
      joint(seg, r)
      box(seg, black, len / 2, 0, 0, len - 8, r * 1.19, r * 0.99, 5)
      box(seg, shell, len / 2, 2, 0, len - 25, r * 1.31, r * 1.11, 5)
      for (const s of [-1, 1]) {
        box(seg, carbon, len / 2, 2, s * r * 0.554, len - 45, r * 0.79, 3, 1.5)
        box(seg, led, len / 2, 6, s * (r * 0.555 + 1.65), len - 56, 1.2, 0.66)
        for (let i = 0; i < 4; i++)
          box(seg, titanium, len * 0.57 + i * 3.9, 0.5, s * (r * 0.56 + 1.7), 1.4, 5, 0.66).rotation.z = -0.29
        const points = [
          [3, r * 0.55, 0],
          [27, r * 0.96, 0],
          [len - 22, r * 0.87, 0],
          [len - 6, r * 0.51, 0],
        ]
        const spline = new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 4 * s)))
        seg.add(new T.Mesh(new T.TubeGeometry(spline, 24, 1.62, 8, false), s === 1 ? carbon : silver))
      }
      label(seg, len + ' mm', len * 0.398, 0, r * 0.56 + 2.2, 5.1)
    }
    joint(wrist, 11)
    box(wrist, carbon, 0, -12, 0, 20, 10, 16, 2)
    for (const s of [-1, 1]) {
      box(wrist, silver, s * 8, -20, 0, 3.8, 13, 11, 1)
      box(wrist, black, s * 7, -25, 0, 4.5, 6, 12, 1)
    }
    const target = group(g)
    const ring = mesh(target, led, 0, 0, 23, 'ring', () => new T.TorusGeometry(14, 0.65, 8, 56))
    for (const s of [-1, 1]) {
      box(target, led, s * 16, 0, 23, 8, 0.81, 1)
      box(target, led, 0, s * 16, 23, 0.81, 8, 1)
    }
    const floor = new T.GridHelper(510, 30, 0x96adbb, 0x22343c)
    floor.material.color = led.color
    floor.position.y = -41
    floor.material.transparent = true
    floor.material.opacity = 0.43
    g.add(floor)
    let q1 = 0.4,
      q2 = -0.4
    return (d, t, ease) => {
      q1 += (d.q1 - q1) * ease
      q2 += (d.q2 - q2) * ease
      upper.rotation.z = q1
      lower.rotation.z = q2
      wrist.rotation.z = -q1 - q2
      target.position.set(d.x, d.y, 0)
      ring.material = d.reachable ? led : amber
      ring.scale.setScalar(1 + Math.sin(t * 4) * 0.069)
      const xs = [0, d.x, 120 * Math.cos(q1), 120 * Math.cos(q1) + 90 * Math.cos(q1 + q2)]
      const ys = [-42, d.y, 120 * Math.sin(q1), 120 * Math.sin(q1) + 90 * Math.sin(q1 + q2)]
      g.position.x = -(Math.max(...xs) + Math.min(...xs)) / 2
      g.position.y = -(Math.max(...ys) + Math.min(...ys)) / 2
      return Math.max(
        257,
        Math.max(...ys) - Math.min(...ys) + 110,
        (Math.max(...xs) - Math.min(...xs) + 133) / camera.aspect,
      )
    }
  }
  function board(g, name) {
    box(g, black, 0, 0, -11, 286, 156, 24, 10)
    box(g, titanium, 0, 0, 1, 282, 152, 5, 3)
    box(g, carbon, 0, 0, 4, 279, 149, 5, 3)
    box(g, black, 0, -8, 7, 254, 102, 3, 1.4)
    for (const x of [-131, 131])
      for (const y of [-66, 66]) {
        disk(g, silver, x, y, 7, 4.1, 2)
        box(g, black, x, y, 8.2, 5, 1, 0.5).rotation.z = 0.5
      }
    for (let i = 0; i < 4; i++) disk(g, i === 0 ? led : titanium, 96 + i * 7, 57, 7, 1.8, 2)
    label(g, name, -61, 57, 7.2, 9)
    for (let i = 0; i < 17; i++) box(g, titanium, 86 + i * 2.2, -67, 6.7, 1.1, 6, 1)
  }
  function serial(g) {
    board(g, 'UART    TX → RX')
    const parts = []
    for (let i = 0; i < 12; i++) {
      const node = group(g)
      box(node, black, 0, -9, 12, 15, 61, 6, 2)
      const tile = box(node, led, 0, 0, 18, 14, 10, 9, 2)
      const rail = box(node, dim, 0, 0, 13, 1.6, 44, 1)
      const pin = box(node, dim, 0, 0, 18, 22, 2, 2)
      label(node, String(i + 1), 0, -49, 10, 6)
      parts.push({ node, tile, pin, rail })
    }
    label(g, '1', -119, 14, 10, 8)
    label(g, '0', -119, -31, 10, 8)
    return (d, t) => {
      const stride = 215 / d.levels.length,
        active = Math.floor(t * 3.5) % d.levels.length
      parts.forEach(({ node, tile, pin, rail }, i) => {
        node.visible = i < d.levels.length
        node.position.x = (i - (d.levels.length - 1) / 2) * stride
        tile.position.y = pin.position.y = d.levels[i] ? 13 : -31
        pin.scale.x = stride / 22
        pin.material = led
        rail.position.y = -9
        rail.material = i === active ? paper : dim
        tile.position.z = i === active ? 27 : 18
        tile.material = i === active ? paper : d.levels[i] ? led : titanium
      })
    }
  }
  function analogue(g) {
    board(g, 'ADC    INPUT')
    const ticks = []
    for (let i = 0; i <= 40; i++) {
      const a = pi * (1 - i / 40)
      const bar = box(
        g,
        dim,
        86 * Math.cos(a),
        -45 + 79 * Math.sin(a),
        11,
        i % 5 === 0 ? 3.8 : 2.1,
        i % 5 === 0 ? 13 : 7,
        4,
      )
      bar.rotation.z = a - pi / 2
      ticks.push(bar)
    }
    const hand = group(g, 0, -45, 14)
    box(hand, led, 34, 0, 0, 75, 3, 3, 1)
    disk(hand, silver, 0, 0, 0, 12, 9)
    disk(hand, carbon, 0, 0, 6, 9, 6)
    disk(hand, led, 0, 0, 10, 3, 2)
    label(g, '0 V', -109, -44, 13, 9)
    label(g, 'REF', 108, -44, 13, 9)
    label(g, '½', 0, 12, 13, 10)
    return (d, t, ease) => {
      hand.rotation.z += (pi * (1 - d.ratio) - hand.rotation.z) * ease
      ticks.forEach((m, i) => (m.material = i / 40 <= d.ratio ? (d.input > d.ref ? amber : led) : dim))
    }
  }
  const pick = []
  function register(g) {
    board(g, '16 BIT    MSB → LSB')
    for (let i = 0; i < 16; i++) {
      const x = ((i % 8) - 3.5) * 29,
        y = i < 8 ? 21 : -31
      box(g, titanium, x, y, 10, 23, 32, 6, 2)
      box(g, black, x, y, 13, 20, 29, 4, 1.8)
      const key = box(g, shell, x, y, 18, 17, 16, 12, 2)
      // Include the bezel and both switch positions in the pointer target.
      const target = box(g, shell, x, y, 16, 28, 40, 18)
      target.visible = false
      target.userData.index = i
      const lamp = box(g, led, x, y, 24, 10, 2.8, 1, 0.4)
      label(g, String(15 - i), x, y - 22, 9, 6)
      pick.push({ key, lamp, y, target })
    }
    return (d, t, ease) =>
      pick.forEach(({ key, lamp, y }, i) => {
        const on = d.value & (1 << (15 - i))
        key.position.y += (y + (on ? 6 : -6) - key.position.y) * ease
        key.material = on ? shell : titanium
        lamp.position.y = key.position.y
        lamp.material = on ? led : black
      })
  }
  const models = {},
    factories = { arm: manipulator, uart: serial, adc: analogue, bits: register }
  const ray = new T.Raycaster()
  let yaw = 0,
    tilt = 0,
    zoom = 1,
    drag = null,
    width,
    height
  const reset = () => {
    yaw = 0
    tilt = 0
    zoom = 1
  }
  function move(dx, dy) {
    yaw += dx
    tilt = Math.max(-1.12, Math.min(1.12, tilt + dy))
  }
  function magnify(f) {
    zoom = Math.min(2.25, Math.max(0.65, zoom * f))
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, travel: 0 }
  }
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    drag.travel += Math.abs(dx) + Math.abs(dy)
    move(-dx * 0.009, dy * 0.008)
  }
  canvas.onpointerup = (e) => {
    if (drag && e.isPrimary && drag.travel < 6 && models.bits?.g.visible && camera.position.z > 0) {
      const box = canvas.getBoundingClientRect()
      ray.setFromCamera(
        { x: ((e.clientX - box.left) * 2) / width - 1, y: 1 - ((e.clientY - box.top) * 2) / height },
        camera,
      )
      const hit = ray.intersectObjects(
        pick.map((p) => p.target),
        false,
      )[0]
      if (hit) onBit(hit.object.userData.index)
    }
    drag = null
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.onkeydown = (e) => {
    const keys = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, 0.13], ArrowDown: [0, -0.13] }
    if (!Object.hasOwn(keys, e.key)) return
    e.preventDefault()
    move(...keys[e.key])
  }
  function resize() {
    width = Math.max(canvas.clientWidth, 1)
    height = Math.max(canvas.clientHeight, 1)
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1, 1400 / width))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
  }
  resize()
  let previous = ''
  function draw(data, t, dt, still) {
    if (!data) return
    if (!models[data.kind]) {
      const g = group(scene)
      models[data.kind] = { g, pose: factories[data.kind](g) }
    }
    if (previous !== data.kind) {
      reset()
      for (const [key, model] of Object.entries(models)) model.g.visible = key === data.kind
      previous = data.kind
    }
    const model = models[data.kind]
    const ease = still ? 1 : 1 - Math.exp(-dt * 10)
    const size = model.pose(data, t, ease) || Math.max(227, 363 / camera.aspect)
    const h = size / (2 * zoom)
    camera.left = -h * camera.aspect
    camera.right = -camera.left
    camera.top = h
    camera.bottom = -h
    camera.updateProjectionMatrix()
    const angle = (data.kind === 'arm' ? 0.365 : -0.17) + yaw + 0.081 * Math.sin(t * 0.64)
    const el = 0.24 + tilt
    camera.position.set(
      620 * Math.sin(angle) * Math.cos(el),
      620 * Math.sin(el),
      620 * Math.cos(angle) * Math.cos(el),
    )
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
  }
  return { draw, resize, reset, magnify, setAccent: (color) => led.color.set(color) }
}

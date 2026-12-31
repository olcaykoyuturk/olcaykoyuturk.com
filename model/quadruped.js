export { createFleetScene } from './fleet.js'
export { inspector } from './inspector.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { humanoid, rover, drone, pulse } from './vehicles.js'
import { createField } from './field.js'
import { contactEffects } from './contact.js'

const pi = Math.PI
const V = (...coords) => new T.Vector3(...coords)
const steel = (color, metalness = 0.65, roughness = 0.35) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
const flat = (color) => new T.MeshBasicMaterial({ color, toneMapped: false })

export function buildRobot(canvas, accent) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  renderer.outputColorSpace = T.SRGBColorSpace
  const scene = new T.Scene()
  const span = 4.48,
    aspect = 1.17
  const camera = new T.OrthographicCamera(-span / 2, span / 2, span / 2 / aspect, -span / 2 / aspect, 0.1, 35)
  camera.position.set(-4.65, 3.45, 7.2)
  camera.lookAt(0.185, 1.025, 0)
  const env = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(env, 0.04).texture
  scene.environmentIntensity = 0.81
  env.dispose()
  pmrem.dispose()
  const dark = steel(0x11171e, 0.54, 0.37),
    carbon = steel(0x232c37, 0.63, 0.33)
  const rubber = steel(0x080c11, 0.08, 0.66),
    ti = steel(0x586775, 0.78, 0.25)
  const pearl = steel(0xbecbd2, 0.48, 0.28),
    shell = steel(0xe2e9ef, 0.35, 0.29)
  const rim = steel(0x94a7b6, 0.93, 0.19),
    glass = steel(0x071019, 0.49, 0.115)
  const lens = steel(0x092331, 0.74, 0.1),
    black = flat(0x03070b)
  const light = flat(accent),
    white = flat(0xeaffff),
    red = flat(0xfd986b)
  const lightSources = []
  function sun(color, strength, x, y, z) {
    const key = new T.DirectionalLight(color, strength)
    key.position.set(x, y, z)
    scene.add(key)
    return key
  }
  sun(0xf4faff, 2.1, -4, 6, 3)
  sun(0x9dbce5, 1.3, 3, 2, 3)
  lightSources.push(sun(accent, 4.1, 3, 2, -3), sun(accent, 1.4, -2, -2, 1))
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  const templates = new Map()
  function part(parent, geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function box(g, mat, x, y, z, a, b, c, round = 0) {
    const key = [a, b, c, round].join(':')
    if (!templates.has(key))
      templates.set(key, round ? new RoundedBoxGeometry(a, b, c, 2, round) : new T.BoxGeometry(a, b, c))
    return part(g, templates.get(key), mat, x, y, z)
  }
  function barrel(g, mat, x, y, z, r, h, axis = 'z', r2 = r, segments = 36) {
    const key = [r, h, r2, segments].join('c')
    if (!templates.has(key)) templates.set(key, new T.CylinderGeometry(r, r2, h, segments))
    const m = part(g, templates.get(key), mat, x, y, z)
    if (axis === 'z') m.rotation.x = pi / 2
    if (axis === 'x') m.rotation.z = pi / 2
    return m
  }
  function cable(g, mat, coords, r = 0.018) {
    const spline = new T.CatmullRomCurve3(coords.map((v) => V(...v)))
    return part(g, new T.TubeGeometry(spline, 18, r, 8, false), mat)
  }
  // Batch all rigid parts of each link. Only the pivots are updated per frame.
  function weld(g) {
    const batches = new Map()
    g.updateWorldMatrix(true, true)
    const inv = g.matrixWorld.clone().invert()
    g.traverse((o) => {
      if (!o.isMesh) return
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      if (!batches.has(o.material)) batches.set(o.material, [])
      batches.get(o.material).push(geo)
    })
    g.clear()
    for (const [mat, geos] of batches) {
      part(g, mergeGeometries(geos), mat)
      geos.forEach((a) => a.dispose())
    }
  }
  // Soft pools of light under the chassis and contact shadows under the toes.
  function haloTexture() {
    const el = document.createElement('canvas')
    el.width = el.height = 128
    const pen = el.getContext('2d'),
      grad = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [r, o] of [
      [0, 1],
      [0.2, 0.73],
      [0.47, 0.22],
      [1, 0],
    ])
      grad.addColorStop(r, 'rgba(255,255,255,' + o + ')')
    pen.fillStyle = grad
    pen.fillRect(0, 0, 128, 128)
    return new T.CanvasTexture(el)
  }
  const haze = haloTexture()
  const traces = contactEffects(T, scene, renderer, light.color, haze)
  const contacts = []
  const emit = (node, type, dir = 1) => contacts.push({ node, type, dir })
  function ground(color, opacity, u, v, w, d, h = 0.001) {
    const p = part(
      scene,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({ map: haze, color, opacity, transparent: true, depthWrite: false }),
      u,
      h,
      v,
    )
    p.rotation.x = -pi / 2
    return p
  }
  ground(0x000000, 0.5, 0.05, 0.03, 5.25, 2.99)
  const pool = ground(accent, 0.2, 0, -0.15, 4.4, 2.4, 0.01)
  const flareMat = new T.SpriteMaterial({
    map: haze,
    color: accent,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    toneMapped: false,
  })
  function flare(g, x, y, z, size) {
    const sprite = new T.Sprite(flareMat)
    sprite.position.set(x, y, z)
    sprite.scale.set(size, size, 1)
    g.add(sprite)
    return sprite
  }
  function drive(g, s, r = 0.206) {
    for (const [radius, z, h, mat] of [
      [1, 0, 0.177, dark],
      [0.97, 0.083, 0.045, ti],
      [0.865, 0.104, 0.036, rubber],
      [0.79, 0.128, 0.017, light],
      [0.735, 0.138, 0.026, carbon],
      [0.56, 0.15, 0.026, dark],
      [0.47, 0.165, 0.016, ti],
      [0.37, 0.175, 0.018, carbon],
      [0.2, 0.185, 0.014, black],
    ]) {
      barrel(g, mat, 0, 0, (s * z * r) / 0.206, r * radius, (h * r) / 0.206)
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4
      barrel(
        g,
        rim,
        r * 0.638 * Math.cos(a),
        r * 0.638 * Math.sin(a),
        (s * 0.152 * r) / 0.206,
        r * 0.044,
        0.009,
        'z',
        r * 0.044,
        6,
      )
    }
  }
  const dog = group(scene)
  const body = group(dog)
  const frame = group(body)
  box(frame, dark, 0, 0, 0, 2.54, 0.56, 0.89, 0.15)
  box(frame, carbon, 0.03, -0.195, 0, 1.96, 0.29, 0.76, 0.08)
  box(frame, black, 0, 0.17, 0, 2.48, 0.22, 0.955, 0.09)
  box(frame, pearl, 0.02, 0.245, 0, 2.4, 0.183, 0.951, 0.085)
  box(frame, shell, 0.095, 0.308, 0, 1.72, 0.116, 0.94, 0.052)
  box(frame, dark, 0.45, 0.367, 0, 0.77, 0.05, 0.68, 0.02)
  for (let j = 0; j < 11; j++) box(frame, ti, 0.136 + j * 0.063, 0.398, 0, 0.025, 0.018, 0.52, 0.006)
  box(frame, carbon, -0.35, 0.373, 0, 0.48, 0.055, 0.64, 0.022)
  for (const s of [-1, 1]) {
    box(frame, ti, 0.07, 0.003, s * 0.44, 1.96, 0.355, 0.09, 0.044)
    box(frame, carbon, 0, 0.012, s * 0.473, 1.65, 0.37, 0.087, 0.043)
    box(frame, light, 0.018, 0.19, s * 0.482, 1.61, 0.019, 0.023, 0.008)
    box(frame, ti, 0, -0.184, s * 0.469, 1.64, 0.048, 0.076, 0.015)
    for (let i = 0; i < 7; i++) {
      box(frame, black, 0.225 + i * 0.059, 0.003, s * 0.519, 0.034, 0.219, 0.019, 0.008).rotation.z = -0.31
    }
    for (const x of [-0.58, 0.64])
      for (const y of [-0.121, 0.123]) barrel(frame, rim, x, y, s * 0.524, 0.016, 0.012, 'z', 0.016, 6)
    for (const x of [-0.968, 0.968]) {
      box(frame, dark, x, 0.003, s * 0.46, 0.574, 0.47, 0.219, 0.081)
      box(frame, pearl, x, 0.103, s * 0.488, 0.525, 0.305, 0.201, 0.071)
      barrel(frame, ti, x, 0, s * 0.574, 0.243, 0.16)
      barrel(frame, carbon, x, 0, s * 0.616, 0.226, 0.13)
      box(frame, rubber, x, 0.284, s * 0.412, 0.32, 0.084, 0.102, 0.031)
      for (let i = 0; i < 4; i++) box(frame, ti, x - 0.115 + i * 0.074, 0.329, s * 0.423, 0.025, 0.018, 0.076)
    }
    box(frame, carbon, 1.204, 0.04, s * 0.408, 0.227, 0.39, 0.11, 0.035)
    box(frame, red, 1.322, 0.11, s * 0.41, 0.022, 0.048, 0.08)
  }
  // Raised OK badge, using the same outlines as the portfolio wordmark.
  const mark = document.createElement('canvas')
  mark.width = 304
  mark.height = 160
  const painter = mark.getContext('2d')
  painter.scale(4, 4)
  painter.fillStyle = '#fff'
  painter.fill(new Path2D(document.querySelector('.mark path').getAttribute('d')), 'evenodd')
  const badge = new T.CanvasTexture(mark)
  badge.anisotropy = 4
  const emblem = part(
    frame,
    new T.PlaneGeometry(0.397, 0.209),
    new T.MeshBasicMaterial({ map: badge, alphaTest: 0.45, color: 0xe6f1f5 }),
    -0.195,
    0.01,
    0.526,
  )
  const reverse = emblem.clone()
  reverse.position.z = -0.526
  reverse.rotation.y = pi
  frame.add(reverse)
  for (let i = 0; i < 3; i++)
    box(frame, i === 0 ? light : ti, -0.463 - i * 0.032, 0, 0.524, 0.013, 0.083, 0.008)
  // Low-profile rotating range finder.
  const tower = group(body, -0.344, 0.403, 0)
  barrel(frame, dark, -0.344, 0.421, 0, 0.196, 0.065, 'y')
  barrel(tower, ti, 0, 0.07, 0, 0.152, 0.06, 'y')
  barrel(tower, glass, 0, 0.132, 0, 0.146, 0.093, 'y')
  barrel(tower, light, 0, 0.159, 0, 0.148, 0.015, 'y')
  barrel(tower, carbon, 0, 0.202, 0, 0.158, 0.062, 'y', 0.151)
  barrel(tower, ti, 0, 0.235, 0, 0.12, 0.012, 'y')
  box(tower, white, 0, 0.119, 0.147, 0.039, 0.032, 0.01)
  for (const s of [-1, 1]) {
    barrel(frame, dark, 1.057, 0.36, s * 0.255, 0.047, 0.096, 'y')
    barrel(frame, ti, 1.057, 0.42, s * 0.255, 0.032, 0.048, 'y')
    const mast = group(frame, 1.057, 0.435, s * 0.255)
    mast.rotation.z = -0.38
    barrel(mast, rubber, 0, 0.184, 0, 0.016, 0.38, 'y', 0.026, 12)
    barrel(mast, carbon, 0, 0.398, 0, 0.024, 0.066, 'y')
    barrel(mast, light, 0, 0.427, 0, 0.024, 0.011, 'y')
  }
  // Two removable rails with captive screws and a recessed sensor hatch.
  for (const s of [-1, 1]) {
    const z = s * 0.329
    box(frame, carbon, -0.065, 0.369, z, 1.88, 0.059, 0.069, 0.021)
    box(frame, rim, -0.056, 0.401, z, 1.71, 0.011, 0.035, 0.005)
    for (const x of [-0.91, -0.702, 0.574, 0.81]) {
      barrel(frame, rubber, x, 0.404, z, 0.032, 0.016, 'y')
      barrel(frame, rim, x, 0.414, z, 0.018, 0.009, 'y', 0.019, 6)
    }
    box(frame, carbon, -0.79, 0.373, s * 0.137, 0.298, 0.041, 0.216, 0.016)
    for (let i = 0; i < 4; i++)
      box(frame, i === 0 ? light : ti, -0.89 + i * 0.059, 0.395, s * 0.137, 0.025, 0.013, 0.146, 0.005)
    for (const x of [-0.524, 0.56]) box(frame, rim, x, -0.199, s * 0.482, 0.18, 0.04, 0.052, 0.015)
  }
  weld(frame)
  // Sensor turret has separate yaw and pitch. The neck stays inside its socket.
  const head = group(body, -1.115, 0.056, 0)
  const visor = group(head)
  barrel(visor, ti, -0.072, 0, 0, 0.241, 0.72)
  box(visor, carbon, -0.217, 0.022, 0, 0.55, 0.517, 0.91, 0.129)
  box(visor, shell, -0.25, 0.15, 0, 0.554, 0.29, 0.958, 0.106)
  box(visor, dark, -0.477, 0.025, 0, 0.174, 0.424, 0.915, 0.086)
  box(visor, glass, -0.54, 0.026, 0, 0.106, 0.335, 0.84, 0.051)
  box(visor, light, -0.596, 0.131, 0, 0.013, 0.012, 0.591, 0.004)
  box(visor, ti, -0.397, -0.208, 0, 0.26, 0.089, 0.737, 0.039)
  box(visor, carbon, -0.493, -0.2, 0, 0.107, 0.064, 0.538, 0.025)
  for (const s of [-1, 1]) {
    for (const [x, r, m] of [
      [-0.59, 0.109, rubber],
      [-0.599, 0.097, ti],
      [-0.609, 0.085, black],
      [-0.619, 0.069, light],
      [-0.625, 0.054, lens],
      [-0.634, 0.037, light],
      [-0.642, 0.016, white],
    ]) {
      barrel(visor, m, x, 0.013, s * 0.246, r, 0.018, 'x')
    }
    box(visor, carbon, -0.287, 0.063, s * 0.477, 0.273, 0.138, 0.028, 0.013)
    box(visor, light, -0.31, 0.063, s * 0.494, 0.178, 0.029, 0.01, 0.004)
    for (let i = 0; i < 3; i++)
      box(visor, black, -0.371 + i * 0.069, -0.093, s * 0.451, 0.036, 0.077, 0.015, 0.005).rotation.z = 0.27
    box(visor, ti, -0.315, 0.293, s * 0.352, 0.204, 0.016, 0.038, 0.007)
  }
  box(visor, carbon, -0.601, -0.009, 0, 0.042, 0.085, 0.114, 0.012)
  barrel(visor, black, -0.624, 0, 0, 0.031, 0.021, 'x')
  for (const s of [-1, 1]) {
    box(visor, ti, -0.575, 0.204, s * 0.363, 0.079, 0.039, 0.177, 0.016)
    for (let i = 0; i < 3; i++)
      box(visor, i === 2 ? light : carbon, -0.402 + i * 0.082, 0.296, s * 0.155, 0.037, 0.013, 0.184, 0.005)
    barrel(visor, ti, -0.61, -0.085, s * 0.372, 0.024, 0.035, 'x', 0.024, 6)
    barrel(visor, lens, -0.632, -0.085, s * 0.372, 0.016, 0.018, 'x')
    box(visor, shell, -0.468, -0.17, s * 0.375, 0.149, 0.081, 0.126, 0.033)
  }
  weld(visor)
  for (const s of [-1, 1]) flare(head, -0.651, 0.013, s * 0.246, 0.45)

  const legs = []
  for (const s of [-1, 1])
    for (const front of [true, false]) {
      const hipX = front ? -0.968 : 0.968
      const hipZ = s * 0.7
      const footX = front ? -1.315 : 1.19
      const footZ = s * 0.763
      const upper = group(dog),
        lower = group(dog),
        ankle = group(dog)
      drive(upper, s, 0.226)
      // The shank has a dark load-bearing spar and a removable outer shell.
      box(upper, carbon, 0, -0.502, 0, 0.263, 0.777, 0.186, 0.065)
      box(upper, ti, 0, -0.459, s * 0.071, 0.242, 0.603, 0.098, 0.041)
      box(upper, shell, 0, -0.416, s * 0.128, 0.208, 0.468, 0.07, 0.033)
      box(upper, carbon, 0.004, -0.49, s * 0.165, 0.073, 0.216, 0.015, 0.007)
      box(upper, light, 0.004, -0.489, s * 0.176, 0.02, 0.155, 0.009, 0.003)
      for (const a of [-1, 1]) barrel(upper, dark, a * 0.061, -0.31, s * 0.165, 0.017, 0.012, 'z', 0.017, 6)
      for (let i = 0; i < 4; i++)
        box(upper, rubber, 0, -0.68 - 0.043 * i, s * 0.096, 0.171, 0.022, 0.022, 0.006)
      cable(
        upper,
        rubber,
        [
          [0.122, -0.065, -s * 0.04],
          [0.214, -0.285, -s * 0.061],
          [0.18, -0.642, 0],
          [0.102, -0.874, 0],
        ],
        0.031,
      )
      cable(
        upper,
        ti,
        [
          [0.127, -0.1, -s * 0.032],
          [0.201, -0.253, -s * 0.01],
          [0.152, -0.698, s * 0.01],
          [0.108, -0.864, 0],
        ],
        0.011,
      )
      drive(lower, s, 0.157)
      barrel(lower, ti, 0, 0, -s * 0.072, 0.135, 0.034)
      barrel(lower, carbon, 0, 0, -s * 0.091, 0.105, 0.021)
      barrel(lower, rim, 0, 0, -s * 0.107, 0.055, 0.019)
      barrel(lower, carbon, 0, -0.493, 0, 0.121, 0.806, 'y', 0.065, 10)
      box(lower, ti, 0.011, -0.369, s * 0.071, 0.139, 0.492, 0.066, 0.032)
      box(lower, pearl, -0.001, -0.32, s * 0.105, 0.117, 0.337, 0.037, 0.018)
      box(lower, rubber, -0.008, -0.493, s * 0.114, 0.085, 0.041, 0.037, 0.009)
      barrel(lower, rim, 0, -0.741, 0, 0.071, 0.297, 'y')
      barrel(lower, carbon, 0, -0.832, 0, 0.084, 0.112, 'y')
      barrel(lower, light, 0, -0.878, 0, 0.086, 0.012, 'y')
      barrel(lower, rubber, 0.135, -0.44, 0, 0.033, 0.552, 'y')
      barrel(lower, rim, 0.135, -0.685, 0, 0.021, 0.227, 'y')
      box(lower, carbon, 0.076, -0.775, 0, 0.167, 0.061, 0.08, 0.02)
      barrel(ankle, carbon, 0, 0, 0, 0.105, 0.176)
      barrel(ankle, ti, 0, 0, s * 0.094, 0.062, 0.023)
      box(ankle, rubber, -0.018, -0.066, 0, 0.284, 0.13, 0.203, 0.058)
      box(ankle, carbon, -0.028, -0.028, 0, 0.264, 0.074, 0.21, 0.031)
      for (let i = 0; i < 4; i++) box(ankle, rubber, -0.115 + i * 0.062, -0.112, 0, 0.043, 0.044, 0.18, 0.008)
      for (const edge of [-1, 1]) {
        box(lower, carbon, edge * 0.052, -0.338, s * 0.125, 0.014, 0.202, 0.022, 0.006)
        barrel(ankle, rim, edge * 0.061, -0.057, s * 0.101, 0.013, 0.018, 'z', 0.013, 6)
      }
      for (let i = 0; i < 4; i++) barrel(lower, rubber, 0, -0.59 - 0.036 * i, 0, 0.082, 0.018, 'y')
      box(upper, ti, 0, -0.62, s * 0.135, 0.205, 0.027, 0.04, 0.009)
      weld(upper)
      weld(lower)
      weld(ankle)
      const shadow = ground(0x000000, 1, footX, footZ, 1.03, 0.78, 0.018)
      dog.add(shadow)
      legs.push({ upper, lower, ankle, hipX, hipZ, footX, footZ, front, s, shadow })
    }
  templates.clear()
  function color(value) {
    light.color.set(value)
    pool.material.color.set(value)
    flareMat.color.set(value)
    lightSources.forEach((l) => l.color.set(value))
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, Math.max(1.35, devicePixelRatio), 1200 / w))
    renderer.setSize(w, h, false)
  }
  // Solve two rigid links in the plane of each planted toe. Project the
  // forward direction onto the plane normal to the hip-to-ankle vector.
  const down = V(0, -1, 0)
  function link(group, a, b) {
    group.position.copy(a)
    group.quaternion.setFromUnitVectors(down, b.clone().sub(a).normalize())
  }
  function trot(t, hx, hy, tap, path, arrived, r) {
    const mix = path?.mix ?? 0
    const bow = pulse(tap, 1.62, 3.58) * (1 - mix)
    const walk = pulse(tap, 0, 1.65, 0.25) * (1 - mix)
    const gait = tap * 8.6
    const sway = Math.sin(t * 0.94)
    const bob = path ? mix * Math.sin(path.phase) ** 2 : 0
    const jump = 0.26 * r.jump + 0.215 * r.hop
    body.position.set(
      -0.035 * bow + 0.024 * sway + 0.045 * walk * Math.sin(gait),
      1.565 + 0.029 * Math.sin(2.43 * t) - 0.16 * bow - 0.055 * walk * Math.cos(gait * 2) - 0.095 * bob,
      0.022 * Math.sin(t * 1.17) + 0.037 * (path?.weight ?? 0),
    )
    body.rotation.set(0.019 * sway, -hx * 0.061, 0.025 * Math.cos(t * 1.55) + 0.085 * bow - 0.025 * hy)
    body.rotation.z += mix * 0.052 + 0.027 * (path?.swing ?? 0)
    body.position.y += jump - 0.315 * r.hold - 0.078 * r.tap - 0.093 * r.combo
    body.rotation.z += 0.115 * r.tap + 0.16 * r.hold - 0.13 * r.hop
    body.rotation.x += 0.08 * r.combo * r.beat
    head.rotation.order = 'YXZ'
    head.rotation.y =
      (0.18 + 0.091 * Math.sin(t * 1.32) + hx * 0.154) * (1 - mix) + 0.062 * (path?.weight ?? 0)
    head.rotation.z = 0.02 + 0.038 * Math.sin(t * 1.56) + hy * 0.14 + 0.12 * bow
    head.rotation.x = -0.035 * sway - 0.24 * bow
    head.rotation.x += 0.387 * r.tap * r.side + 0.25 * r.combo * r.beat
    head.rotation.y += 0.227 * r.tap * r.side
    head.rotation.z -= 0.32 * r.hold
    tower.rotation.y = t * 2.7
    // Work entirely in the chassis rig's coordinates. The scene transform
    // applies the turn and translation once to the whole articulated robot.
    body.updateMatrix()
    for (const leg of legs) {
      emit(leg.ankle, 'paw')
      const hip = V(leg.hipX, 0, leg.hipZ).applyMatrix4(body.matrix)
      const wave = leg.front && leg.s === 1 ? bow : 0
      const side = leg.front ? leg.s : -leg.s
      const step = walk * Math.max(0, side * Math.sin(gait))
      const contact = path?.plant(side, leg.footX, leg.footZ)
      const lift = contact?.lift ?? 0
      const toe = V(
        (contact?.x ?? leg.footX) - 0.31 * wave + 0.22 * walk * side * Math.cos(gait),
        0.134 + 0.38 * wave + 0.18 * step + 0.238 * lift + jump * 1.52,
        contact?.z ?? leg.footZ,
      )
      const d = toe.clone().sub(hip),
        len = d.length()
      d.normalize()
      const l1 = 0.934,
        l2 = 0.965
      const along = (len * len + l1 * l1 - l2 * l2) / (2 * len)
      const bend = V(1, 0, 0).addScaledVector(d, -d.x).normalize()
      const knee = hip
        .clone()
        .addScaledVector(d, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - along * along)))
      link(leg.upper, hip, knee)
      link(leg.lower, knee, toe)
      leg.ankle.position.copy(toe)
      leg.ankle.rotation.y = contact?.twist ?? 0
      leg.ankle.rotation.z = -0.42 * wave + step * 0.2 + 0.44 * (contact?.roll ?? 0)
      leg.shadow.position.x = toe.x
      leg.shadow.position.z = toe.z
      leg.shadow.material.opacity = Math.max(0.12, 1 - wave * 0.78 - step * 0.65 - lift * 0.77 - jump * 3.2)
    }
  }
  const kit = {
    emit,
    T,
    group,
    part,
    box,
    barrel,
    cable,
    weld,
    ground,
    flare,
    drive,
    badge,
    dark,
    carbon,
    rubber,
    ti,
    pearl,
    shell,
    rim,
    glass,
    lens,
    black,
    light,
    white,
    red,
  }
  function rig(root, move, pivot) {
    const base = group(scene)
    base.add(root)
    root.position.x = -pivot
    return { base, move, pivot }
  }
  const models = [rig(dog, trot, 0)]
  const builders = [null, humanoid, rover, drone]
  const right = V(1, 0, 0).applyQuaternion(camera.quaternion)
  const neutral = { tap: 0, side: 1, hold: 0, jump: 0, combo: 0, spin: 0, beat: 0, hop: 0 }
  function pose(index, t, hx, hy, tap, path, arrived, r = neutral) {
    if (!models[index]) {
      const carrier = group(scene)
      const root = group(carrier)
      models[index] = rig(carrier, builders[index](kit, root), 0.18)
      templates.clear()
    }
    const { base, pivot, move } = models[index]
    const attention = 1 - (path?.mix ?? 0)
    const stride = index === 0 ? 0.23 * pulse(tap, 0, 1.67) * attention : 0
    base.visible = true
    base.position.set(pivot, 0, 0).addScaledVector(right, (path?.travel ?? 0) - stride)
    base.rotation.y = (path?.yaw ?? 0) + (index === 2 ? 2 * pi * r.spin : 0)
    move(t, hx * attention, hy * attention, tap, path, arrived, r)
  }
  let cloud = null
  function connectField(lab) {
    cloud = createField(T, scene, renderer, light.color, lab)
  }
  function disposeField() {
    cloud?.dispose()
    cloud = null
  }
  function render(
    time,
    hx,
    hy,
    tap,
    still,
    index = 0,
    path = null,
    departing = null,
    arrived = false,
    response = null,
    frame = null,
  ) {
    models.forEach((model) => (model.base.visible = false))
    contacts.length = 0
    if (departing) pose(departing.index, time, 0, 0, 10, departing.motion, true)
    pose(index, still ? 0 : time, hx, hy, still ? 10 : tap, path, arrived, response ?? neutral)
    if (frame)
      cloud?.draw(
        time,
        frame.dt,
        index,
        path,
        departing,
        response ?? neutral,
        frame.px,
        frame.py,
        frame.shock,
      )
    if (frame) traces(contacts, time, still)
    renderer.render(scene, camera)
  }
  resize()
  return { render, resize, color, connectField, disposeField }
}

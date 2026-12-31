// All three vehicles use the quadruped's physical materials, lighting and scales.
const pi = Math.PI
const sides = [-1, 1]
export function pulse(t, start, end, ramp = (end - start) / 2) {
  const f = Math.max(0, Math.min(1, (t - start) / ramp, (end - t) / ramp))
  return f * f * (3 - 2 * f)
}
function logo({ part, T, badge }, g, x, y, z, width) {
  return part(
    g,
    new T.PlaneGeometry(width, width / 1.9),
    new T.MeshBasicMaterial({ map: badge, alphaTest: 0.45, color: 0xedf6ff }),
    x,
    y,
    z,
  )
}
export function humanoid(kit, root) {
  const {
    group,
    box,
    barrel,
    drive,
    ground,
    flare,
    cable,
    weld,
    dark,
    carbon,
    ti,
    rubber,
    pearl,
    shell,
    rim,
    glass,
    black,
    light,
  } = kit
  root.rotation.y = -0.96
  root.position.x = 0.18
  const hips = group(root, 0, 1.27, 0)
  const waist = group(hips)
  box(waist, carbon, 0, 0.06, 0, 0.66, 0.288, 0.4, 0.112)
  box(waist, pearl, 0, 0.095, 0.1, 0.53, 0.23, 0.281, 0.08)
  box(waist, dark, 0, 0.127, 0.232, 0.251, 0.092, 0.04, 0.02)
  box(waist, light, 0, 0.136, 0.254, 0.13, 0.018, 0.009)
  for (let i = 0; i < 4; i++) {
    barrel(waist, i === 3 ? ti : dark, 0, 0.21 + i * 0.062, 0, 0.227 - i * 0.009, 0.049, 'y')
    barrel(waist, rubber, 0, 0.232 + i * 0.062, 0, 0.205 - i * 0.009, 0.042, 'y')
  }
  for (const s of sides) {
    barrel(waist, rim, s * 0.167, 0.34, 0.106, 0.041, 0.29, 'y').rotation.z = -s * 0.23
    cable(
      waist,
      black,
      [
        [s * 0.195, 0.18, 0.02],
        [s * 0.232, 0.29, -0.02],
        [s * 0.236, 0.45, -0.09],
      ],
      0.042,
    )
  }
  weld(waist)
  const torso = group(hips, 0, 0.45, 0)
  const armor = group(torso)
  box(armor, carbon, 0, 0.244, 0, 0.738, 0.513, 0.439, 0.153)
  box(armor, dark, 0, 0.232, 0.066, 0.72, 0.392, 0.443, 0.117)
  box(armor, pearl, 0, 0.102, 0.065, 0.603, 0.227, 0.419, 0.098)
  box(armor, shell, 0, 0.329, 0.08, 0.8, 0.306, 0.44, 0.117)
  box(armor, carbon, 0, 0.327, 0.281, 0.398, 0.206, 0.072, 0.033)
  logo(kit, armor, 0, 0.331, 0.318, 0.24)
  for (const s of sides) {
    box(armor, light, s * 0.275, 0.345, 0.301, 0.112, 0.024, 0.014, 0.006).rotation.z = 0.19 * s
    box(armor, ti, s * 0.266, 0.202, 0.273, 0.142, 0.028, 0.016, 0.004).rotation.z = 0.4 * s
    box(armor, pearl, s * 0.31, 0.443, 0, 0.25, 0.095, 0.34, 0.044)
    for (let j = 0; j < 4; j++)
      box(armor, rubber, s * (0.175 + j * 0.033), 0.477, 0.106, 0.019, 0.033, 0.123, 0.005)
  }
  barrel(armor, ti, 0, 0.49, 0, 0.203, 0.078, 'y')
  barrel(armor, dark, 0, 0.565, 0, 0.132, 0.168, 'y')
  barrel(armor, light, 0, 0.573, 0, 0.133, 0.02, 'y')
  for (const s of sides) {
    for (let i = 0; i < 3; i++)
      box(
        armor,
        ti,
        s * (0.211 + 0.032 * i),
        0.109 + i * 0.013,
        0.275,
        0.018,
        0.054,
        0.01,
        0.004,
      ).rotation.z = -s * 0.31
    box(armor, carbon, s * 0.287, 0.387, 0.295, 0.143, 0.025, 0.021, 0.009).rotation.z = 0.18 * s
    barrel(armor, rim, s * 0.318, 0.284, 0.294, 0.014, 0.013, 'z', 0.015, 6)
  }
  weld(armor)
  const head = group(torso, 0, 0.79, 0.026)
  box(head, pearl, 0, 0.021, 0, 0.511, 0.522, 0.469, 0.157)
  box(head, shell, 0, 0.131, 0.018, 0.52, 0.348, 0.472, 0.141)
  box(head, carbon, 0, -0.063, 0.045, 0.47, 0.325, 0.456, 0.134)
  box(head, glass, 0, 0.011, 0.12, 0.517, 0.307, 0.356, 0.113)
  box(head, black, 0, 0.011, 0.254, 0.428, 0.196, 0.116, 0.055)
  box(head, pearl, 0, -0.169, 0.119, 0.298, 0.123, 0.268, 0.059)
  for (const s of sides) {
    box(head, light, s * 0.109, 0.023, 0.313, 0.091, 0.036, 0.016, 0.008).rotation.z = 0.12 * s
    barrel(head, carbon, s * 0.247, -0.027, -0.021, 0.119, 0.067, 'x')
    barrel(head, ti, s * 0.286, -0.027, -0.021, 0.091, 0.023, 'x')
    barrel(head, light, s * 0.299, -0.027, -0.021, 0.071, 0.008, 'x')
    barrel(head, dark, s * 0.305, -0.027, -0.021, 0.055, 0.01, 'x')
    for (let j = 0; j < 3; j++) box(head, ti, s * (0.032 + 0.033 * j), -0.183, 0.252, 0.014, 0.031, 0.011)
  }
  box(head, carbon, 0, 0.267, -0.008, 0.137, 0.046, 0.296, 0.022)
  box(head, light, 0, 0.291, 0.038, 0.033, 0.009, 0.133, 0.004)
  for (const s of sides) {
    box(head, ti, s * 0.181, 0.214, 0.149, 0.058, 0.076, 0.091, 0.025).rotation.z = -s * 0.48
    for (let i = 0; i < 4; i++) box(head, carbon, s * (0.033 + i * 0.026), -0.179, 0.253, 0.011, 0.038, 0.01)
    box(head, light, s * 0.246, 0.027, 0.203, 0.021, 0.035, 0.046, 0.009)
  }
  weld(head)
  for (const s of sides) flare(head, s * 0.103, 0.026, 0.323, 0.29)
  function joint(parent, s, r) {
    const g = group(parent)
    g.rotation.y = pi / 2
    drive(g, s, r)
  }
  const limbs = sides.map((s) => {
    const shoulder = group(torso, s * 0.504, 0.357, 0)
    joint(shoulder, s, 0.16)
    box(shoulder, dark, 0, -0.204, 0, 0.207, 0.447, 0.196, 0.077)
    box(shoulder, shell, 0, -0.029, 0, 0.306, 0.313, 0.35, 0.112)
    box(shoulder, pearl, 0, -0.258, 0, 0.228, 0.221, 0.232, 0.066)
    box(shoulder, carbon, 0, -0.26, 0.112, 0.098, 0.131, 0.024, 0.011)
    box(shoulder, light, 0, -0.257, 0.126, 0.021, 0.093, 0.008)
    barrel(shoulder, ti, s * 0.136, -0.018, 0.005, 0.097, 0.061, 'x')
    barrel(shoulder, dark, s * 0.168, -0.018, 0.005, 0.081, 0.019, 'x')
    barrel(shoulder, light, s * 0.179, -0.018, 0.005, 0.062, 0.009, 'x')
    barrel(shoulder, carbon, s * 0.184, -0.018, 0.005, 0.047, 0.011, 'x')
    box(shoulder, dark, 0, -0.048, 0.171, 0.152, 0.047, 0.022, 0.011)
    for (let j = 0; j < 3; j++)
      box(shoulder, j === 0 ? light : rim, s * (0.041 - j * 0.041), -0.048, 0.184, 0.024, 0.022, 0.01)
    weld(shoulder)
    const elbow = group(shoulder, 0, -0.446, 0)
    joint(elbow, s, 0.117)
    barrel(elbow, carbon, 0, -0.225, 0, 0.098, 0.413, 'y', 0.074)
    box(elbow, shell, 0, -0.228, 0.011, 0.214, 0.27, 0.212, 0.078)
    barrel(elbow, ti, 0, -0.387, 0, 0.092, 0.049, 'y')
    barrel(elbow, light, 0, -0.411, 0, 0.085, 0.014, 'y')
    box(elbow, carbon, 0, -0.219, 0.111, 0.106, 0.165, 0.027, 0.012)
    for (let j = 0; j < 3; j++)
      box(elbow, j === 0 ? light : ti, 0, -0.178 - 0.041 * j, 0.127, 0.062, 0.016, 0.011)
    weld(elbow)
    const hand = group(elbow, 0, -0.444, 0)
    box(hand, carbon, 0, -0.065, 0, 0.178, 0.168, 0.113, 0.039)
    box(hand, pearl, 0, -0.073, 0.049, 0.149, 0.105, 0.04, 0.019)
    for (let j = 0; j < 4; j++) {
      const fx = (j - 1.5) * 0.043
      const finger = group(hand, fx, -0.145, 0)
      finger.rotation.z = fx * 2
      box(finger, ti, 0, -0.033, 0, 0.034, 0.072, 0.051, 0.011)
      box(finger, rubber, 0, -0.094, 0.008, 0.034, 0.051 - 0.005 * Math.abs(j - 1), 0.042, 0.01).rotation.x =
        -0.21
    }
    box(hand, ti, -s * 0.113, -0.107, 0, 0.05, 0.123, 0.067, 0.022).rotation.z = -s * 0.52
    weld(hand)
    const thigh = group(hips, s * 0.214, 0, 0)
    joint(thigh, s, 0.157)
    box(thigh, dark, 0, -0.267, 0, 0.244, 0.472, 0.27, 0.083)
    box(thigh, pearl, 0, -0.271, 0.022, 0.293, 0.349, 0.304, 0.085)
    box(thigh, carbon, s * 0.113, -0.274, 0.153, 0.046, 0.225, 0.039, 0.018)
    box(thigh, light, s * 0.113, -0.264, 0.175, 0.017, 0.111, 0.008)
    weld(thigh)
    const knee = group(thigh, 0, -0.561, 0)
    joint(knee, s, 0.14)
    box(knee, carbon, 0, -0.229, 0, 0.212, 0.522, 0.244, 0.081)
    box(knee, shell, 0, -0.263, 0.057, 0.245, 0.342, 0.211, 0.074)
    box(knee, ti, 0, -0.255, 0.157, 0.072, 0.204, 0.03, 0.013)
    box(knee, pearl, 0, 0, 0.106, 0.211, 0.178, 0.115, 0.045)
    barrel(knee, rim, 0, -0.454, 0, 0.085, 0.17, 'y')
    box(knee, dark, 0, 0.006, 0.163, 0.109, 0.031, 0.019, 0.008)
    box(knee, light, 0, -0.251, 0.174, 0.023, 0.13, 0.013, 0.006)
    for (let i = 0; i < 3; i++) barrel(knee, rubber, 0, -0.426 - i * 0.031, 0, 0.095, 0.017, 'y')
    weld(knee)
    const foot = group(knee, 0, -0.553, 0)
    joint(foot, s, 0.094)
    box(foot, rubber, 0, -0.117, 0.074, 0.286, 0.084, 0.479, 0.032)
    box(foot, pearl, 0, -0.063, 0.072, 0.278, 0.114, 0.464, 0.047)
    box(foot, carbon, 0, -0.008, 0.079, 0.226, 0.101, 0.218, 0.035)
    box(foot, light, 0, -0.06, 0.305, 0.151, 0.014, 0.009)
    weld(foot)
    const shadow = ground(0, 0.9, s * 0.25, 0, 0.959, 1, 0.016)
    root.add(shadow)
    return { s, shoulder, elbow, hand, thigh, knee, foot, shadow }
  })
  const floor = new kit.T.Quaternion(),
    axis = new kit.T.Vector3(0, 1, 0)
  const acos = (v) => Math.acos(Math.max(-1, Math.min(1, v)))
  return (t, x, y, a, path, arrived, r) => {
    const mix = path?.mix ?? 0
    const wave = pulse(a, 1.32, 3.98, 0.62) * (1 - mix)
    const stride = pulse(a, 0, 1.37, 0.29) * (1 - mix)
    const phase = a * 6.6
    const tilt = Math.sin(t * 1.63)
    const weight = path?.weight ?? 0,
      swing = path?.swing ?? 0
    hips.position.x = -0.058 * weight
    hips.position.y = 1.243 + 0.009 * tilt - 0.048 * stride - 0.022 * mix - 0.058 * swing * swing
    torso.rotation.x = 0.083 * mix
    torso.rotation.y = 0.065 * tilt + wave * 0.25 + 0.12 * stride * Math.sin(phase) + 0.164 * swing
    torso.rotation.z = wave * 0.049 + 0.044 * stride * Math.cos(phase) + 0.048 * weight
    head.rotation.set(
      0.16 * y - 0.069 * wave - 0.074 * mix,
      (0.26 + 0.32 * x + 0.088 * tilt - wave * 0.18) * (1 - mix) - 0.092 * swing,
      0.116 * wave,
    )
    const dance = r.beat * r.combo
    const jump = 0.11 * r.jump
    hips.position.x += 0.092 * dance
    hips.position.y += jump - 0.307 * r.hold - 0.093 * r.combo * (1 + r.beat ** 2)
    torso.rotation.x += 0.25 * r.hold + 0.115 * r.tap
    torso.rotation.z += 0.195 * dance
    torso.rotation.y += 0.236 * dance
    head.rotation.x += 0.34 * r.tap - 0.21 * r.hold
    head.rotation.z -= 0.18 * dance
    for (const { s, shoulder, elbow, hand, thigh, knee, foot, shadow } of limbs) {
      kit.emit(foot, 'boot')
      const contact = path?.plant(s, s * 0.326, 0.012)
      const lift = (contact?.lift ?? 0) + Math.max(0, s * Math.cos(phase)) * stride
      const fx = contact?.x ?? s * 0.326
      const fz = (contact?.z ?? 0.012) + s * Math.sin(phase) * stride * 0.318
      const step = (fz - 0.012) / 0.34
      const salute = s === 1 ? wave : 0
      // Solve hip roll, hip pitch and knee against the fixed ankle. Cancel
      // both joint rotations at the sole so the support foot stays flat.
      const dx = fx - hips.position.x - s * 0.214,
        drop = hips.position.y - 0.159 - 0.167 * lift - jump * 1.69
      const sagittal = Math.hypot(dx, drop),
        len = Math.hypot(sagittal, fz)
      const upper = 0.561,
        lower = 0.553
      const hip = -Math.atan2(fz, sagittal) - acos((upper ** 2 + len ** 2 - lower ** 2) / (2 * upper * len))
      thigh.rotation.set(hip, 0, Math.atan2(dx, drop), 'ZXY')
      knee.rotation.x = acos((len ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower))
      floor.setFromAxisAngle(axis, contact?.twist ?? 0)
      foot.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(floor)
      foot.rotateX(0.39 * (contact?.roll ?? 0))
      shadow.position.x = fx
      shadow.position.z = fz
      shadow.material.opacity = 0.9 - lift * 0.68 - jump * 4
      shoulder.rotation.z = s * (0.148 + 0.032 * tilt + salute * 0.79)
      shoulder.rotation.x = 0.129 + 0.49 * step - salute * 0.36
      elbow.rotation.x = -0.348 - 0.19 * lift
      elbow.rotation.z = salute * (1.97 + 0.244 * Math.sin(a * 9))
      hand.rotation.z = salute * (0.24 * Math.sin(a * 9 - 0.5) - 0.094)
      hand.rotation.y = s * (1 - salute) * 0.93
      const greet = s === -1 ? r.tap : 0
      shoulder.rotation.z +=
        s *
        (0.47 * r.hold + 0.77 * r.jump + r.combo * (0.78 + s * 0.53 * r.beat) + 0.66 * greet) *
        (1 - salute)
      shoulder.rotation.x += r.hold * 0.49 - 0.57 * greet
      elbow.rotation.x -= 1.76 * greet + 0.54 * r.hold + 0.81 * r.combo
      elbow.rotation.z += s * (greet * 0.58 + 0.83 * r.combo) * (1 - salute)
    }
  }
}

function optics(kit, g, r) {
  const { barrel, flare, ti, dark, rim, lens, light, black, white } = kit
  for (const [mat, radius, depth] of [
    [dark, 1, 0],
    [rim, 0.92, 0.17],
    [black, 0.86, 0.23],
    [light, 0.72, 0.28],
    [dark, 0.65, 0.33],
    [lens, 0.56, 0.38],
    [black, 0.35, 0.43],
    [lens, 0.26, 0.46],
  ])
    barrel(g, mat, -depth * r, 0, 0, r * radius, 0.16 * r, 'x')
  barrel(g, white, -0.55 * r, 0.245 * r, -0.14 * r, r * 0.081, r * 0.02, 'x')
  flare(g, -0.53 * r, 0, 0, r * 2.5)
}
export function rover(kit, root) {
  const {
    box,
    group,
    barrel,
    ground,
    flare,
    weld,
    drive,
    ti,
    dark,
    pearl,
    rim,
    carbon,
    shell,
    light,
    black,
    glass,
    rubber,
    white,
    red,
  } = kit
  root.position.x = 0.18
  const hull = group(root, 0, 0.867, 0),
    chassis = group(hull)
  box(chassis, rubber, 0, -0.271, 0, 2.521, 0.531, 1.197, 0.184)
  box(chassis, ti, 0, -0.103, 0, 2.94, 0.292, 1.397, 0.093)
  box(chassis, carbon, 0, 0.064, 0, 2.82, 0.343, 1.361, 0.11)
  box(chassis, pearl, 0.053, 0.249, 0, 2.683, 0.179, 1.302, 0.08)
  box(chassis, dark, 0.6, 0.345, 0, 0.992, 0.116, 0.879, 0.026)
  for (let j = 0; j < 11; j++) box(chassis, ti, 0.194 + 0.08 * j, 0.407, 0, 0.035, 0.034, 0.719, 0.007)
  box(chassis, black, -1.398, 0.058, 0, 0.166, 0.32, 1.159, 0.071)
  for (let j = 0; j < 9; j++)
    box(chassis, ti, -1.486, 0.04, (j - 4) * 0.065, 0.027, 0.213, 0.024, 0.008).rotation.x = 0.19
  box(chassis, carbon, -1.448, -0.179, 0, 0.193, 0.141, 1.533, 0.052)
  for (const s of sides) {
    box(chassis, shell, 0, 0.106, s * 0.704, 2.905, 0.158, 0.343, 0.054)
    box(chassis, dark, 0.013, 0.253, s * 0.566, 2.295, 0.179, 0.21, 0.043)
    box(chassis, light, -0.273, 0.253, s * 0.674, 1.391, 0.019, 0.012)
    box(chassis, carbon, 0.213, 0.297, s * 0.693, 0.564, 0.246, 0.064, 0.031)
    logo(kit, chassis, 0.213, 0.312, s * 0.728, 0.31).rotation.y = s > 0 ? 0 : pi
    for (let j = 0; j < 6; j++)
      box(chassis, ti, 0.645 + j * 0.079, 0.256, s * 0.673, 0.027, 0.112, 0.022).rotation.z = -0.29
    box(chassis, dark, -1.412, 0.094, s * 0.477, 0.19, 0.213, 0.337, 0.055)
    box(chassis, light, -1.519, 0.115, s * 0.477, 0.027, 0.079, 0.257, 0.012)
    box(chassis, white, -1.535, 0.112, s * 0.477, 0.013, 0.035, 0.236, 0.006)
    box(chassis, red, 1.441, 0.096, s * 0.642, 0.03, 0.085, 0.161)
    const mast = group(chassis, 1.153, 0.287, s * 0.487)
    mast.rotation.z = -0.186
    barrel(mast, carbon, 0, 0.13, 0, 0.068, 0.255, 'y')
    barrel(mast, ti, 0, 0.289, 0, 0.044, 0.104, 'y')
    barrel(mast, dark, 0, 0.731, 0, 0.014, 0.83, 'y', 0.026, 12)
    barrel(mast, light, 0, 1.157, 0, 0.022, 0.055, 'y')
  }
  for (const [y, r, h, m] of [
    [0.364, 0.409, 0.078, carbon],
    [0.414, 0.328, 0.056, ti],
    [0.467, 0.287, 0.063, rubber],
    [0.503, 0.262, 0.034, light],
    [0.559, 0.28, 0.086, carbon],
    [0.683, 0.145, 0.266, rim],
    [0.83, 0.221, 0.105, dark],
  ])
    barrel(chassis, m, -0.439, y, 0, r, h, 'y')
  for (const s of sides) {
    const z = s * 0.47
    // Shock-mounted crash bars and independent auxiliary lamps.
    box(chassis, ti, -1.491, -0.18, z, 0.204, 0.134, 0.109, 0.026)
    barrel(chassis, carbon, -1.594, -0.18, z, 0.048, 0.022, 'x')
    barrel(chassis, kit.rim, -1.613, -0.18, z, 0.028, 0.02, 'x', 0.028, 6)
    box(chassis, carbon, -0.998, 0.344, s * 0.416, 0.434, 0.089, 0.213, 0.034)
    for (let i = 0; i < 5; i++)
      box(chassis, ti, -1.148 + i * 0.07, 0.388, s * 0.416, 0.031, 0.019, 0.17, 0.006)
    for (let i = 0; i < 3; i++) {
      box(chassis, carbon, -1.017 + i * 1.017, 0.124, s * 0.862, 0.438, 0.094, 0.047, 0.019)
      box(chassis, i === 2 ? red : light, -1.017 + i * 1.017, 0.124, s * 0.887, 0.238, 0.025, 0.011)
    }
  }
  weld(chassis)
  for (const s of sides) flare(hull, -1.552, 0.115, s * 0.477, 0.583)
  const turret = group(hull, -0.439, 0.881, 0),
    scanner = group(turret, 0, 0.153, 0)
  box(scanner, carbon, 0, 0, 0, 0.538, 0.421, 1.104, 0.109)
  box(scanner, shell, 0, 0.116, 0, 0.605, 0.237, 1.161, 0.073)
  box(scanner, glass, -0.266, -0.015, 0, 0.139, 0.326, 1.048, 0.066)
  barrel(scanner, dark, 0, 0.269, 0, 0.188, 0.087, 'y')
  barrel(scanner, glass, 0, 0.351, 0, 0.166, 0.104, 'y')
  barrel(scanner, light, 0, 0.377, 0, 0.168, 0.015, 'y')
  barrel(scanner, ti, 0, 0.422, 0, 0.183, 0.053, 'y')
  for (const s of sides) {
    drive(group(scanner, 0, 0, s * 0.528), s, 0.136)
    barrel(scanner, dark, -0.354, 0, s * 0.327, 0.134, 0.084, 'x')
    box(scanner, light, -0.34, 0.023, s * 0.074, 0.017, 0.048, 0.113, 0.007)
  }
  weld(scanner)
  for (const s of sides) optics(kit, group(scanner, -0.402, 0, s * 0.327), 0.121)
  const wheels = []
  for (const s of sides) {
    const tire = group(root)
    barrel(tire, rubber, 0, 0, 0, 0.401, 0.362)
    barrel(tire, dark, 0, 0, s * 0.181, 0.342, 0.037)
    barrel(tire, rubber, 0, 0, s * 0.204, 0.284, 0.019)
    barrel(tire, ti, 0, 0, s * 0.223, 0.242, 0.046)
    drive(group(tire, 0, 0, s * 0.156), s, 0.213)
    for (let j = 0; j < 26; j++) {
      const tread = group(tire)
      tread.rotation.z = (j * pi) / 13
      for (const k of sides)
        box(tread, rubber, 0, 0.408, k * 0.101, 0.078, 0.063, 0.226).rotation.y = k * 0.373
      if (j % 2 === 0) box(tread, carbon, 0, 0.328, s * 0.203, 0.057, 0.097, 0.038).rotation.z = 0.266
    }
    weld(tire)
    for (const x of [-1.012, 0, 1.012]) {
      root.add(ground(0, 0.96, x, s * 0.789, 1.331, 1.13, 0.016))
      const wheel = x === 0 ? tire : tire.clone()
      wheel.position.set(x, 0.437, s * 0.772)
      root.add(wheel)
      wheels.push(wheel)
    }
  }
  return (t, x, y, a, path, arrived, r) => {
    const mix = path?.mix ?? 0
    const brake = arrived ? 0 : pulse(a, 0.89, 1.64) * (1 - mix)
    const scan = pulse(a, 1.18, 3.85, 0.53) * (1 - mix)
    const turn = Math.abs(path?.pitch ?? 0)
    hull.rotation.z = 0.066 * brake + 0.053 * (path?.pitch ?? 0)
    hull.position.y = 0.867 - 0.036 * brake + 0.011 * turn * Math.sin(t * 21)
    const advance = arrived ? 0 : 0.38 * pulse(a, 0, 2.48) * (1 - mix)
    root.position.x = 0.18 - advance
    // Differential steering gives the inner and outer wheels different arcs.
    for (const tire of wheels) kit.emit(tire, 'wheel')
    for (const tire of wheels)
      tire.rotation.z =
        (advance + (path?.roll ?? 0) - tire.position.z * (path?.yaw ?? 0)) / tire.position.y -
        Math.sign(tire.position.z) * 4 * pi * r.spin
    turret.rotation.y =
      (0.315 + 0.37 * x + 0.126 * Math.sin(t * 1.49)) * (1 - mix) + scan * Math.sin((a - 1.26) * 3.13) * 0.942
    scanner.rotation.z = y * 0.236 + 0.05 * Math.sin(t * 2.16) + 0.134 * brake
    turret.rotation.y += 0.87 * r.tap * r.side + 1.38 * r.hold * Math.sin(t * 4) - 0.61 * r.combo
    scanner.rotation.z += 0.24 * r.tap - 0.38 * r.hold + 0.31 * r.jump
    hull.position.y -= 0.067 * r.hold - 0.043 * r.jump
    hull.rotation.z += 0.052 * r.jump
  }
}

export function drone(kit, root) {
  const {
    T,
    group,
    part,
    box,
    barrel,
    ground,
    weld,
    flare,
    ti,
    carbon,
    pearl,
    shell,
    dark,
    rim,
    rubber,
    glass,
    light,
    black,
    red,
  } = kit
  root.position.x = 0.176
  const air = group(root),
    chassis = group(air),
    rotors = []
  box(chassis, dark, 0, 0, 0, 1.474, 0.472, 0.769, 0.173)
  box(chassis, pearl, -0.017, 0.138, 0, 1.524, 0.299, 0.824, 0.141)
  box(chassis, shell, -0.203, 0.237, 0, 1.119, 0.161, 0.746, 0.072)
  box(chassis, glass, -0.712, 0.045, 0, 0.17, 0.281, 0.654, 0.084)
  box(chassis, carbon, 0.405, 0.281, 0, 0.386, 0.069, 0.566, 0.028)
  for (let i = 0; i < 5; i++) box(chassis, ti, 0.267 + i * 0.069, 0.316, 0, 0.03, 0.022, 0.439, 0.006)
  const blur = new T.MeshBasicMaterial({
    color: 0xa4ceec,
    opacity: 0.115,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const edge = blur.clone()
  edge.opacity = 0.26
  for (const s of sides) {
    logo(kit, chassis, -0.165, -0.066, s * 0.393, 0.264).rotation.y = s < 0 ? pi : 0
    barrel(chassis, ti, -0.79, 0.053, s * 0.195, 0.096, 0.061, 'x')
    barrel(chassis, black, -0.826, 0.053, s * 0.195, 0.08, 0.037, 'x')
    barrel(chassis, light, -0.849, 0.053, s * 0.195, 0.051, 0.026, 'x')
    box(chassis, light, -0.189, 0.051, s * 0.406, 0.598, 0.021, 0.016)
    box(chassis, carbon, -0.306, -0.353, s * 0.212, 0.127, 0.392, 0.091, 0.042).rotation.z = -0.173
    for (const k of sides) {
      const arm = group(chassis, k * 0.358, 0.025, s * 0.189)
      arm.rotation.y = -Math.atan2(s * 0.646, k * 0.579)
      box(arm, dark, 0.424, 0, 0, 0.971, 0.171, 0.193, 0.077)
      box(arm, ti, 0.511, 0.073, 0, 0.53, 0.046, 0.109, 0.019)
      box(arm, pearl, 0.18, 0.036, 0, 0.451, 0.217, 0.264, 0.079)
      barrel(arm, carbon, 0.866, -0.153, 0, 0.083, 0.33, 'y', 0.047).rotation.z = 0.19
      barrel(arm, rubber, 0.895, -0.33, 0, 0.059, 0.065, 'y')
      for (const [h, r, l, mat] of [
        [-0.042, 0.171, 0.188, carbon],
        [0.074, 0.193, 0.113, pearl],
        [0.15, 0.151, 0.056, ti],
        [0.201, 0.143, 0.058, dark],
        [0.239, 0.144, 0.027, k === 1 ? red : light],
        [0.273, 0.132, 0.038, carbon],
        [0.317, 0.071, 0.064, rim],
      ])
        barrel(arm, mat, 0.867, h, 0, r, l, 'y')
      const rotor = group(air, k * 0.937, 0.347, s * 0.835)
      for (const j of sides) {
        box(rotor, carbon, 0.306 * j, 0, -j * 0.021, 0.574, 0.028, 0.098, 0.013).rotation.x = 0.16
        box(rotor, light, 0.544 * j, 0, -j * 0.021, 0.019, 0.033, 0.099).rotation.x = 0.16
      }
      barrel(rotor, ti, 0, 0.022, 0, 0.074, 0.061, 'y', 0.106)
      weld(rotor)
      part(rotor, new T.CircleGeometry(0.598, 68), blur).rotation.x = -pi / 2
      part(rotor, new T.RingGeometry(0.573, 0.598, 68), edge).rotation.x = -pi / 2
      rotors.push({ rotor, dir: k * s })
    }
  }
  box(chassis, carbon, -0.184, 0.311, 0, 0.686, 0.042, 0.424, 0.021)
  box(chassis, ti, -0.184, 0.334, 0, 0.587, 0.019, 0.339, 0.009)
  box(chassis, dark, -0.184, 0.347, 0, 0.518, 0.021, 0.273, 0.009)
  logo(kit, chassis, -0.174, 0.361, 0, 0.283).rotation.x = -pi / 2
  for (const s of sides) {
    for (let j = 0; j < 5; j++)
      box(chassis, ti, 0.116 + 0.056 * j, -0.054, s * 0.39, 0.031, 0.113, 0.024, 0.006).rotation.z = -0.26
    box(chassis, carbon, -0.186, 0.283, s * 0.27, 0.774, 0.077, 0.048, 0.021)
    kit.cable(
      chassis,
      carbon,
      [
        [-0.553, -0.13, s * 0.293],
        [-0.392, -0.484, s * 0.52],
        [0.296, -0.489, s * 0.514],
        [0.511, -0.119, s * 0.281],
      ],
      0.034,
    )
    barrel(chassis, rubber, -0.045, -0.538, s * 0.539, 0.044, 0.826, 'x')
    for (const sign of sides) {
      const x = sign * 0.937
      for (let i = 0; i < 10; i++) {
        const angle = (i * pi) / 5
        box(
          chassis,
          ti,
          x + 0.14 * Math.cos(angle),
          0.19,
          s * 0.835 + 0.14 * Math.sin(angle),
          0.021,
          0.067,
          0.028,
        ).rotation.y = -angle
      }
      barrel(chassis, light, x, -0.277, s * 0.835, 0.062, 0.024, 'y')
    }
  }
  weld(chassis)
  for (const s of sides) flare(air, -0.86, 0.053, s * 0.195, 0.436)
  const pivot = group(air, -0.441, -0.463, 0)
  box(pivot, carbon, 0, 0, 0, 0.378, 0.346, 0.403, 0.102)
  barrel(pivot, ti, 0, 0, 0, 0.108, 0.548)
  barrel(pivot, glass, 0, 0, 0, 0.07, 0.563)
  weld(pivot)
  optics(kit, group(pivot, -0.206, 0, 0), 0.165)
  const shade = ground(0, 0.54, 0, 0, 3.46, 2.53, 0.011)
  root.add(shade)
  return (t, x, y, a, path, arrived, r) => {
    const flight = path?.lift ?? 0,
      lean = path?.bank ?? 0
    const rise = pulse(a, 0, 2.16, 0.72) * (1 - (path?.mix ?? 0))
    const bank = pulse(a, 0.75, 3.74, 0.54) * Math.sin((a - 0.78) * 2.6) * (1 - (path?.mix ?? 0))
    const hover = Math.sin(t * 2.49)
    air.position.y = 1.243 + 0.095 * hover + rise * 0.307 + 0.69 * flight
    air.position.z = 0.321 * bank - 0.25 * flight
    air.rotation.set(
      0.047 * hover + 0.197 * bank - 0.167 * lean,
      0.103 * Math.sin(t * 1.53) + 0.09 * x + 0.17 * bank - 0.235 * flight,
      0.06 * y + 0.031 * hover + 0.254 * lean - 0.076 * rise,
    )
    pivot.rotation.y = 0.477 + 0.5 * x - 0.492 * bank
    pivot.rotation.z = 0.09 + 0.26 * y + 0.11 * rise - 0.224 * lean
    air.position.y += 0.18 * r.tap - 0.53 * r.hold + 0.43 * r.jump + 0.075 * r.combo
    air.rotation.x += r.side * 0.235 * r.tap + pi * 2 * r.spin
    air.rotation.y += 0.35 * r.tap * r.side - 0.23 * r.jump
    pivot.rotation.y -= 0.57 * r.tap * r.side
    pivot.rotation.z -= 0.19 * r.hold
    shade.material.opacity = 0.52 - 0.171 * rise - 0.26 * flight
    for (const { rotor, dir } of rotors) kit.emit(rotor, 'fan', dir)
    for (const { rotor, dir } of rotors)
      rotor.rotation.y = dir * (t * 24 + rise * 2.5 + r.hold * 9) + dir * 0.42
  }
}

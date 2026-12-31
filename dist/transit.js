// Paths run along the camera's horizontal axis. Angles are measured around Y.
// Sampling the same path from either end lets the feet meet their marks at rest.
const bearing = Math.atan2(4.835, 7.2)
const rx = Math.cos(bearing),
  rz = Math.sin(bearing)
const clamp = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const lerp = (a, b, t) => a + (b - a) * t
// Integral of a smooth speed ramp. Constant speed beyond the first stride.
function run(x, ramp) {
  if (x <= 0) return 0
  if (x >= ramp) return x - 0.5 * ramp
  const t = x / ramp
  return ramp * t * t * t * (1 - 0.5 * t)
}

export function route(index, direction, entering) {
  const dog = index === 0,
    person = index === 1,
    flying = index === 3
  const side = entering ? direction : -direction
  const rest = person ? -0.96 : 0
  const heading = (direction === 1 ? -bearing : Math.PI - bearing) - (person ? Math.PI / 2 : 0)
  const yaw = flying ? 0 : heading - rest
  const distance = [4.42, 3.27, 4.35, 4.48][index]
  const stride = dog ? 0.675 : 0.656
  const turn = dog ? Math.abs(yaw) * 2.64 : person ? Math.abs(yaw) * 0.94 : 0
  const steps = turn + distance / stride + 0.55
  const steering = 0.18 + Math.abs(yaw) * 0.2
  const duration = flying ? 1.22 : index === 2 ? steering + 1.09 : steps * (dog ? 0.207 : 0.288)
  function marker(step) {
    const q = Math.max(0, step)
    const angle = rest + yaw * smooth(q / (turn + 0.62))
    const along = side * stride * run(q - turn, 1.1)
    return { angle, along }
  }
  function sample(elapsed) {
    const u = clamp(elapsed / duration)
    const f = entering ? 1 - u : u
    const mix = smooth((f * duration) / 0.22)
    if (flying) {
      const lift = smooth(f / 0.91)
      const travel = (side * distance * run(f, 0.52)) / 0.74
      const bank = -side * Math.sin(Math.PI * clamp(f / 0.77))
      return { travel, lift, bank, mix, yaw: 0, entering }
    }
    if (index === 2) {
      const t = f * duration
      const distanceDriven = (distance * run(t - steering, 0.44)) / 0.87
      const rotation = yaw * smooth(t / (steering + 0.12))
      return {
        travel: side * distanceDriven,
        yaw: rotation,
        entering,
        mix,
        roll: (entering ? -1 : 1) * distanceDriven,
        pitch: Math.sin(Math.PI * clamp((t - steering) / 0.48)) * (entering ? 1 : -1),
      }
    }
    const step = steps * f
    const pose = marker(step)
    const phase = step * Math.PI
    const sign = entering ? -1 : 1
    // At half-step boundaries the supporting foot changes. Its position is
    // constant in world space throughout stance, including while turning.
    function plant(pair, x, z) {
      const previous = 2 * Math.floor((step + (pair > 0 ? 1 : 0)) / 2) - (pair > 0 ? 1 : 0)
      const swing = previous < 0 ? clamp(step * 2) : clamp(step - previous - 0.5)
      const lift = Math.sin(Math.PI * swing) ** 2
      const blend = smooth(swing)
      function contact(at) {
        const p = marker(at)
        const c = Math.cos(p.angle),
          s = Math.sin(p.angle)
        const dx = p.along - pose.along
        return { x: c * x + s * z + rx * dx, z: -s * x + c * z + rz * dx, angle: p.angle }
      }
      const a = contact(previous),
        b = contact(previous + 2)
      const dx = lerp(a.x, b.x, blend),
        dz = lerp(a.z, b.z, blend)
      const c = Math.cos(pose.angle),
        s = Math.sin(pose.angle)
      return {
        x: c * dx - s * dz,
        z: s * dx + c * dz,
        lift,
        twist: lerp(a.angle, b.angle, blend) - pose.angle,
        roll: sign * lift * Math.cos(swing * Math.PI),
      }
    }
    return {
      travel: pose.along,
      yaw: pose.angle - rest,
      mix,
      phase,
      plant,
      entering,
      weight: Math.cos(phase) * mix,
      swing: sign * Math.sin(phase) * mix,
    }
  }
  const speed = flying
    ? distance / (0.74 * duration)
    : index === 2
      ? distance / 0.87
      : (stride * steps) / duration
  const radius = [1.97, 0.78, 1.74, 2.03][index]
  return { index, duration, distance, speed, radius, sample }
}

// Start the next path while the tail of the first is still visible. The
// faster actor sets the minimum separation, including wheels and propellers.
export function overlap(outgoing, incoming) {
  if (outgoing.index === incoming.index) return 0
  const remaining = outgoing.distance + incoming.distance - outgoing.radius - incoming.radius - 0.38
  return Math.min(
    remaining / Math.max(outgoing.speed, incoming.speed),
    outgoing.duration - 0.28,
    incoming.duration - 0.09,
  )
}

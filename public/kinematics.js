export function solveArm(x, y, elbowDown = false) {
  const a = 120,
    b = 90,
    length = Math.hypot(x, y)
  const cosine = (length * length - a * a - b * b) / (2 * a * b)
  const q2 = Math.acos(Math.max(-1, Math.min(1, cosine))) * (elbowDown ? 1 : -1)
  const q1 = Math.atan2(y, x) - Math.atan2(b * Math.sin(q2), a + b * Math.cos(q2))
  return { x, y, length, reachable: length >= a - b && length <= a + b, q1, q2 }
}

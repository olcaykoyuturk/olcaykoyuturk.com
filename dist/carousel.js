// One clock, sampled only while the hero is visible. Requests made mid-flight
// replace a single destination. They never start a second animation.
export function carousel() {
  const dwell = 8,
    leave = 0.56,
    enter = 0.81,
    sequence = 4
  const state = {
    index: 0,
    phase: 'show',
    action: 0,
    age: 0,
    paused: false,
    direction: 1,
    destination: 0,
    travel: 0,
    opacity: 1,
    exit: 0,
    progress: 0,
  }
  let phaseTime = 0,
    protectedAction = false,
    pendingTap = false,
    hold = 0,
    nextDirection = 1
  const smooth = (f) => f * f * (3 - 2 * f)
  function settle() {
    phaseTime = 0
    Object.assign(state, { phase: 'show', travel: 0, opacity: 1, exit: 0 })
  }
  function reset() {
    settle()
    protectedAction = pendingTap = false
    hold = 0
    Object.assign(state, { index: state.destination, action: 0, age: 0, progress: 0 })
  }
  function select(n, direction) {
    state.destination = ((n % 4) + 4) % 4
    nextDirection = direction || ((state.destination - state.index + 4) % 4 === 3 ? -1 : 1)
    pendingTap = false
    state.age = state.progress = 0
  }
  function step(direction) {
    select(state.destination + direction, direction)
  }
  function react() {
    if (state.phase === 'leave') {
      pendingTap = true
      return
    }
    state.age = state.progress = 0
    if (state.action >= sequence) state.action = 0
    protectedAction = true
  }
  function delay(seconds) {
    hold = Math.max(hold, seconds)
  }
  function tick(dt, held = false) {
    const s = state
    phaseTime += dt
    s.action += dt
    hold = Math.max(0, hold - dt)
    if (s.phase === 'leave') {
      const f = Math.min(1, phaseTime / leave)
      s.exit = smooth(f)
      s.travel = -s.direction * 0.96 * f * f
      s.opacity = 1 - smooth(f)
      if (f >= 1) {
        const signal = pendingTap
        reset()
        s.phase = 'enter'
        s.opacity = 0
        s.travel = s.direction * 1.18
        protectedAction = signal
      }
    } else if (s.phase === 'enter') {
      const f = Math.min(1, phaseTime / enter)
      s.travel = s.direction * 1.18 * (1 - f) ** 2
      s.opacity = smooth(Math.min(1, f * 1.72))
      if (f >= 1) settle()
    } else {
      if (s.action >= sequence) protectedAction = false
      if (!held && !s.paused && !hold && s.index === s.destination) {
        s.age += dt
        s.progress = Math.min(1, s.age / dwell)
        if (s.age >= dwell) step(1)
      }
      if (!held && !protectedAction && s.index !== s.destination) {
        s.direction = nextDirection
        phaseTime = 0
        s.phase = 'leave'
      }
    }
    return s
  }
  return { state, reset, select, step, react, delay, tick }
}

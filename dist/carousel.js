import { route, overlap } from './transit.js'

// One clock drives both actors. A request can change the next arrival until
// it appears on stage. After that, only the most recent request is queued.
export function carousel() {
  const dwell = 8,
    sequence = 4
  const state = {
    index: 0,
    phase: 'show',
    action: 0,
    age: 0,
    paused: false,
    direction: 1,
    destination: 0,
    motion: null,
    departing: null,
    arrived: false,
    progress: 0,
  }
  let phaseTime = 0,
    protectedAction = false,
    pendingTap = false,
    hold = 0,
    nextDirection = 1
  let outgoing, incoming, arrivalAt
  function settle() {
    phaseTime = 0
    outgoing = incoming = null
    Object.assign(state, { phase: 'show', motion: null, departing: null })
  }
  function reset() {
    settle()
    protectedAction = pendingTap = false
    hold = 0
    Object.assign(state, { index: state.destination, action: 0, age: 0, progress: 0, arrived: false })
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
    if (state.action >= sequence) {
      state.action = 0
      state.arrived = false
    }
    protectedAction = true
  }
  function delay(seconds) {
    hold = Math.max(hold, seconds)
  }
  function tick(dt, held = false) {
    const s = state
    phaseTime += dt
    if (s.phase !== 'enter') s.action += dt
    hold = Math.max(0, hold - dt)
    if (s.phase === 'show') {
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
        outgoing = route(s.index, s.direction, false)
      }
    }
    if (s.phase === 'leave') {
      s.motion = outgoing.sample(phaseTime)
      if (incoming?.index !== s.destination) incoming = route(s.destination, s.direction, true)
      if (phaseTime >= outgoing.duration - overlap(outgoing, incoming)) {
        arrivalAt = phaseTime
        s.phase = 'enter'
        s.index = s.destination
        s.action = [1.65, 1.36, 1.18, 0][s.index]
        s.arrived = true
        protectedAction = pendingTap
        pendingTap = false
      }
    }
    if (s.phase === 'enter') {
      const time = phaseTime - arrivalAt
      s.departing =
        phaseTime < outgoing.duration ? { index: outgoing.index, motion: outgoing.sample(phaseTime) } : null
      s.motion = incoming.sample(time)
      if (time >= incoming.duration) settle()
    }
    return s
  }
  return { state, reset, select, step, react, delay, tick }
}

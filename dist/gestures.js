const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const peak = (x) => Math.sin(Math.PI * clamp(x)) ** 2
// Signals use the same visible-time clock as the stage. A held pointer never
// produces an extra click on release. Swipes are left to the carousel.
export function gestures(button, change, burst) {
  let press = null,
    suppress = false,
    taps = 0,
    lastTap = -9,
    side = -1,
    clock = 0
  let single = -9,
    special = -9,
    released = -9,
    amount = 0,
    stored = 0,
    queued = null,
    ledTimer
  function clearLights() {
    taps = 0
    delete button.dataset.taps
  }
  function trigger(kind) {
    if (clock - special < 2.34) return
    burst()
    if (kind === 'combo') {
      special = clock
      clearLights()
    } else if (kind === 'release') {
      released = clock
      stored = Math.max(0.46, amount)
    } else {
      single = clock
      side *= -1
    }
  }
  function tap() {
    if (clock - lastTap > 1.35) clearLights()
    lastTap = clock
    button.dataset.taps = ++taps
    button.querySelectorAll('i').forEach((el, i) => el.classList.toggle('lit', i < taps))
    if (document.documentElement.dataset.motion === 'off') {
      clearTimeout(ledTimer)
      ledTimer = setTimeout(clearLights, 1300)
      return
    }
    if (taps >= 3) {
      clearLights()
      queued = 'combo'
    } else if (queued !== 'combo') queued = 'tap'
  }
  function begin(id, x = 0, y = 0) {
    suppress = false
    press = { id, x, y, since: performance.now(), held: false }
  }
  function finish(id, x = 0, y = 0) {
    if (press?.id !== id) return
    const dx = x - press.x,
      dy = y - press.y
    const swipe = Math.abs(dx) > 39 && Math.abs(dx) > 1.25 * Math.abs(dy)
    const held = press.held || performance.now() - press.since > 410
    press = null
    suppress = held || swipe || Math.hypot(dx, dy) > 16
    if (swipe) change(dx < 0 ? 1 : -1)
    else if (held) {
      queued = 'release'
      clearLights()
    }
  }
  button.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    begin(e.pointerId, e.clientX, e.clientY)
    button.setPointerCapture(e.pointerId)
  }
  button.onpointerup = (e) => finish(e.pointerId, e.clientX, e.clientY)
  function cancel() {
    if (press) suppress = true
    press = null
  }
  button.onlostpointercapture = button.onpointercancel = (e) => {
    if (press?.id === e.pointerId) cancel()
  }
  button.oncontextmenu = (e) => e.preventDefault()
  button.onkeydown = (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return
    e.preventDefault()
    if (!e.repeat) begin('key')
  }
  button.onkeyup = (e) => {
    if (!['Space', 'Enter'].includes(e.code) || press?.id !== 'key') return
    e.preventDefault()
    finish('key')
    if (!suppress) tap()
  }
  button.onclick = (e) => {
    if (!e.detail || !suppress) tap()
  }
  button.onblur = cancel
  window.addEventListener('blur', cancel)
  function sample(dt, ready) {
    clock += dt
    if (taps && clock - lastTap > 1.35) clearLights()
    if (press && !press.held && performance.now() - press.since >= 370) {
      press.held = true
      clearLights()
    }
    if (ready && queued) {
      trigger(queued)
      queued = null
    }
    const held = ready && press?.held && clock - special >= 2.34
    amount += (Number(!!held) - amount) * (1 - Math.exp(-dt * (held ? 5 : 11)))
    const age = clock - special
    const type =
      age < 2.34
        ? 'combo'
        : held
          ? 'hold'
          : clock - released < 1
            ? 'release'
            : clock - single < 1
              ? 'tap'
              : 'idle'
    if (button.dataset.reaction !== type) button.dataset.reaction = type
    return {
      busy: !!press || type !== 'idle',
      tap: peak((clock - single) / 0.92),
      side,
      hold: amount,
      jump: stored * peak((clock - released) / 0.84),
      combo: smooth(age / 0.31) * smooth((2.34 - age) / 0.42),
      spin: smooth(age / 2.34),
      beat: Math.sin(age * 8.5),
      hop: peak(age / 0.91) + peak((age - 1) / 0.91),
    }
  }
  return { sample, clearLights }
}

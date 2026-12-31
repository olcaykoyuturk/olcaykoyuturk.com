// All six loops share a clock, so reversing a scene change preserves their tails.
export function soundscape(button, status, tr) {
  const names = ['eclipse', 'spiral', 'weave', 'aurora', 'tide', 'lotus']
  const levels = [0.67, 0.32, 0.39, 0.24, 0.57, 0.25]
  const streams = []
  const cues = new Set()
  let context, master, effects, ready, timer, alertTimer
  let enabled = true,
    weights = [1, 0, 0, 0, 0, 0, 0]
  function label() {
    const text = enabled ? tr('Sesi kapat', 'Mute sound') : tr('Sesi aç', 'Enable sound')
    button.setAttribute('aria-label', text)
    button.setAttribute('aria-pressed', String(enabled))
    button.title = text
  }
  function fail() {
    enabled = false
    label()
    if (master) volume()
    status.textContent = tr('Ses yüklenemedi', 'Audio unavailable')
    clearTimeout(alertTimer)
    alertTimer = setTimeout(() => {
      status.textContent = ''
    }, 3200)
  }
  async function load(name) {
    const res = await fetch('/sound/' + name + '.mp3')
    if (!res.ok) throw Error(name)
    return context.decodeAudioData(await res.arrayBuffer())
  }
  function gain(output) {
    const g = context.createGain()
    g.gain.value = 0
    g.connect(output)
    return g
  }
  function mix(values) {
    weights = values
    if (!enabled || !streams.length) return
    // Equal-power fades follow exactly the same interpolation as the particles.
    // Nova combines the warmth of Eclipse with the higher register of Weave.
    for (const { node, i } of streams) {
      const amount = values[i] + values[6] * (i === 0 ? 0.56 : i === 2 ? 0.44 : 0)
      const target = Math.sqrt(Math.max(0, amount)) * levels[i]
      if (node.target === target) continue
      node.target = target
      node.gain.setTargetAtTime(target, context.currentTime, 0.072)
    }
  }
  function loop(buffer, i) {
    // Blend decoded PCM at the wrap point even on decoders that leave MP3 padding.
    const skip = Math.floor(buffer.sampleRate * 0.08)
    const overlap = Math.floor(buffer.sampleRate * 0.4)
    const end = buffer.length - skip
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch)
      for (let j = 0; j < overlap; j++) {
        const a = (j / overlap) * Math.PI * 0.5
        const k = end - overlap + j
        data[k] = data[k] * Math.cos(a) + data[skip + j] * Math.sin(a)
      }
    }
    const src = context.createBufferSource()
    const node = gain(master)
    src.buffer = buffer
    src.loop = true
    src.loopStart = (skip + overlap) / buffer.sampleRate
    src.loopEnd = end / buffer.sampleRate
    src.connect(node)
    src.start(0, src.loopStart)
    streams.push({ node, i })
  }
  async function prepare() {
    button.setAttribute('aria-busy', 'true')
    try {
      const buffers = await Promise.all([...names, 'pulse'].map(load))
      effects = buffers.pop()
      buffers.forEach(loop)
      mix(weights)
    } finally {
      button.removeAttribute('aria-busy')
    }
  }
  // Some browsers keep a new context suspended until the first user gesture.
  // Keep the sound preference independent of that temporary playback state.
  function resume() {
    if (!enabled || document.hidden || !context || context.state === 'running') return
    context.resume().catch((error) => {
      if (enabled && !document.hidden && error.name !== 'NotAllowedError') fail()
    })
  }
  function volume() {
    clearTimeout(timer)
    const active = enabled && !document.hidden
    if (!context) return
    master.gain.setTargetAtTime(active ? 0.64 : 0, context.currentTime, active ? 0.16 : 0.025)
    if (active) {
      resume()
      mix(weights)
    } else {
      for (const cue of cues) cue.stop(context.currentTime + 0.16)
      timer = setTimeout(() => {
        if (!enabled || document.hidden) context.suspend().catch(() => {})
      }, 240)
    }
  }
  function start() {
    status.textContent = ''
    try {
      if (!context) {
        context = new AudioContext()
        master = gain(context.destination)
      }
      label()
      volume()
      if (!ready)
        ready = prepare().catch(() => {
          ready = null
          if (enabled) fail()
        })
    } catch {
      fail()
    }
  }
  button.onclick = () => {
    enabled = !enabled
    if (enabled) start()
    else {
      label()
      volume()
    }
  }
  function onGesture(event) {
    if (!button.contains(event.target)) resume()
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'click'])
    document.addEventListener(type, onGesture, true)
  document.addEventListener('visibilitychange', volume)
  window.addEventListener('pagehide', () => {
    if (context) context.suspend().catch(() => {})
  })
  window.addEventListener('pageshow', volume)
  start()
  // Offset and length in seconds in the short effects reel.
  function cue(which, rate = 1) {
    if (!enabled || !effects || document.hidden) return
    const [offset, length, level] = {
      hit: [0.024, 0.46, 0.64],
      perfect: [0.57, 0.72, 0.54],
      chain: [1.36, 0.62, 0.48],
      reward: [1.96, 2.03, 0.42],
    }[which]
    const source = context.createBufferSource()
    source.buffer = effects
    source.playbackRate.value = rate
    const node = gain(master)
    node.gain.value = level
    source.connect(node)
    source.start(0, offset, length)
    cues.add(source)
    source.onended = () => {
      cues.delete(source)
      node.disconnect()
    }
  }
  return { mix, cue }
}

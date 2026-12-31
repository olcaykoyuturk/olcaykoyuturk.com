// All six loops share a clock, so reversing a scene change preserves their tails.
export function soundscape(button, status, tr, wake) {
  const group = button.parentElement
  const panel = group.querySelector('#volume-panel')
  const mute = group.querySelector('#volume-mute')
  mute.append(button.querySelector('svg').cloneNode(true))
  function channel(id, key) {
    const slider = group.querySelector(id)
    const readout = group.querySelector(id + '-value')
    const fallback = Number(slider.defaultValue)
    let level = fallback
    try {
      // Use the old shared setting only until this channel has its own value.
      const stored = localStorage.getItem(key) ?? localStorage.getItem('ok.volume')
      if (stored !== null && /^\d{1,3}$/.test(stored) && Number(stored) <= 100) level = Number(stored)
    } catch {}
    return { slider, readout, key, level, previous: level || fallback }
  }
  const ambience = channel('#volume', 'ok.volume.ambience')
  const gameFX = channel('#effects-volume', 'ok.volume.effects')
  const channels = [ambience, gameFX]
  const audible = () => channels.some((ch) => ch.level > 0)
  let touch = matchMedia('(pointer: coarse)').matches
  const names = ['eclipse', 'spiral', 'weave', 'aurora', 'tide', 'lotus']
  const levels = [0.76, 0.32, 0.39, 0.24, 0.57, 0.25]
  const streams = []
  const cues = new Set()
  let context, effects, ready, timer, alertTimer
  let analyser,
    bins,
    envelope = 1
  let enabled = audible(),
    weights = [1, 0, 0, 0, 0, 0, 0, 0]
  function buttonLabel() {
    const text = enabled ? tr('Sesi kapat', 'Mute sound') : tr('Sesi aç', 'Enable sound')
    const touchLabel = panel.inert
      ? panel.getAttribute('aria-label')
      : tr('Ses ayarını kapat', 'Close volume control')
    button.setAttribute('aria-label', touch ? touchLabel : text)
    button.setAttribute('aria-pressed', String(enabled))
    mute.setAttribute('aria-label', text)
  }
  function label() {
    buttonLabel()
    for (const { level, slider, readout } of channels) {
      const percent = tr('%' + level, level + '%')
      slider.valueAsNumber = level
      slider.setAttribute('aria-valuetext', percent)
      slider.style.setProperty('--level', level + '%')
      readout.textContent = percent
    }
    group.classList.toggle('touch', touch)
    group.classList.toggle('muted', !enabled)
  }
  function fail() {
    enabled = false
    label()
    if (context) volume()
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
    for (const { node, i, level, nova, spectral } of streams) {
      const target = Math.sqrt(
        Math.max(0, values[i] * level ** 2 + values[7] * nova ** 2 + values[6] * spectral ** 2),
      )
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
    function layer(rate, level, nova = 0, spectral = 0) {
      const src = context.createBufferSource()
      const node = gain(ambience.bus)
      src.buffer = buffer
      src.playbackRate.value = rate
      src.loop = true
      src.loopStart = (skip + overlap) / buffer.sampleRate
      src.loopEnd = end / buffer.sampleRate
      src.connect(node)
      src.start(0, src.loopStart)
      streams.push({ node, i, level, nova, spectral })
    }
    // Keep Nova's original mix independent of Eclipse's added upper register.
    const nova = i === 0 ? 0.67 * Math.sqrt(0.56) : i === 2 ? 0.39 * Math.sqrt(0.44) : 0
    layer(1, levels[i], nova, [0.37, 0.18, 0, 0, 0, 0.21][i])
    // Eclipse peaks at 65 Hz. A quieter 260 Hz layer carries it on phone speakers.
    if (i === 0) layer(4, 0.25)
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
  function volume(adjusting = false) {
    clearTimeout(timer)
    const active = enabled && !document.hidden
    if (!context) return
    for (const { bus, level } of channels) {
      bus.gain.setTargetAtTime(
        active ? (envelope * level) / 100 : 0,
        context.currentTime,
        active && !adjusting ? 0.16 : 0.025,
      )
    }
    if (!active || !gameFX.level) {
      for (const cue of cues) cue.stop(context.currentTime + 0.16)
    }
    if (active) {
      resume()
      mix(weights)
    } else {
      timer = setTimeout(() => {
        if (!enabled || document.hidden) context.suspend().catch(() => {})
      }, 240)
    }
  }
  function start(adjusting = false) {
    status.textContent = ''
    try {
      if (!context) {
        context = new AudioContext()
        for (const ch of channels) ch.bus = gain(context.destination)
        analyser = context.createAnalyser()
        analyser.fftSize = 4096
        analyser.smoothingTimeConstant = 0.69
        bins = new Float32Array(analyser.frequencyBinCount)
        ambience.bus.connect(analyser)
      }
      label()
      volume(adjusting)
      if (!ready)
        ready = prepare().catch(() => {
          ready = null
          if (enabled) fail()
        })
    } catch {
      fail()
    }
  }
  function save(ch, value) {
    ch.level = value
    try {
      localStorage.setItem(ch.key, String(value))
    } catch {}
  }
  for (const ch of channels) {
    ch.slider.oninput = () => {
      save(ch, ch.slider.valueAsNumber)
      enabled = audible()
      if (enabled && !ready) start(true)
      else {
        label()
        volume(true)
      }
    }
    ch.slider.onchange = () => {
      if (ch.level) ch.previous = ch.level
    }
    ch.slider.onpointerdown = () => {
      dragging = true
      show()
    }
  }
  function toggleMute() {
    // Master mute is temporary. Preserve each fader, including an intentional zero.
    if (!audible()) for (const ch of channels) save(ch, ch.previous)
    enabled = !enabled
    if (enabled) start()
    else {
      label()
      volume()
    }
  }
  mute.onclick = toggleMute
  let closeTimer,
    dragging = false
  function close() {
    clearTimeout(closeTimer)
    if (panel.inert) return false
    panel.inert = true
    button.setAttribute('aria-expanded', 'false')
    buttonLabel()
    if (document.activeElement === button && !button.matches(':focus-visible')) button.blur()
    wake()
    return true
  }
  function show() {
    clearTimeout(closeTimer)
    panel.inert = false
    button.setAttribute('aria-expanded', 'true')
    buttonLabel()
    wake()
  }
  function mode(e) {
    const tapped = e.pointerType === 'touch' || e.pointerType === 'pen'
    if (touch !== tapped) {
      touch = tapped
      label()
    }
  }
  group.onpointerenter = (e) => {
    mode(e)
    if (!touch) show()
  }
  group.onpointerleave = () => {
    if (!touch && !dragging && !group.querySelector(':focus-visible')) closeTimer = setTimeout(close, 160)
  }
  group.onfocusin = (e) => {
    if (e.target.matches(':focus-visible')) show()
  }
  button.onkeydown = (e) => {
    if (e.key === 'Tab' && !e.shiftKey) show()
  }
  group.onfocusout = (e) => {
    if (!group.contains(e.relatedTarget) && !dragging) close()
  }
  function release() {
    if (!dragging) return
    dragging = false
    if (!touch && !group.matches(':hover')) close()
  }
  document.addEventListener('pointerup', release)
  document.addEventListener('pointercancel', release)
  button.onclick = () => {
    if (!touch) toggleMute()
    else if (panel.inert) show()
    else close()
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (group.contains(e.target) || !close()) return
      // Dismissing the touch panel must not spend a shot on the playfield.
      if (touch && e.target.closest('#sky')) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
    true,
  )
  window.addEventListener('blur', () => {
    dragging = false
    close()
  })
  function onGesture(event) {
    if (touch || !button.contains(event.target)) resume()
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'click'])
    document.addEventListener(type, onGesture, true)
  document.addEventListener('visibilitychange', () => volume())
  window.addEventListener('pagehide', () => {
    if (context) context.suspend().catch(() => {})
  })
  window.addEventListener('pageshow', () => volume())
  if (enabled) start()
  else label()
  // Offset and length in seconds in the short effects reel.
  function cue(which, rate = 1) {
    if (!enabled || !gameFX.level || !effects || document.hidden) return
    const [offset, length, level] = {
      hit: [0.024, 0.46, 0.64],
      perfect: [0.57, 0.72, 0.54],
      chain: [1.36, 0.62, 0.48],
      reward: [1.96, 2.03, 0.42],
    }[which]
    const source = context.createBufferSource()
    source.buffer = effects
    source.playbackRate.value = rate
    const node = gain(gameFX.bus)
    node.gain.value = level
    source.connect(node)
    source.start(0, offset, length)
    cues.add(source)
    source.onended = () => {
      cues.delete(source)
      node.disconnect()
    }
  }
  return {
    spectrum() {
      if (!analyser || !enabled || !ambience.level || context.state !== 'running') return null
      analyser.getFloatFrequencyData(bins)
      return { bins, hz: context.sampleRate / analyser.fftSize }
    },
    fade(value) {
      if (envelope === value) return
      envelope = value
      if (!enabled || !context || document.hidden) return
      for (const ch of channels)
        ch.bus.gain.setTargetAtTime((ch.level * envelope) / 100, context.currentTime, 0.08)
    },
    mix,
    cue,
    close,
    get open() {
      return !panel.inert
    },
  }
}

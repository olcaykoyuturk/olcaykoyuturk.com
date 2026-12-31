import { frequency } from './frequency.js'
import { retreat } from './retreat.js'
import { soundscape } from './soundscape.js'
import { loadEngine } from './engine.js'
import { createCosmos } from './cosmos.js'
const $ = (s) => document.querySelector(s)
const root = document.documentElement
const body = document.body
const tr = (a, b) => (root.lang === 'tr' ? a : b)
const main = $('#main'),
  sky = $('#sky'),
  rings = $('#rings'),
  c = rings.getContext('2d')
const response = $('#response'),
  freeze = $('#freeze'),
  start = $('#start'),
  expand = $('#expand')
const sound = soundscape($('#sound'), $('#sound-status'), tr, wake)
const titles = [
  tr('Tutulma', 'Eclipse'),
  tr('Sarmal', 'Spiral'),
  tr('Örgü', 'Weave'),
  tr('Kutup', 'Aurora'),
  tr('Gelgit', 'Tide'),
  tr('Lotus', 'Lotus'),
  tr('Frekans', 'Frequency'),
  'Nova',
]
let unlocked = false
try {
  unlocked = localStorage.getItem('ok.nova') === '1'
} catch {}
const format = (n) => n.toLocaleString(root.lang)
const streak = $('#streak')
const pointsLabel = $('#score')
const clamp = (v) => Math.min(1, Math.max(0, v))
const smooth = (v) => v * v * (3 - 2 * v)
const TAU = Math.PI * 2
const number = (n) => String(n).padStart(2, '0')
const hue = (hex) => hex.match(/[a-f0-9]{2}/gi).map((x) => parseInt(x, 16) / 255)
const shade = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
let engine,
  cosmos,
  frame = 0,
  last = 0,
  still = root.dataset.motion === 'off',
  paused = still
let w,
  h,
  portrait,
  idleY,
  spaceHeight = 300,
  choice = 0,
  from,
  transition = 1,
  focus = 0,
  immersion = 0,
  quietTimer,
  record = 0
let accent,
  second,
  watching = false,
  game = null,
  savedPause = false
let drift = 0,
  automatic = false,
  blendSeconds = 1.92
let pointer = null,
  held = null,
  hold = 0,
  energy = 0,
  release = 9,
  wavePower = 0
let steerX = 0,
  steerY = 0
const idleLabel = sky.getAttribute('aria-label')
const state = {
  time: 0,
  weights: [1, 0, 0, 0, 0, 0, 0, 0],
  bands: [0, 0, 0],
  brightness: 1,
  strength: 1,
  stamp: 0,
  mx: 6,
  my: 6,
  push: 0,
  recoil: 0,
  angle: 0.26,
}
const spectrum = frequency()
let beforeZen = false
const panel = retreat({
  titles,
  tr,
  choose: (delta) => choose(delta, false, true),
  scene: () => choice,
  count: () => titles.length - (unlocked ? 0 : 1),
  paint,
  enter(target) {
    beforeZen = paused
    if (target !== choice) choose(target - choice, false, true)
    watch(true)
    pause(false)
  },
  leave: () => $('#back').click(),
})
function sceneInfo() {
  const freq = choice === 6
  $('#frequency').setAttribute('aria-pressed', String(freq))
  $('#instructions').hidden = freq || !$('#result').hidden
  $('#spectrum-info').hidden = !freq || !$('#result').hidden
}
const shots = Array.from({ length: 8 }, () => $('.shots').appendChild(document.createElement('i')))
try {
  record = Number(localStorage.getItem('ok.resonance')) || 0
} catch {}
function showRecord() {
  $('.best').hidden = !record
  $('#best').textContent = record
}
showRecord()
function palette() {
  accent = getComputedStyle(root).getPropertyValue('--accent').trim()
  second = root.dataset.theme === 'amber' ? '#7ae2ff' : '#ffac72'
}
function resize() {
  w = main.clientWidth
  h = main.clientHeight
  portrait = w <= h
  if (!game && !watching) {
    const top = document.fullscreenElement ? 0 : $('header').offsetHeight
    spaceHeight = $('.brief').offsetTop - top
    idleY = top + spaceHeight * 0.51
  }
  if (!idleY) idleY = h * 0.4
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(1750000 / (w * h)))
  state.dpr = dpr
  state.w = w
  state.h = h
  rings.width = Math.round(w * dpr)
  rings.height = Math.round(h * dpr)
  cosmos?.resize(w, h, dpr)
  if (game?.reward) locateSlot()
  paint(0)
}
function schedule() {
  if (!frame && !document.hidden && cosmos) frame = requestAnimationFrame(tick)
}
function tick(now) {
  frame = 0
  if (last && !game && !paused && now - last < 12) {
    schedule()
    return
  }
  const dt = last ? Math.min(0.066, (now - last) * 0.001) : 0
  last = now
  if (!paused) {
    if (!still || (!game && !panel.active)) state.time += dt * 0.65
    if (game) advance(dt)
  }
  paint(dt)
  if (!paused && !panel.ended) schedule()
}
function choose(delta, drifting = false, absolute = false) {
  if (game) return
  if (!absolute && panel.active && Math.abs(delta) === 1) delta = panel.step(delta)
  automatic = drifting || panel.active
  drift = 0
  blendSeconds = drifting ? 5.6 : 1.92
  from = state.weights.slice()
  const count = unlocked ? titles.length : titles.length - 1
  choice = (choice + delta + count) % count
  transition = paused ? 1 : 0
  $('#scene-name').textContent = titles[choice]
  sceneInfo()
  if (!drifting) paint(0)
}
function watch(on) {
  if (game) return
  if (!on && panel.active) {
    panel.reset()
    sound.fade(1)
    paused = beforeZen
    playingControls()
    last = 0
    schedule()
  }
  watching = on
  automatic = on
  drift = 0
  body.classList.toggle('watching', on)
  $('header').inert = on
  $('.brief').inert = on
  $('#back').hidden = !on
  if (on) sky.focus({ preventScroll: true })
  else $('#watch').focus({ preventScroll: true })
  wake()
  resize()
}
function wake() {
  drift = 0
  clearTimeout(quietTimer)
  body.classList.remove('quiet')
  if (watching)
    quietTimer = setTimeout(() => {
      if (!paused && !sound.open && !$('#plus-panel').open && !$('.dock :focus-visible'))
        body.classList.add('quiet')
    }, 2300)
}
function playingControls() {
  freeze.setAttribute('aria-pressed', String(paused))
  freeze.setAttribute('aria-label', paused ? tr('Devam et', 'Resume') : tr('Duraklat', 'Pause'))
  if (game) {
    sky.setAttribute(
      'aria-label',
      paused ? tr('Devam et', 'Resume') : tr('Halkalar eşleşince dokun', 'Tap when the rings align'),
    )
    if (paused) message(tr('Duraklatıldı', 'Paused'), tr('Devam etmek için dokun', 'Tap to resume'))
    else if (game.reward) showReward()
    else message('', '')
  } else sky.setAttribute('aria-label', idleLabel)
}
function pause(value) {
  paused = value
  last = 0
  releaseHold()
  playingControls()
  wake()
  paint(0)
  schedule()
}
async function fullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else {
    if (!game && !watching) watch(true)
    try {
      await main.requestFullscreen()
    } catch {
      expand.hidden = true
    }
  }
}
expand.hidden = !document.fullscreenEnabled
document.addEventListener('fullscreenchange', () => {
  expand.setAttribute('aria-pressed', String(!!document.fullscreenElement))
  expand.setAttribute(
    'aria-label',
    document.fullscreenElement ? tr('Tam ekrandan çık', 'Exit full screen') : tr('Tam ekran', 'Full screen'),
  )
  if (!document.fullscreenElement && watching) watch(false)
  resize()
})

// Advance only on rendered frames. A background tab or a slow device cannot
// consume a turn between two displayed rings.
function message(title, detail) {
  response.hidden = !title
  response.querySelector('strong').textContent = title
  response.querySelector('small').textContent = detail
  response.querySelector('b').textContent = ''
  response.dataset.grade = ''
}
function turn() {
  game.reward = null
  game.elapsed = 0
  game.delay = 0.38
  game.target = 1.58 - game.index * 0.074 + (game.index % 3) * 0.07
  game.rest = 0
  $('#round').textContent = game.practice ? '— / 08' : number(game.index + 1) + ' / 08'
  if (game.practice) {
    streak.textContent = tr('Alıştırma · Puansız', 'Practice · No points')
    game.target = 1.96
  } else shots[game.index].className = 'on'
  message('', '')
}
function play() {
  if (game || !engine) return
  releaseHold()
  savedPause = paused
  paused = false
  held = null
  energy = hold = state.stamp = 0
  release = 9
  pointer = null
  game = {
    practice: panel.practice,
    index: 0,
    total: 0,
    perfect: 0,
    hits: 0,
    streak: 0,
    longest: 0,
    unlock: false,
  }
  streak.textContent = unlocked ? '' : tr('Üst üste 3 → Nova', '3 in a row → Nova')
  streak.className = ''
  body.classList.add('playing')
  $('.cockpit').hidden = $('.hit-tip').hidden = $('#quit').hidden = false
  $('#score').textContent = '0'
  for (const s of shots) s.className = ''
  playingControls()
  turn()
  sky.focus({ preventScroll: true })
  last = 0
  resize()
  schedule()
}
function finish(done) {
  const round = game
  game = null
  body.classList.remove('playing')
  $('.cockpit').hidden = $('.hit-tip').hidden = $('#quit').hidden = response.hidden = true
  if (done) {
    const best = round.total > record
    record = Math.max(record, round.total)
    try {
      localStorage.setItem('ok.resonance', String(record))
    } catch {}
    showRecord()
    $('#instructions').hidden = true
    $('#result').hidden = false
    const scoreLine = document.createElement('strong')
    scoreLine.textContent =
      (best ? tr('Yeni rekor! ', 'New best! ') : '') + format(round.total) + tr(' puan', ' points')
    const summary = document.createElement('span')
    summary.textContent =
      round.hits +
      tr('/8 isabet · ', '/8 hits · ') +
      round.perfect +
      tr(' tam isabet · ', ' perfect · ') +
      tr('Seri ', 'Streak ') +
      round.longest
    $('#result').replaceChildren(scoreLine, summary)
    if (round.unlock) {
      choose(7 - choice)
      if (savedPause) transition = 1
      const reward = document.createElement('em')
      reward.textContent = tr('✦ Nova sahnesi açıldı', '✦ Nova scene unlocked')
      $('#result').append(reward)
    }
    const badge = panel.finish(round)
    if (badge) {
      const reward = $('#result em') || document.createElement('em')
      reward.textContent += (reward.textContent ? ' · ' : '') + badge
      $('#result').append(reward)
    }
    if (round.hits) sound.cue('reward')
    start.querySelector('span').textContent = tr('Tekrar oyna', 'Play again')
    burst(0.52)
  } else {
    $('#instructions').hidden = false
    $('#result').hidden = true
    start.querySelector('span').textContent = tr('Oyuna başla', 'Start game')
  }
  sceneInfo()
  pause(savedPause)
  start.focus({ preventScroll: true })
  resize()
}
function advance(dt) {
  if (game.rest > 0) {
    game.rest -= dt
    const reward = game.reward
    if (reward.points) {
      const progress = still ? 1 : clamp((reward.duration - game.rest) / 0.5)
      const display = game.total - Math.round(reward.points * (1 - progress) ** 3)
      if (pointsLabel.textContent !== String(display)) pointsLabel.textContent = display
    }
    if (game.rest <= 0) {
      if (game.practice) {
        game.practice = false
        streak.textContent = unlocked ? '' : tr('Üst üste 3 → Nova', '3 in a row → Nova')
        turn()
      } else if (++game.index === 8) finish(true)
      else turn()
    }
    return
  }
  if (game.delay > 0) {
    game.delay -= dt
    return
  }
  game.elapsed += dt
  if (game.elapsed > game.target + 0.31) strike(true)
}
function strike(missed = false) {
  if (paused) {
    pause(false)
    return
  }
  if (!game || game.rest > 0 || game.delay > 0) return
  const error = Math.round(1000 * (game.elapsed - game.target))
  const points = missed ? 0 : engine.pulse_score(error, game.index)
  const perfect = points === 1000
  const hit = points > 0
  if (game.practice) {
    if (missed) {
      turn()
      return
    }
    panel.practiced()
    game.rest = 1.45
    game.reward = {
      points: 0,
      trainingHit: hit,
      perfect,
      grade: hit ? 'hit' : 'miss',
      title: hit ? tr('İsabet!', 'Hit!') : error < 0 ? tr('Erken', 'Early') : tr('Geç', 'Late'),
      detail: tr('Şimdi 8 atış', 'Now 8 shots'),
      radius: 0.22 + (0.78 * game.elapsed) / game.target,
      duration: game.rest,
    }
    locateSlot()
    showReward()
    if (hit) sound.cue('hit')
    return
  }
  if (perfect) game.perfect++
  if (hit) game.hits++
  game.streak = hit ? game.streak + 1 : 0
  game.longest = Math.max(game.streak, game.longest)
  const multiplier = 1 + Math.min(4, Math.max(0, game.streak - 1)) * 0.25
  const earned = Math.round(points * multiplier)
  game.total += earned
  const bonus = earned - points
  const nova = game.streak === 3 && !unlocked
  if (nova) {
    unlocked = game.unlock = true
    try {
      localStorage.setItem('ok.nova', '1')
    } catch {}
  }
  const grade = perfect ? 'perfect' : hit ? 'hit' : 'miss'
  const slot = shots[game.index]
  slot.className = perfect ? 'hit perfect' : grade
  const timing = Math.abs(error) + ' ms ' + (error < 0 ? tr('erken', 'early') : tr('geç', 'late'))
  const title = perfect
    ? tr('Tam isabet!', 'Perfect!')
    : hit
      ? tr('İsabet!', 'Hit!')
      : missed
        ? tr('Kaçtı', 'Missed')
        : error < 0
          ? tr('Erken', 'Early')
          : tr('Geç', 'Late')
  const detail = nova
    ? tr('✦ Nova açıldı!', '✦ Nova unlocked!')
    : bonus
      ? 'Bonus +' + format(bonus)
      : missed
        ? tr('Halkaya odaklan', 'Watch the ring')
        : !hit || error === 0
          ? Math.abs(error) + ' ms'
          : timing
  streak.className = game.streak >= 2 ? 'combo' : ''
  streak.textContent = !unlocked
    ? game.streak
      ? 'Nova ' + game.streak + '/3' + (game.streak === 2 ? ' · ' + format(multiplier) + '×' : '')
      : tr('Üst üste 3 → Nova', '3 in a row → Nova')
    : game.streak >= 2
      ? tr('Seri ', 'Streak ') + game.streak + '  ·  ' + format(multiplier) + '×'
      : ''
  game.rest = nova ? 1.65 : perfect ? 1.22 : hit ? 1.03 : 0.92
  game.reward = {
    points: earned,
    perfect,
    nova,
    duration: game.rest,
    radius: 0.22 + (0.78 * game.elapsed) / game.target,
    grade,
    title,
    detail,
  }
  locateSlot()
  showReward()
  if (hit) {
    burst(perfect ? 0.57 : 0.21 + points * 0.00023)
    sound.cue(perfect ? 'perfect' : 'hit', 1 + Math.min(5, game.streak - 1) * 0.053)
    if (nova) sound.cue('reward')
    else if (game.streak > 1) sound.cue('chain')
    if (!still) {
      const pop = { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' }
      response.querySelector('b').animate(
        [
          { transform: 'scale(.72)', opacity: 0.38 },
          { transform: 'scale(1.1)', offset: 0.52 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        pop,
      )
      slot.animate([{ transform: 'scale(1.85)' }, { transform: 'scale(1)' }], pop)
      pointsLabel.animate(
        [{ color: perfect ? '#ffcf79' : accent, transform: 'scale(1.2)' }, { transform: 'scale(1)' }],
        pop,
      )
    }
  }
}
function burst(amount) {
  wavePower = amount
  release = 0
}
function releaseHold() {
  if (held !== null && !paused && !game) burst(0.14 + energy * 0.6)
  held = null
  hold = 0
}
const trail = []
function traceLight() {
  const now = performance.now()
  while (trail.length && now - trail[0].time > 860) trail.shift()
  if (trail.length < 2 || game || paused) return
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.lineCap = 'round'
  for (const side of [-1, 0, 1]) {
    let a = trail[0]
    const colors = [second, '#ddfbff', accent]
    c.strokeStyle = c.shadowColor = colors[side + 1]
    c.shadowBlur = side === 0 ? 9 : 4
    for (let i = 1; i < trail.length; i++) {
      const p = trail[i]
      const age = (now - p.time) / 860
      const offset = Math.sin(age * Math.PI) * side * 12
      const b = { x: p.x + offset * Math.sin(9 * age), y: p.y + offset * Math.cos(9 * age) }
      c.globalAlpha = (1 - age) ** 2 * (side === 0 ? 0.76 : 0.46)
      c.lineWidth = (1 - age) * (side === 0 ? 1.9 : 1.1)
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.stroke()
      a = b
    }
  }
  c.restore()
}
function locate(e) {
  const bounds = sky.getBoundingClientRect()
  pointer = { x: e.clientX - bounds.left, y: e.clientY - bounds.top }
  const now = performance.now()
  if (!game && !paused && (!trail.length || now - trail.at(-1).time >= 12)) {
    if (trail.length && now - trail.at(-1).time > 110) trail.length = 0
    trail.push({ ...pointer, time: now })
  }
  wake()
}
sky.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return
  locate(e)
  if (game) {
    strike()
    return
  }
  if (paused) return
  held = e.pointerId
  sky.setPointerCapture(held)
}
sky.onpointermove = (e) => {
  if (e.isPrimary) locate(e)
}
sky.onpointerup =
  sky.onpointercancel =
  sky.onlostpointercapture =
    (e) => {
      if (held === e.pointerId) releaseHold()
      if (e.pointerType !== 'mouse') pointer = null
    }
sky.onpointerleave = () => {
  if (held === null) pointer = null
}
sky.oncontextmenu = (e) => e.preventDefault()
sky.onclick = (e) => {
  if (e.detail) return
  if (game) strike()
  else if (!paused) burst(0.3)
}
window.addEventListener('keydown', (e) => {
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    $('dialog[open]') ||
    panel.ended ||
    $('#settings').matches(':popover-open') ||
    $('header').classList.contains('open')
  )
    return
  wake()
  if (e.key === 'Escape') {
    if (sound.close()) {
      e.preventDefault()
      sky.focus({ preventScroll: true })
      return
    }
    if (game) finish(false)
    else if (watching) watch(false)
    return
  }
  if (e.target !== sky && e.target !== body && e.target !== main) return
  if (e.code === 'Space' || e.key === 'Enter') {
    e.preventDefault()
    if (e.repeat) return
    if (game) strike()
    else if (!paused) held = 'keyboard'
  } else if (e.key === 'ArrowLeft') choose(-1)
  else if (e.key === 'ArrowRight') choose(1)
  else if (e.code === 'KeyP' && !e.repeat) pause(!paused)
})
window.addEventListener('keyup', (e) => {
  if (held === 'keyboard' && (e.code === 'Space' || e.key === 'Enter')) releaseHold()
})
$('#watch').onclick = () => watch(true)
$('#frequency').onclick = () => {
  $('#result').hidden = true
  choose(6 - choice)
}
$('#plus-panel').addEventListener('close', wake)
function followHash() {
  if (location.hash === '#frequency') choose(6 - choice)
  else if (location.hash === '#zen') $('#zen-open').click()
  else if (location.hash === '#goals') $('#goals-open').click()
}
window.addEventListener('hashchange', followHash)
window.addEventListener('console-open', interrupt)
$('#back').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : watch(false))
$('#prev').onclick = () => choose(-1)
$('#next').onclick = () => choose(1)
freeze.onclick = () => {
  pause(!paused)
  if (game) sky.focus({ preventScroll: true })
}
$('#sound').addEventListener('click', () => {
  wake()
  if (game && !sound.open) sky.focus({ preventScroll: true })
})
$('#quit').onclick = () => finish(false)
expand.onclick = fullscreen
start.onclick = play
$('.dock').addEventListener('pointermove', wake)
$('.dock').addEventListener('focusin', wake)
function interrupt() {
  pointer = null
  releaseHold()
  if (game) pause(true)
}
window.addEventListener('blur', interrupt)
$('#settings').addEventListener('beforetoggle', (e) => {
  if (e.newState === 'open') interrupt()
})
$('#menu').addEventListener('click', interrupt)
document.addEventListener('visibilitychange', () => {
  last = 0
  if (document.hidden) interrupt()
  else schedule()
})
window.addEventListener('settings', () => {
  const reduced = root.dataset.motion === 'off'
  palette()
  if (reduced !== still) {
    still = reduced
    savedPause = still
    if (still) release = 9
    pause(still || !!game)
  }
  paint(0)
})
function circle(radius, color, width = 1, opacity = 1) {
  c.beginPath()
  c.arc(0, 0, radius, 0, TAU)
  c.lineWidth = width
  c.globalAlpha = opacity
  c.strokeStyle = color
  c.stroke()
}
function showReward() {
  const { title, detail, nova, grade, points } = game.reward
  message(title, detail)
  response.dataset.grade = nova ? 'perfect' : grade
  response.querySelector('b').textContent = points ? '+' + format(points) : ''
}
function locateSlot() {
  const box = shots[game.index].getBoundingClientRect()
  const rect = rings.getBoundingClientRect()
  game.reward.x = box.left + box.width / 2 - rect.left
  game.reward.y = box.top + box.height / 2 - rect.top
}
function rewardRing(aim) {
  const shot = game.reward
  const t = still ? 0.32 : clamp(1 - game.rest / shot.duration)
  const glow = shot.perfect || shot.nova
  const ink = glow ? '#ffd47c' : '#76ffe0'
  const fade = 1 - smooth(clamp((t - 0.68) / 0.32))
  c.save()
  if (!shot.points && !shot.trainingHit) {
    c.setLineDash([aim * 0.093, aim * 0.047])
    circle(aim, accent, 1.6, 0.76 * fade)
    c.setLineDash([aim * 0.28, aim * 0.03])
    const tapped = aim * shot.radius
    circle(tapped, '#ff9d7c', 2.6, (0.18 + 0.69 * smooth(clamp((tapped - 23) / 18))) * fade)
    c.restore()
    return
  }
  // The captured shell closes on the target, then sheds a fan of sparks.
  const radius = aim * (1 + (shot.radius - 1) * (1 - clamp(t * 6)) ** 3)
  c.globalCompositeOperation = 'lighter'
  c.shadowColor = ink
  c.shadowBlur = 18
  circle(radius, ink, 4 + 5 * (1 - t) ** 5, 0.78 * fade)
  c.shadowBlur = 0
  circle(radius, '#fff', 1.6, fade)
  const spread = 1 - (1 - t) ** 3
  circle(aim * (1 + 0.55 * spread), ink, 1.4, (1 - t) ** 2)
  circle(aim * (1 - 0.12 * spread), ink, 1, 0.52 * fade)
  c.lineCap = 'round'
  const count = shot.nova ? 142 : glow ? 93 : 54
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + game.index
    const dx = Math.cos(a),
      dy = Math.sin(a)
    const speed = 0.21 + (0.79 * ((i * 73) % 101)) / 100
    const distance = aim * (1 + spread * speed * (glow ? 0.94 : 0.65))
    const len = 1 + aim * (1 - t) ** 3 * (i % 9 ? 0.08 : 0.28) * speed
    c.globalAlpha = clamp((1 - t) * 1.6 - speed * 0.46)
    c.lineWidth = i % 7 ? 1.35 : 2.8
    c.strokeStyle = i % 4 ? ink : '#fff'
    c.beginPath()
    c.moveTo(dx * distance, dy * distance)
    c.lineTo(dx * (distance + len), dy * (distance + len))
    c.stroke()
  }
  // Trails converge on the exact slot for the shot, also after rotation.
  if (!still) {
    const x = shot.x - state.x,
      y = shot.y - state.y
    c.fillStyle = ink
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.42
      for (let j = 0; j < 10; j++) {
        const f = clamp((t - 0.18 - 0.046 * Math.abs(i) - 0.012 * j) / 0.53)
        if (!f || f === 1) continue
        const u = 1 - f
        const px = Math.sin(a) * aim * u * (u + 3.9 * f) + x * f * f
        const py = -Math.cos(a) * aim * u * u + 2 * f * u * y * 0.64 + y * f * f
        c.globalAlpha = (1 - j / 10) * Math.min(1, f * 8)
        c.beginPath()
        c.arc(px, py, (j ? 1.95 : 3.1) * (1 - j / 12), 0, TAU)
        c.fill()
      }
    }
  }
  c.restore()
}
function gameRings(r) {
  // A fixed dashed ring and a moving solid one remain legible without colour.
  const f = clamp(game.elapsed / game.target)
  const aim = r * 0.72
  const track = 0.28 - 0.011 * game.index
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.13)
  gradient.addColorStop(0, 'rgba(2,7,11,.91)')
  gradient.addColorStop(0.63, 'rgba(2,7,11,.76)')
  gradient.addColorStop(1, 'rgba(2,7,11,0)')
  c.fillStyle = gradient
  c.fillRect(-r * 1.14, -r * 1.14, 2.28 * r, 2.28 * r)
  if (game.rest > 0) {
    rewardRing(aim)
    return
  }
  const radius = Math.max(1, aim * (0.22 + (0.78 * game.elapsed) / game.target))
  const match = clamp(1 - Math.abs(game.elapsed - game.target) / track)
  circle(aim, accent, (aim * 1.56 * track) / game.target, 0.083)
  c.setLineDash([aim * 0.093, aim * 0.047])
  circle(aim, accent, 2, 0.96)
  c.setLineDash([])
  c.shadowColor = accent
  c.shadowBlur = 12
  circle(radius, '#f5ffff', 2.3 + match * 1.6, 0.95)
  c.shadowBlur = 0
  if (!paused) {
    c.fillStyle = '#e0ffff'
    c.globalAlpha = 0.6 + 0.4 * f
    c.beginPath()
    c.arc(0, 0, 2.3 + match * 1.5, 0, TAU)
    c.fill()
  }
}
function paint(dt) {
  if (!cosmos || !w || !h) return
  const s = state
  const mood = panel.update(paused, still)
  sound.fade(mood.gain)
  if (panel.ended) return
  const ease = (v, target, speed) =>
    paused || (game && still) ? target : v + (target - v) * (1 - Math.exp(-dt * speed))
  focus = ease(focus, Number(!!game), 7)
  immersion = ease(immersion, Number(!!game || watching), 5)
  if (held !== null) hold += dt
  energy = ease(energy, Number(held !== null), 2.5)
  s.stamp = ease(s.stamp, held !== null ? smooth(clamp((hold - 1.25) / 1.4)) : 0, held !== null ? 4.2 : 2.8)
  if (!paused) release += dt
  if (still && game) release = 9
  s.recoil = wavePower * Math.sin(Math.min(1, release / 2.2) * Math.PI) * Math.exp(-release * 0.93)
  if (!paused) transition = Math.min(1, transition + dt / blendSeconds)
  if (watching && automatic && held === null && !paused && transition === 1 && !still) {
    drift += dt
    if (drift >= 28) choose(1, true)
  }
  if (from) s.weights = from.map((start, i) => start + (Number(i === choice) - start) * smooth(transition))
  sound.mix(s.weights)
  if (s.weights[6] > 0.001 && !paused && !still) spectrum.measure(s, sound.spectrum(), dt)
  const [a, b, d, polar, , lotus] = s.weights
  const mobileY = idleY
  const cx = portrait ? w * 0.5 : w * 0.686,
    cy = portrait ? mobileY : h * 0.502
  const idleScale = portrait
    ? Math.min(w * 0.315, Math.max(120, spaceHeight * 0.39))
    : Math.min(w * 0.189, h * 0.304)
  const scale = watching ? Math.min(w * 0.37, h * 0.336) : Math.min(w * 0.326, h * 0.31)
  const baseX = cx + (w * 0.5 - cx) * immersion,
    baseY = cy + (h * 0.5 - cy) * immersion
  const offset = pointer && !game && !paused && !body.classList.contains('quiet')
  steerX = ease(steerX, offset ? clamp(pointer.x / w) * 2 - 1 : 0, 2.6)
  steerY = ease(steerY, offset ? clamp(pointer.y / h) * 2 - 1 : 0, 2.6)
  s.x = baseX + w * 0.023 * steerX
  s.y = baseY + h * 0.022 * steerY
  s.scale =
    (idleScale + (scale - idleScale) * immersion) *
    (1 - 0.16 * energy + 0.025 * Math.sin(s.time * 0.55) + s.recoil * 0.22)
  s.scale *= mood.scale
  s.angle =
    (0.275 + 0.051 * Math.sin(s.time * 0.31)) * (a + b + d) +
    polar * 0.07 +
    lotus * 0.19 -
    steerY * 0.065 +
    steerX * 0.032
  if (offset) {
    s.mx = (pointer.x - s.x) / s.scale
    s.my = (s.y - pointer.y) / s.scale
  }
  s.push = ease(s.push, offset ? 0.9 - energy * 2.12 : 0, 6)
  s.strength = (1 - 0.83 * s.stamp) * (1 - 0.54 * focus) * (1 + 0.12 * energy + s.recoil * 0.4)
  s.brightness =
    (1 + 0.37 * s.stamp) *
    (1 - 0.43 * focus) *
    (1 + 0.18 * energy) *
    Math.min(1.55, Math.max(0.65, s.scale / 215))
  const base = hue(accent)
  const colors = [
    base,
    shade(base, [0.32, 0.6, 1], 0.59),
    base,
    [0.13, 1, 0.7],
    [0.12, 0.64, 1],
    [0.95, 0.25, 0.62],
    [0.08, 0.86, 1],
    [1, 0.18, 0.044],
  ]
  const lights = [
    hue(second),
    [0.84, 0.47, 1],
    [0.47, 0.58, 1],
    [0.55, 0.31, 1],
    [1, 0.62, 0.26],
    [1, 0.79, 0.32],
    [1, 0.17, 0.69],
    [1, 0.8, 0.28],
  ]
  const blend = (palette) =>
    [0, 1, 2].map((j) => s.weights.reduce((v, weight, i) => v + weight * palette[i][j], 0))
  s.style = panel.style
  s.cold = s.style ? shade(blend(colors), hue(panel.look[1]), 0.85) : blend(colors)
  s.warm = s.style ? shade(blend(lights), hue(panel.look[2]), 0.85) : blend(lights)
  c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
  c.clearRect(0, 0, w, h)
  cosmos.draw(s, c)
  spectrum.draw(c, s)
  traceLight()
  c.save()
  c.translate(s.x, s.y)
  if (release < 2.2 && !still) {
    const f = release / 2.2
    const r = s.scale * (0.29 + 2.62 * (1 - (1 - f) ** 2))
    c.shadowColor = accent
    c.shadowBlur = 15
    circle(r, accent, 1 + 2 * f, (1 - f) ** 2 * wavePower * 0.66)
    circle(r * 0.85, accent, 1, (1 - f) ** 2 * wavePower * 0.35)
    c.shadowBlur = 0
    c.globalAlpha = 1
  }
  if (game) {
    response.style.top = s.y + 'px'
    gameRings(s.scale)
  }
  c.restore()
}
palette()
playingControls()
new ResizeObserver(resize).observe(main)
new ResizeObserver(resize).observe($('.brief'))
resize()
loadEngine()
  .then((lab) => {
    engine = lab
    cosmos = createCosmos($('#space'), engine)
    resize()
    start.disabled = false
    followHash()
    schedule()
  })
  .catch(() => {
    $('#instructions').textContent = tr(
      'Sahne yüklenemedi. Sayfayı yenileyin.',
      'Could not load the scene. Please reload.',
    )
    $('#watch').hidden = start.hidden = true
    $('.dock').hidden = true
  })

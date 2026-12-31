import { createYard } from './yard.js'
import { puzzle, directions } from './missions.js'

const keyName = 'ok.fleet.records.v2'
export function bootGame(txt, engine) {
  if (document.querySelector('dialog[open]')) return
  let records = []
  try {
    const data = JSON.parse(localStorage.getItem(keyName))
    if (Array.isArray(data)) records = data.slice(0, 3)
  } catch {}
  const names = [
    txt('İlk sevkiyat', 'First delivery'),
    txt('RFID kilidi', 'RFID lock'),
    txt('Nöbet değişimi', 'Changing shifts'),
  ]
  const goals = [
    txt('İki küpü topla ve P noktasına park et.', 'Collect both cubes and park at P.'),
    txt(
      'Geçidi açmak için R kartını oku. İki küpü P’ye taşı.',
      'Read tag R to unlock the gate. Deliver both cubes to P.',
    ),
    txt(
      'Bir robot + üzerinde beklerken diğeri geçebilir. İki küpü topla, A ve B’yi kendi park yerlerine götür.',
      'Hold + with one robot to let the other cross. Pick up both cubes and park A and B at their own docks.',
    ),
  ]
  const dialog = document.createElement('dialog')
  dialog.className = 'game'
  dialog.setAttribute('aria-labelledby', 'game-title')
  dialog.innerHTML = `
    <div class="dialogbar"><span>CubeFleet Mini</span><div class="chapters"></div><button data-close aria-label="${txt('Kapat', 'Close')}"><svg class="icon"><use href="icons.svg#close"/></svg></button></div>
    <div class="playfield">
      <div class="quest-head"><h3 id="game-title"></h3><button class="hint">${txt('İpucu', 'Hint')}</button></div>
      <p class="objective"></p>
      <canvas class="mapcanvas" role="img"></canvas>
      <div class="game-info"><output aria-live="polite"></output><span class="records"></span></div>
      <div class="gameplay">
        <div class="track-buttons">
          <button data-undo>↶ ${txt('Geri al', 'Undo')}</button>
          <button class="switch-bot" title="Q"></button>
          <button data-reset>↺ ${txt('Sıfırla', 'Reset')}</button>
        </div>
        <div class="dpad"></div>
      </div>
      <div class="next-task" hidden><span></span><button class="button solid"></button></div>
    </div>`
  document.body.append(dialog)
  const $ = (s) => dialog.querySelector(s)
  dialog.showModal()
  const canvas = $('.mapcanvas')
  const yard = createYard(canvas)
  const colors = [
    getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    document.documentElement.dataset.theme === 'amber' ? '#6cdaff' : '#ffab5f',
  ]
  let level, p, state, bot, history, hint, record, raf, optimal
  const coord = (i) => [i % 5, Math.floor(i / 5)]
  const directionNames = [txt('Sol', 'Left'), txt('Yukarı', 'Up'), txt('Aşağı', 'Down'), txt('Sağ', 'Right')]
  const robotName = (i) => (i ? 'B' : 'A')
  const posName = (i) => 'ABCDE'[i % 5] + (Math.floor(i / 5) + 1)
  const chapters = names.map((name, index) => {
    const b = document.createElement('button')
    b.textContent = index + 1
    b.title = name
    b.setAttribute('aria-label', name)
    b.onclick = () => load(index + 1)
    $('.chapters').append(b)
    return b
  })
  for (const [index, [key, [, , arrow]]] of Object.entries(directions).entries()) {
    const b = document.createElement('button')
    b.dataset.dir = key
    b.textContent = arrow
    b.title = directionNames[index]
    b.setAttribute('aria-label', directionNames[index])
    b.onclick = () => move(key)
    $('.dpad').append(b)
  }
  function load(n) {
    level = n
    p = puzzle(n, engine)
    state = p.initial
    history = []
    bot = 0
    hint = null
    optimal = p.plan(state).length
    $('#game-title').textContent = names[n - 1]
    render()
  }
  function paint(prev = null, f = 1) {
    yard.start()
    const gate = p.open(state)
    const next = hint && p.step(state, hint.bot, hint.key)
    for (let i = 0; i < 25; i++) {
      const dock = p.map.docks.indexOf(i)
      if (dock !== -1) yard.pad(i, colors[dock], level === 3 ? robotName(dock) : 'P')
      if (p.map.pads.includes(i)) yard.pad(i, '#f3dc86', level === 2 ? 'R' : '+')
      if (level > 1 && i === 12 && gate) yard.pad(i, '#8cffe1', '✓')
      if (next && next.bots[hint.bot] === i) yard.pad(i, '#ffffff', '', 0.465)
    }
    const objects = []
    for (let i = 0; i < 25; i++) {
      if (p.wall(i) || (level > 1 && i === 12 && !gate))
        objects.push({ i, draw: () => yard.wall(i, i === 12) })
      const slot = p.map.cubes.indexOf(i)
      if (slot >= 0 && state.mask & (1 << slot)) {
        objects.push({ i, draw: () => yard.crate(...coord(i), 1, '#ffbd66') })
      }
    }
    for (const [j, i] of state.bots.entries()) {
      if (i === -1) continue
      const [u, v] = coord(i)
      const [x, y] = coord(prev?.bots[j] ?? i)
      objects.push({
        i,
        draw: () =>
          yard.robot({
            u: x + (u - x) * f,
            v: y + (v - y) * f,
            col: colors[j],
            id: robotName(j),
            active: bot === j,
            compact: true,
            angle: j ? Math.PI / 2 : 0,
            reach: 0.24,
            lift: 17,
          }),
      })
      if (prev && prev.mask !== state.mask && bot === j) yard.ping(i, '#ffbd66', f)
    }
    for (const obj of objects.sort((a, b) => a.i - b.i)) obj.draw()
    if (next) yard.ping(next.bots[hint.bot], '#ffffff', 0.45)
  }
  function render(prev = null) {
    cancelAnimationFrame(raf)
    const done = p.done(state),
      steps = history.length
    if (done) {
      records[level - 1] = Math.min(records[level - 1] || Infinity, steps)
      try {
        localStorage.setItem(keyName, JSON.stringify(records))
      } catch {}
    }
    record = records[level - 1]
    chapters.forEach((b, i) => {
      b.disabled = i > 0 && !records[i - 1]
      b.setAttribute('aria-pressed', level === i + 1)
      b.classList.toggle('complete', !!records[i])
    })
    $('.gameplay').hidden = done
    $('.next-task').hidden = !done
    $('.hint').hidden = done
    $('[data-undo]').disabled = !steps
    $('.switch-bot').hidden = level !== 3
    $('.switch-bot').textContent = '⇄ ' + txt('Robot ', 'Robot ') + robotName(1 - bot)
    $('.objective').textContent = goals[level - 1]
    const count = 2 - (state.mask & 1) - (state.mask >> 1)
    const text = done
      ? txt('Teslimat tamamlandı!', 'Delivery complete!')
      : count + '/2 ' + txt('küp', 'cubes')
    $('output').textContent = text + ' · ' + steps + txt(' hamle', ' moves')
    $('.records').textContent =
      (record ? txt('Rekor ', 'Best ') + record + ' / ' : '') + txt('Hedef ', 'Target ') + optimal
    canvas.setAttribute('aria-label', robotName(bot) + ' · ' + posName(state.bots[bot]) + ' · ' + text)
    for (const b of dialog.querySelectorAll('[data-dir]')) {
      b.classList.toggle('suggested', hint?.key === b.dataset.dir)
      b.disabled = !p.step(state, bot, b.dataset.dir)
    }
    if (done) {
      $('.next-task span').textContent =
        level === 3
          ? txt('İki baytı birleştir. 4F ve 4B.', 'Combine both bytes. 4F and 4B.')
          : (steps === optimal
              ? txt('En kısa rota', 'Shortest route')
              : txt('Veri alındı', 'Data received')) +
            ' · 0x' +
            (level === 1 ? '4F' : '4B')
      $('.next-task button').textContent =
        level === 3 ? txt('Bit editörü', 'Bit editor') : txt('Sonraki görev', 'Next mission')
      $('.next-task button').focus({ preventScroll: true })
    }
    if (hint) {
      const target = p.step(state, hint.bot, hint.key).bots[hint.bot]
      $('.objective').textContent =
        txt('Önerilen hamle', 'Suggested move') +
        ' · ' +
        robotName(hint.bot) +
        ' ' +
        directions[hint.key][2] +
        ' ' +
        posName(target)
    }
    if (!prev || document.documentElement.dataset.motion === 'off') {
      paint()
      return
    }
    const start = performance.now()
    function interpolate(now) {
      const t = Math.min(1, (now - start) / 180)
      paint(prev, t * t * (3 - 2 * t))
      if (t < 1) raf = requestAnimationFrame(interpolate)
    }
    raf = requestAnimationFrame(interpolate)
  }
  function move(key) {
    if (p.done(state)) return
    const next = p.step(state, bot, key)
    if (!next) return
    const prev = state
    history.push({ state, bot })
    state = next
    hint = null
    render(prev)
  }
  function swap() {
    if (level !== 3 || p.done(state)) return
    bot = 1 - bot
    hint = null
    render()
  }
  function undo() {
    if (!history.length) return
    const prev = history.pop()
    state = prev.state
    bot = prev.bot
    hint = null
    render()
  }
  $('.hint').onclick = () => {
    if (hint) {
      hint = null
      render()
      return
    }
    const route = p.plan(state, bot)
    if (!route) {
      $('.objective').textContent = txt(
        'Yol kapandı. Son hamleni geri al.',
        'Route blocked. Undo the last move.',
      )
      return
    }
    hint = route[0]
    bot = hint.bot
    render()
  }
  $('.switch-bot').onclick = swap
  $('[data-undo]').onclick = undo
  $('[data-reset]').onclick = () => load(level)
  $('.next-task button').onclick = () => {
    if (level !== 3) {
      load(level + 1)
      $('.hint').focus({ preventScroll: true })
      return
    }
    dialog.close()
    window.dispatchEvent(new Event('fleet-code'))
  }
  canvas.onclick = (e) => {
    if (p.done(state)) return
    const target = yard.hit(e)
    if (target < 0) return
    if (target === state.bots[1 - bot]) {
      swap()
      return
    }
    for (const key of Object.keys(directions)) {
      if (p.step(state, bot, key)?.bots[bot] === target) {
        move(key)
        break
      }
    }
  }
  // A move can disable the focused pad button, which moves keyboard focus
  // outside the dialog. Keep the handler live only while this game is open.
  function onKey(e) {
    if (!dialog.open || e.metaKey || e.ctrlKey || e.altKey) return
    const key = { KeyA: 'ArrowLeft', KeyD: 'ArrowRight', KeyW: 'ArrowUp', KeyS: 'ArrowDown' }[e.code] || e.key
    if (Object.hasOwn(directions, key)) {
      e.preventDefault()
      move(key)
    }
    if (e.code === 'KeyQ') swap()
    if (e.code === 'KeyR') load(level)
    if (e.code === 'KeyZ') undo()
  }
  document.addEventListener('keydown',onKey)
  $('[data-close]').onclick = () => dialog.close()
  dialog.onclose = () => {
    document.removeEventListener('keydown',onKey)
    cancelAnimationFrame(raf)
    dialog.remove()
  }
  load(records[1] ? 3 : records[0] ? 2 : 1)
}

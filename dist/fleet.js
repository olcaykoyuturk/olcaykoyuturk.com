// Axonometric diagram of the two routes. Vehicle B waits at the intersection.
export function drawFleet(frame) {
  const iso = (u, v, z = 0) => [300 + (u - v) * 56, 72 + (u + v) * 32 - z]
  const points = (corners) => corners.map((p) => iso(...p).join(',')).join(' ')
  function box(x, y, rx, ry, z, height, top, side, edge) {
    const a = x - rx,
      b = x + rx,
      c = y - ry,
      d = y + ry,
      t = z + height
    return (
      '<g stroke="#050f15" stroke-width="1.5">' +
      '<polygon fill="' +
      side +
      '" points="' +
      points([
        [a, d, z],
        [b, d, z],
        [b, d, t],
        [a, d, t],
      ]) +
      '"/>' +
      '<polygon fill="' +
      edge +
      '" points="' +
      points([
        [b, c, z],
        [b, d, z],
        [b, d, t],
        [b, c, t],
      ]) +
      '"/>' +
      '<polygon fill="' +
      top +
      '" points="' +
      points([
        [a, c, t],
        [b, c, t],
        [b, d, t],
        [a, d, t],
      ]) +
      '"/></g>'
    )
  }
  function robot(x, y, paint) {
    let parts = ''
    for (const v of [-0.24, 0.24])
      for (const u of [-0.19, 0.19]) {
        parts += box(x + u, y + v, 0.095, 0.08, 0, 12, '#36444a', '#243342', '#4c5964')
      }
    parts += box(x, y, 0.33, 0.25, 8, 14, paint, '#345355', '#52777b')
    parts += box(x - 0.1, y, 0.16, 0.19, 22, 9, '#2f4b50', '#263943', '#5d737d')
    parts += box(x - 0.15, y, 0.065, 0.065, 31, 19, paint, '#39646e', '#477779')
    parts += box(x + 0.02, y, 0.22, 0.055, 47, 7, '#d1e3ee', '#6b8d9b', '#63869a')
    parts += box(x + 0.24, y, 0.058, 0.07, 40, 14, paint, '#6b8d9b', '#baa083')
    return parts
  }
  let grid = ''
  for (let i = 0; i < 5; i++) {
    grid +=
      '<polyline fill="none" stroke="#416067" points="' +
      points([
        [i, 0],
        [i, 4],
      ]) +
      '"/><polyline fill="none" stroke="#416067" points="' +
      points([
        [0, i],
        [4, i],
      ]) +
      '"/>'
    for (let j = 0; j < 5; j++) {
      const [x, y] = iso(i, j)
      grid += '<ellipse cx="' + x + '" cy="' + y + '" rx="6" ry="3.5" fill="#192d35" stroke="#6b9eaa"/>'
    }
  }
  frame.innerHTML =
    '<svg viewBox="0 0 600 402" aria-hidden="true">' +
    '<defs><pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle r="1" cx="4" cy="4" fill="#90babc" opacity=".24"/></pattern></defs>' +
    '<rect width="600" height="402" fill="url(#dots)"/>' +
    box(2, 2, 2.35, 2.35, -12, 12, '#0b181e', '#172934', '#273844') +
    grid +
    '<g fill="none" stroke-width="3" stroke-linecap="round" stroke-dasharray="6 8">' +
    '<polyline class="route" stroke="currentColor" points="' +
    points([
      [0, 2],
      [4, 2],
      [4, 1],
    ]) +
    '"/>' +
    '<polyline class="route" stroke="#ffb467" points="' +
    points([
      [2, 0],
      [2, 4],
      [3, 4],
    ]) +
    '"/></g>' +
    box(4, 1, 0.16, 0.16, 0, 21, 'currentColor', '#31605b', '#43797c') +
    box(3, 4, 0.16, 0.16, 0, 21, '#ffb467', '#944929', '#cf723e') +
    '<g class="agv-a">' +
    robot(0, 2, 'currentColor') +
    '</g>' +
    '<g class="agv-b">' +
    robot(2, 0, '#ffb467') +
    '</g></svg>'
}

// A tiny logistics puzzle tucked into the chip. Pick up both crates, then park.
export function bootGame(txt, engine) {
  const dialog = document.createElement('dialog')
  dialog.className = 'game'
  dialog.setAttribute('aria-labelledby', 'game-title')
  const message = txt('İki küpü topla ve aracı P noktasına park et.', 'Pick up both cubes and park at P.')
  dialog.innerHTML =
    '<div class="dialogbar"><span id="game-title">CubeFleet Mini</span><button data-close aria-label="' +
    txt('Kapat', 'Close') +
    '"><svg class="icon"><use href="icons.svg#close"/></svg></button></div>' +
    '<div class="playfield"><p>' +
    message +
    '</p><div class="map" aria-hidden="true"></div><output aria-live="polite"></output><div class="dpad"></div></div>'
  document.body.append(dialog)
  const field = dialog.querySelector('.map')
  const result = dialog.querySelector('output')
  const pad = dialog.querySelector('.dpad')
  let bot, crates, steps, done
  const tiles = Array.from({ length: 25 }, () => {
    const el = document.createElement('span')
    field.append(el)
    return el
  })
  function render() {
    tiles.forEach((el, i) => {
      el.className =
        bot === i ? 'robot' : engine.fleet_wall(i) ? 'wall' : crates.has(i) ? 'crate' : i === 24 ? 'park' : ''
      el.textContent = bot === i ? '◉' : crates.has(i) ? '◆' : i === 24 ? 'P' : ''
    })
    done = crates.size === 0 && bot === 24
    result.textContent =
      (done ? txt('Teslimat tamamlandı! ', 'Delivered! ') : 2 - crates.size + '/2 · ') +
      steps +
      txt(' hamle', ' moves')
  }
  function reset() {
    bot = 0
    crates = new Set([4, 20])
    steps = 0
    render()
  }
  function move(dx, dy) {
    const next = engine.fleet_move(bot, dx, dy)
    if (done || bot === next) return
    bot = next
    steps++
    crates.delete(bot)
    render()
  }
  const controls = {
    ArrowLeft: [-1, 0, '←', txt('Sol', 'Left')],
    ArrowUp: [0, -1, '↑', txt('Yukarı', 'Up')],
    ArrowDown: [0, 1, '↓', txt('Aşağı', 'Down')],
    ArrowRight: [1, 0, '→', txt('Sağ', 'Right')],
    r: [0, 0, '↻', txt('Sıfırla', 'Reset')],
  }
  function handle(key) {
    if (key === 'r') reset()
    else move(...controls[key])
  }
  for (const [key, [, , symbol, title]] of Object.entries(controls)) {
    const button = document.createElement('button')
    button.textContent = symbol
    button.setAttribute('aria-label', title)
    button.title = title
    button.onclick = () => handle(key)
    pad.append(button)
  }
  dialog.onkeydown = (e) => {
    if (Object.hasOwn(controls, e.key)) {
      e.preventDefault()
      handle(e.key)
    }
  }
  dialog.querySelector('[data-close]').onclick = () => dialog.close()
  dialog.onclose = () => dialog.remove()
  reset()
  dialog.showModal()
}

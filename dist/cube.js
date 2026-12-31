import { orbit } from './orbit.js'
const $ = (s) => document.querySelector(s)
const all = (s) => Array.from(document.querySelectorAll(s))
const en = document.documentElement.lang === 'en'
const t = (a, b) => (en ? b : a)
const repo = 'https://github.com/olcaykoyuturk/CubeFleet/blob/8d446294f3f7d55808c84c421ff97d5df545506c/'
const stage = $('.c-stage canvas')
const showPhoto = () => {
  $('.carrier').classList.remove('loaded')
  stage.hidden = true
  $('.c-stage img').hidden = false
  $('.c-caption').textContent = t('Araç kamerası · ESP32-CAM', 'Onboard frame · ESP32-CAM')
}
stage.addEventListener('webglcontextlost', showPhoto)
import('/carrier.js')
  .then(({ carrier }) => {
    carrier(stage, en, orbit)
    $('.c-stage img').hidden = true
    $('.carrier').classList.add('loaded')
  })
  .catch(showPhoto)

function select(node) {
  const n = Number(node.dataset.unit)
  const [label, detail, file] = [
    [
      'Python · A* / YOLO11s',
      t(
        'İki kameradan gelen görüntüleri işliyorum. Bilgisayar araçların rotalarını birlikte planlıyor, kol için hedef açıları hesaplıyor.',
        'I process both video feeds on the PC, plan routes for both vehicles and calculate target joint angles.',
      ),
      'pc/agv_control.py',
    ],
    [
      'Wi-Fi · WebSocket',
      t(
        'Sunucu erişim noktasını kuruyor. Bilgisayardan gelen komutları ilgili araca iletiyor ve araçların durum mesajlarını geri taşıyor.',
        'The server hosts the access point, forwards commands to the selected robot and relays its status back to the PC.',
      ),
      'firmware/server/server.ino',
    ],
    ...[1, 2].map((k) => [
      'AGV ' + k + ' · QTR-8A / RFID',
      t(
        'Çizgi sensörünün ölçümü PID denetleyicisini besliyor. RFID kartı aracın hangi kavşakta olduğunu bildiriyor. Sonar yankısını kesmede ölçüyorum.',
        'Line measurements feed the PID controller. RFID tags identify junctions. An interrupt measures sonar echo duration.',
      ),
      'firmware/agv' + (k === 2 ? '2' : '') + '/navigation.ino',
    ]),
    ...[1, 2].map((k) => [
      'CAM ' + k + ' · HTTP / MJPEG',
      t(
        'Kolun üzerindeki kameradan görüntü alıyorum. Bu kart aynı zamanda dört servoyu ve elektromıknatısı yönetip tutuşu izliyor.',
        'The wrist camera streams frames to the PC. The same board drives four servos and the electromagnet, and checks the grip sensor.',
      ),
      'firmware/camera' + (k === 2 ? '2' : '') + '/arm.ino',
    ]),
  ][n]
  for (const b of all('.wiring button')) b.setAttribute('aria-pressed', String(b === node))
  for (const path of all('[data-wire]'))
    path.classList.toggle('lit', path.dataset.wire.split(' ').includes(String(n)))
  $('.topology .c-readout b').textContent = label
  $('.topology .c-readout p').textContent = detail
  const link = $('.topology .read')
  link.href = repo + file
  link.textContent = file.split('/').pop() + ' ↗'
}
for (const node of all('.wiring button')) node.onclick = () => select(node)
select($('.wiring button'))

// CubeFleet pc/waypoints.json, 2026-06-13. Edge weights are 30 cm in both directions.
const ids = 'ABCDEFGHIJKL',
  edges = ['AB', 'BC', 'CD', 'AE', 'CG', 'EF', 'FG', 'GH', 'FJ', 'IJ', 'JK', 'KL']
const point = (id) => [(ids.indexOf(id) % 4) * 100, Math.floor(ids.indexOf(id) / 4) * 100]
const neighbours = (id) => edges.filter((e) => e.includes(id)).map((e) => e.replace(id, ''))
const blocked = new Set()
function plan() {
  const cost = { A: 0 },
    open = ['A'],
    prev = {}
  const estimate = (id) => {
    const [x, y] = point(id)
    return cost[id] + Math.hypot(200 - x, 100 - y) * 0.3
  }
  while (open.length) {
    open.sort((a, b) => estimate(a) - estimate(b))
    const id = open.shift()
    if (id === 'G') {
      const path = [id]
      while (prev[path[0]]) path.unshift(prev[path[0]])
      return path
    }
    for (const dest of neighbours(id)) {
      const next = cost[id] + 30
      if (blocked.has(dest) || next >= (cost[dest] ?? Infinity)) continue
      cost[dest] = next
      prev[dest] = id
      if (!open.includes(dest)) open.push(dest)
    }
  }
  return []
}
const board = $('#network'),
  svg = board.querySelector('svg')
function route() {
  const path = plan()
  const d = path.length ? 'M' + path.map(point).join(' L') : ''
  const base = edges.map(([a, b]) => 'M' + point(a) + ' L' + point(b)).join(' ')
  svg.innerHTML =
    '<path d="' +
    base +
    '"/>' +
    (d ? '<path class="planned" d="' + d + '"/><path class="packet" d="' + d + '"/>' : '')
  for (const b of board.querySelectorAll('button')) {
    const id = b.textContent
    b.classList.toggle('through', path.includes(id))
    if (!b.disabled) b.setAttribute('aria-pressed', String(blocked.has(id)))
  }
  $('#route-path').textContent = path.length
    ? path.join(' → ') + '  ·  ' + (path.length - 1) * 30 + ' cm'
    : t('Rota yok · Bekle', 'No route · Wait')
  $('#route-hint').textContent = path.length
    ? t('Kapalı noktalar', 'Blocked nodes') + '  ' + ([...blocked].join(', ') || '—')
    : t(
        'Aracı yerinde tut. Devam etmek için B ve C ya da E ve F üzerinden bir yol aç.',
        'Hold position. Open B and C or E and F to continue.',
      )
}
for (const id of ids) {
  const [x, y] = point(id)
  const b = document.createElement('button')
  b.style.left = x / 3 + '%'
  b.style.top = y / 2 + '%'
  b.textContent = id
  b.disabled = 'AG'.includes(id)
  b.setAttribute(
    'aria-label',
    id +
      ' ' +
      (id === 'A'
        ? t('başlangıç', 'start')
        : id === 'G'
          ? t('hedef', 'target')
          : t('yolu kapat', 'block node')),
  )
  b.onclick = () => {
    blocked.has(id) ? blocked.delete(id) : blocked.add(id)
    route()
  }
  board.append(b)
}
$('#route-reset').onclick = () => {
  blocked.clear()
  route()
}
route()
const frames = [
  [7, '20260605_021030_001', t('Karşı araç ve sonar modülü', 'The other vehicle and its sonar module')],
  [8, '20260605_021140_015', t('Yandan görünüm ve tekerlek yuvası', 'Side view and wheel mount')],
  [15, '20260605_021953_113', t('Çizgi üzerindeki ikinci araç', 'Second vehicle on the line')],
  [2, '20260524_012535_029', t('Aynı karede iki küp', 'Two cubes in one frame')],
  [13, '20260605_021732_085', t('Küpün taban noktası', 'Base of the cube'), [0.49, 0.585]],
  [14, '20260605_021842_099', t('Yansıma ve yakın plan', 'Glare at close range')],
]
for (const [i, filename, caption, mark] of frames) {
  const shot = document.createElement('button'),
    img = new Image()
  img.src = '/cube/frame-' + i + '.jpg'
  img.alt = caption
  shot.append(img)
  $('.film').append(shot)
  shot.onclick = () => {
    for (const el of all('.film button')) el.setAttribute('aria-pressed', String(el === shot))
    $('#feed img').src = img.src
    $('#feed img').alt = caption
    const reticle = $('#feed i')
    reticle.hidden = !mark
    if (mark) {
      reticle.style.left = 100 * mark[0] + '%'
      reticle.style.top = 100 * mark[1] + '%'
    }
    $('#capture-label').textContent =
      'ESP32-CAM  ·  ' + caption + (mark ? t(' (temsili işaret)', ' (illustrative marker)') : '')
    $('#raw-frame').href = repo + 'dataset/cube_' + filename + '.jpg'
  }
}
$('.film button').click()
let split = true
function timing() {
  for (const b of all('[data-split]'))
    b.setAttribute('aria-pressed', String(Boolean(+b.dataset.split) === split))
  const lag = $('#lag').valueAsNumber
  $('#delay').textContent = lag + ' ms'
  const [video, servo] = all('.lanes div')
  video.innerHTML = '<i style="width:' + lag / 1.6 + '%"></i>'
  const first = split ? 20 : Math.max(20, lag)
  servo.replaceChildren()
  for (let i = first; i < 160; i += 20) {
    const pulse = document.createElement('i')
    pulse.style.left = i / 1.6 + '%'
    servo.append(pulse)
  }
  $('#timing').textContent =
    t('İlk servo güncellemesi ', 'First servo update at ') +
    first +
    t('. milisaniyede. ', ' ms. ') +
    (first === 20
      ? t('Gönderim bekletmiyor.', 'Transfer does not delay the update.')
      : t('Gecikme ', 'Delayed by ') + (first - 20) + ' ms.')
}
for (const b of all('[data-split]'))
  b.onclick = () => {
    split = !!+b.dataset.split
    timing()
  }
$('#lag').oninput = timing
timing()

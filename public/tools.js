import { solveArm } from './kinematics.js'
export function startLab(txt, copy, lab, visualize) {
  const $ = (s) => document.querySelector('#tools ' + s)
  const choices = [...document.querySelectorAll('.choose button')]
  const val = (id) => Number($('#' + id).value)
  const number = (v, decimals = 3) =>
    new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: decimals }).format(v)
  const error = $('.error')
  let mission = false
  const goal = document.createElement('p')
  const surprise = document.createElement('div')
  surprise.className = 'secret-word'
  surprise.hidden = true
  surprise.innerHTML = '<span></span><i aria-hidden="true"></i>'
  $('#bits').append(surprise)
  goal.className = 'target-byte'
  goal.hidden = true
  $('#bits').append(goal)
  const buttons = Array.from({ length: 16 }, (_, i) => {
    const b = document.createElement('button')
    b.setAttribute('aria-label', 'Bit ' + (15 - i))
    b.title = 'Bit ' + (15 - i)
    b.onclick = () => {
      if (!lab) return
      const value = $('#register').checkValidity() ? val('register') : 0
      $('#register').value = lab.flip_bit(value, 15 - i)
      syncHex()
      render()
    }
    $('.switches').append(b)
    return b
  })
  function arm() {
    const point = solveArm(val('target-x'), val('target-y'), $('#elbow').checked)
    const deg = (r) => number((r * 180) / Math.PI, 1) + '°'
    $('#x-label').value = point.x + ' mm'
    $('#y-label').value = point.y + ' mm'
    $('#angles').value = point.reachable
      ? 'θ₁ ' + deg(point.q1) + '  ·  θ₂ ' + deg(point.q2)
      : txt('Hedef erişim dışında', 'Target outside reach')
    $('#reach').textContent =
      txt('Uzaklık ', 'Distance ') +
      number(point.length, 1) +
      ' mm  ·  ' +
      txt('Erişim 30–210 mm', 'Reach 30–210 mm')
    visualize({ kind: 'arm', ...point })
  }
  function uart() {
    const byte = parseInt($('#data').value, 16)
    const levels = Array.from({ length: 10 }, (_, i) => lab.uart_level(byte, i))
    const parity = $('#parity').value
    const stops = val('stops')
    if (parity !== 'N') levels.splice(9, 0, lab.parity_bit(byte, Number(parity === 'O')))
    if (stops === 2) levels.push(1)
    const format = '8' + parity + stops
    const ms = (lab.uart_time(val('baud'), val('count')) * levels.length) / 10
    $('#duration').value =
      format +
      '  ·  ' +
      (ms < 1 ? number(ms * 1000, 4) + ' µs' : number(ms) + ' ms') +
      '  /  ' +
      number(val('count') * levels.length) +
      ' bit'
    let d = 'M0 12H20'
    let labels = ''
    levels.forEach((level, i) => {
      const label = i === 0 ? 'S' : i <= 8 ? level : i === 9 && parity !== 'N' ? 'P' : 'T'
      const pitch = 460 / levels.length
      d += 'V' + (level ? 12 : 48) + 'h' + pitch
      labels += '<text x="' + (20 + (i + 0.5) * pitch) + '" y="78">' + label + '</text>'
    })
    visualize({ kind: 'uart', levels, format, baud: val('baud') })
    $('#trace').innerHTML =
      '<path d="' +
      d +
      'H500" fill="none" stroke="currentColor" stroke-width="2"/><g fill="currentColor" text-anchor="middle" font-size="14" font-family="mono, monospace">' +
      labels +
      '</g>'
    $('#trace').setAttribute('aria-label', format + ' ' + levels.join(' '))
  }
  function adc() {
    const n = val('resolution'),
      ref = val('vref'),
      input = val('vin')
    const code = lab.adc_code(n, ref, input)
    $('#code').value =
      code +
      ' / ' +
      (2 ** n - 1) +
      '  ·  ' +
      number(lab.adc_volts(n, ref, code), 6) +
      ' V' +
      (input > ref ? '  (' + txt('üst sınır', 'clipped') + ')' : '')
    $('#volts').max = 2 ** n - 1
    $('#volts').value = code
    $('#sweep').value = Math.min(1000, (1000 * input) / ref)
    $('#step-size').textContent =
      txt('Kod başına ', 'Per code ') + number((ref * 1000) / (2 ** n - 1), 4) + ' mV'
    visualize({ kind: 'adc', code, ratio: Math.min(1, input / ref), resolution: n, ref, input })
  }
  function syncHex() {
    if ($('#register').checkValidity())
      $('#hex-input').value = val('register').toString(16).padStart(4, '0').toUpperCase()
  }
  function bits() {
    const value = val('register')
    const decimal = lab.packed_decimal(value)
    const hexByte = (v) => v.toString(16).padStart(2, '0').toUpperCase()
    $('#bytes').textContent =
      'MSB  ' +
      hexByte(value >> 8) +
      '   ·   LSB  ' +
      hexByte(value & 255) +
      '   ·   INT16  ' +
      (value > 32767 ? value - 65536 : value)
    visualize({ kind: 'bits', value })
    $('#bcd-value').value = 'BCD · ' + (decimal < 0 ? txt('Geçersiz basamak', 'Invalid digit') : decimal)
    $('#hex').value = '0x' + value.toString(16).toUpperCase().padStart(4, '0')
    const match = value === 0x4f4b
    surprise.hidden = ![0xcafe, 0xface].includes(value)
    if (!surprise.hidden) {
      const coffee = value === 0xcafe
      surprise.dataset.art = coffee ? 'coffee' : 'face'
      surprise.firstElementChild.textContent = coffee
        ? txt('0xCAFE · Kahve molası', '0xCAFE · Coffee break')
        : txt('0xFACE · Seni gördüm', '0xFACE · I see you')
    }
    if (match) window.dispatchEvent(new Event('aurora'))
    goal.hidden = !mission && !match
    if (match) {
      mission = false
      goal.textContent = txt(
        '0x4F 0x4B → OK. Aurora temasını görünüm menüsünde bulabilirsin.',
        '0x4F 0x4B → OK. Find Aurora in the appearance menu.',
      )
    } else if (mission) {
      const hi = value >> 8 === 0x4f ? '✓' : '·',
        lo = (value & 255) === 0x4b ? '✓' : '·'
      goal.textContent =
        txt('Bitleri değiştir. Sol bayt 4F ', 'Toggle the bits. Left byte 4F ') +
        hi +
        txt(' sağ bayt 4B ', ' right byte 4B ') +
        lo
    }
    buttons.forEach((b, i) => {
      const high = !!(value & (1 << (15 - i)))
      b.textContent = high ? '1' : '0'
      b.setAttribute('aria-pressed', high)
    })
  }
  function render() {
    const panel = $('.tool:not([hidden])')
    const invalid = panel.querySelector(':focus:invalid') || panel.querySelector(':invalid')
    panel
      .querySelectorAll('output,#trace,meter,.switches,.metric')
      .forEach((item) => item.toggleAttribute('hidden', !!invalid))
    $('[data-copy-bit]').disabled = !!invalid
    if (!lab) return
    if (invalid) {
      visualize(null)
      surprise.hidden = goal.hidden = true
      const name = invalid.parentNode.firstChild.textContent
      error.textContent =
        name +
        ' — ' +
        (invalid.id === 'hex-input'
          ? txt('1–4 HEX basamağı girin.', 'Enter 1–4 HEX digits.')
          : invalid.id === 'data'
            ? txt('00 ile FF arası HEX girin.', 'Enter a HEX byte from 00 to FF.')
            : txt('Geçerli aralık ', 'Valid range ') +
              invalid.min +
              ' – ' +
              invalid.max +
              (invalid.step === 'any' ? '' : txt(' (tam sayı)', ' (integer)')))
      return
    }
    error.textContent = ''
    ;({ arm, uart, adc, bits })[panel.id]()
  }
  $('.lab').oninput = (e) => {
    if (e.target.id === 'sweep' && $('#vref').checkValidity())
      $('#vin').value = Number(((val('sweep') * val('vref')) / 1000).toPrecision(9))
    if (e.target.id === 'register') {
      if (e.target.checkValidity()) syncHex()
      else $('#hex-input').value = ''
    }
    if (e.target.id === 'hex-input' && e.target.checkValidity())
      $('#register').value = parseInt(e.target.value, 16)
    render()
  }
  $('[data-copy-bit]').onclick = () => copy($('#hex').value)
  $('#reset-tool').onclick = () => {
    const panel = $('.tool:not([hidden])')
    for (const el of panel.querySelectorAll('input,select')) {
      if (el.tagName === 'SELECT')
        el.selectedIndex = Math.max(
          0,
          [...el.options].findIndex((o) => o.defaultSelected),
        )
      else if (el.type === 'checkbox') el.checked = el.defaultChecked
      else el.value = el.defaultValue
    }
    render()
  }
  const links = { arm: 'kol', uart: 'uart', bits: 'bcd', adc: 'adc' }
  function select() {
    const page = location.hash.slice(1)
    const example = page === 'bcd-42'
    mission = page === 'mission'
    const chosen = mission || example ? 'bits' : Object.hasOwn(links, page) ? page : 'arm'
    if (mission || example) {
      $('#register').value = example ? 66 : 0
      syncHex()
    }
    for (const b of choices) {
      const id = b.getAttribute('aria-controls')
      b.setAttribute('aria-pressed', id === chosen)
      $('#' + id).hidden = id !== chosen
    }
    $('#learn').href = '/blog/' + links[chosen] + txt('', '-en') + '.html'
    document.querySelector('.lang').hash = location.hash
    document.querySelector('.bench').dataset.tool = chosen
    render()
  }
  for (const b of choices)
    b.onclick = () => {
      const tag = '#' + b.getAttribute('aria-controls')
      if (location.hash !== tag) history.pushState(null, '', tag)
      select()
    }
  window.addEventListener('hashchange', select)
  select()
}

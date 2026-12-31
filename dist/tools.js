export async function startLab(txt, copy) {
  const $ = (s) => document.querySelector('#tools ' + s)
  const choices = [...document.querySelectorAll('.choose button')]
  const val = (id) => Number($('#' + id).value)
  const number = (v, decimals = 3) =>
    new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: decimals }).format(v)
  const error = $('.error')
  let lab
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
  window.addEventListener('fleet-code', () => {
    mission = true
    $('#register').value = 0
    $('#bcd-42').click()
    history.pushState(null, '', '#tools')
    $('.lab').scrollIntoView({ block: 'center' })
    $('#register').focus({ preventScroll: true })
  })
  const buttons = Array.from({ length: 16 }, (_, i) => {
    const b = document.createElement('button')
    b.setAttribute('aria-label', 'Bit ' + (15 - i))
    b.title = 'Bit ' + (15 - i)
    b.onclick = () => {
      if (!lab) return
      const value = $('#register').checkValidity() ? val('register') : 0
      $('#register').value = lab.flip_bit(value, 15 - i)
      render()
    }
    $('.switches').append(b)
    return b
  })
  function uart() {
    const byte = parseInt($('#data').value, 16)
    const levels = Array.from({ length: 10 }, (_, i) => lab.uart_level(byte, i))
    const ms = lab.uart_time(val('baud'), val('count'))
    $('#duration').value =
      (ms < 1 ? number(ms * 1000, 4) + ' µs' : number(ms) + ' ms') +
      '  /  ' +
      number(val('count') * 10) +
      ' bit'
    let d = 'M0 12H20'
    let labels = ''
    levels.forEach((level, i) => {
      d += 'V' + (level ? 12 : 48) + 'h46'
      const label = i === 0 ? 'Start' : i === 9 ? 'Stop' : level
      labels += '<text x="' + (43 + 46 * i) + '" y="78">' + label + '</text>'
    })
    $('#trace').innerHTML =
      '<path d="' +
      d +
      'H500" fill="none" stroke="currentColor" stroke-width="2"/><g fill="currentColor" text-anchor="middle" font-size="14" font-family="mono, monospace">' +
      labels +
      '</g>'
    $('#trace').setAttribute('aria-label', '8N1 ' + levels.join(' '))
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
  }
  function bits() {
    const value = val('register')
    const decimal = lab.packed_decimal(value)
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
    const invalid = panel.querySelector(':invalid')
    panel
      .querySelectorAll('output,svg,meter,.switches')
      .forEach((item) => item.toggleAttribute('hidden', !!invalid))
    $('[data-copy-bit]').disabled = !!invalid
    if (!lab) return
    if (invalid) {
      surprise.hidden = true
      const name = invalid.parentNode.firstChild.textContent
      error.textContent =
        name +
        ' — ' +
        (invalid.id === 'data'
          ? txt('00 ile FF arası HEX girin.', 'Enter a HEX byte from 00 to FF.')
          : txt('Geçerli aralık ', 'Valid range ') +
            invalid.min +
            ' – ' +
            invalid.max +
            (invalid.step === 'any' ? '' : txt(' (tam sayı)', ' (integer)')))
      return
    }
    error.textContent = ''
    ;({ uart, adc, bits })[panel.id]()
  }
  $('.lab').oninput = render
  $('[data-copy-bit]').onclick = () => copy($('#hex').value)
  choices.forEach(
    (button) =>
      (button.onclick = () => {
        for (const b of choices) {
          b.setAttribute('aria-pressed', b === button)
          $('#' + b.getAttribute('aria-controls')).hidden = b !== button
        }
        render()
      }),
  )
  function bcdExample() {
    if (location.hash !== '#bcd-42') return
    mission = false
    $('#register').value = 66
    $('#bcd-42').click()
    $('.lab').scrollIntoView({ block: 'start' })
    $('#register').focus({ preventScroll: true })
  }
  window.addEventListener('hashchange', bcdExample)
  try {
    const response = await fetch('lab.wasm')
    if (!response.ok) throw Error()
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
    lab = instance.exports
    lab.__wasm_call_ctors?.()
    bcdExample()
    render()
    return lab
  } catch {
    error.textContent = txt(
      'Araç modülü yüklenemedi. Bağlantını kontrol edip sayfayı yenile.',
      'Could not load the tools. Check your connection and reload the page.',
    )
  }
}

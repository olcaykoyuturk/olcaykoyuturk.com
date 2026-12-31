const en = document.documentElement.lang === 'en'
const t = (tr, eng) => (en ? eng : tr)
const ok = en ? '/ok/en/' : '/ok/'
const cube = en ? '/cubefleet/en/' : '/cubefleet/'
const term = document.createElement('dialog')
term.id = 'dev-console'
term.setAttribute('aria-label', t('Geliştirici konsolu', 'Developer console'))
term.innerHTML =
  '<div class="port">OK / UART &nbsp;·&nbsp; 115200 8N1 <button type="button">×</button></div><div class="lines" role="log" tabindex="0"></div><form><label for="uart-in">ok &gt;</label><input id="uart-in" type="text" maxlength="80" autofocus spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="send"></form><div class="macros"></div>'
const close = term.querySelector('.port button')
close.setAttribute('aria-label', t('Kapat', 'Close'))
close.onclick = () => term.close()
const input = term.querySelector('input'),
  lines = term.querySelector('.lines')
const history = []
let position = 0,
  stage = 0
try {
  stage = JSON.parse(localStorage.getItem('ok.progress'))?.signal
    ? 2
    : localStorage.getItem('ok.trace') === '1'
      ? 1
      : 0
} catch {}
function line(text, tag = '', url = '') {
  const row = document.createElement(url ? 'a' : 'div')
  if (url) row.href = url
  row.className = tag
  row.textContent = text
  lines.append(row)
  if (lines.childElementCount > 90) lines.firstChild.remove()
  lines.scrollTop = lines.scrollHeight
}
function trace() {
  if (stage === 2)
    return line(t('Sinyal çözüldü · Fosfor izi →', 'Signal decoded · Afterimage →'), 'ok', ok + '#goals')
  if (!stage) {
    line('RX  0x4F  0x4B  0x2B   [ASCII]', 'ok')
    line(
      t(
        'Üç baytı metne çevir. Sonra unlock ve cevabını yaz.',
        'Decode the three bytes. Type unlock followed by the text.',
      ),
    )
  } else {
    line('RX  A → G   /   B ×   /   90 cm', 'ok')
    line(
      t(
        'B kapalı. En kısa rotayı dört harfle yaz. Örnek komut  unlock ABCD',
        'B is blocked. Send four letters for the shortest route. Example command  unlock ABCD',
      ),
    )
    line(t('CubeFleet haritasını aç →', 'Open CubeFleet map →'), 'ok', cube + '#track')
  }
}
function unlock(value) {
  if (stage === 2) return trace()
  if (value !== (stage ? 'AEFG' : 'OK+')) {
    line(t('Paket reddedildi. trace ile ipucunu al.', 'Packet rejected. Type trace for a hint.'), 'warn')
    return
  }
  stage++
  try {
    if (stage === 1) localStorage.setItem('ok.trace', '1')
    else {
      const progress = JSON.parse(localStorage.getItem('ok.progress')) || {}
      localStorage.setItem('ok.progress', JSON.stringify({ ...progress, signal: true }))
    }
  } catch {}
  if (stage === 2) window.dispatchEvent(new Event('signal'))
  line('ACK ' + stage + '/2', 'ok')
  trace()
}
function run(raw) {
  const cmd = raw.trim()
  if (!cmd) return
  line('ok > ' + cmd, 'ok')
  if (history.at(-1) !== cmd) history.push(cmd)
  if (history.length > 30) history.shift()
  position = history.length
  input.value = ''
  const [key, ...args] = cmd.toLowerCase().split(/\s+/)
  switch (key) {
    case 'help':
      line('whoami  ·  diagnostics  ·  clear  ·  exit')
      line(
        t(
          'trace   Sinyali oku\nunlock  Çözümü gönder',
          'trace   Read the signal\nunlock  Send your solution',
        ),
      )
      line('open cube  ·  open frequency  ·  open zen')
      break
    case 'whoami':
      line('Olcay Koyutürk  /  ' + t('Gömülü yazılım mühendisi', 'Embedded software engineer'))
      line('C/C++  ·  FreeRTOS  ·  ESP32  ·  Blood + Wasm')
      break
    case 'diagnostics': {
      const space = document.querySelector('#space')
      const d = document.documentElement.dataset
      line(
        [
          location.pathname,
          'viewport  ' + innerWidth + ' × ' + innerHeight + '  @' + devicePixelRatio,
          'theme     ' + d.theme,
          'motion    ' + d.motion,
          'canvas    ' + document.querySelectorAll('canvas').length,
          'signal    ' + stage + '/2',
        ].join('\n'),
      )
      if (space)
        line(
          'renderer  ' + space.dataset.renderer + '  /  ' + document.querySelector('#scene-name').textContent,
        )
      break
    }
    case 'trace':
      trace()
      break
    case 'unlock':
      unlock(args.join('').toUpperCase().replace(/[→>-]/g, ''))
      break
    case 'open': {
      const dest = new Map([
        ['cube', cube],
        ['frequency', ok + '#frequency'],
        ['zen', ok + '#zen'],
      ]).get(args[0])
      if (!dest) {
        line('open cube | frequency | zen')
        break
      }
      term.close()
      if (new URL(dest, location.href).href === location.href) window.dispatchEvent(new Event('hashchange'))
      else location.assign(dest)
      break
    }
    case 'clear':
      lines.replaceChildren()
      break
    case 'exit':
      term.close()
      break
    default:
      line(t('Bilinmeyen komut. help ile listele.', 'Unknown command. Type help for commands.'), 'warn')
  }
}
term.querySelector('form').onsubmit = (e) => {
  e.preventDefault()
  run(input.value)
}
for (const key of ['help', 'trace', 'whoami', 'diagnostics']) {
  const b = document.createElement('button')
  b.textContent = key
  b.onclick = () => {
    run(key)
    input.focus()
  }
  term.querySelector('.macros').append(b)
}
input.onkeydown = (e) => {
  if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault()
  position = Math.max(0, Math.min(history.length, position + (e.key === 'ArrowUp' ? -1 : 1)))
  input.value = history[position] || ''
}
term.addEventListener('click', (e) => {
  if (e.target.closest('a')) term.close()
})
line(t('Port açık. Komutlar için help yaz.', 'Port open. Type help for commands.'), 'ok')
line('RX  3 bytes   ·   trace')
const style = document.createElement('style')
style.textContent = `
#dev-console{width:min(92vw,620px);max-height:86dvh;--pad:clamp(12px,3vw,24px);background:#091014;color:#dce8ec;font:14px/1.65 Consolas,monospace;border-color:#2a4747}
#dev-console .port,#dev-console form,#dev-console .macros{display:flex;align-items:center;gap:12px;padding:10px var(--pad);color:var(--accent)}
#dev-console .port{justify-content:space-between;border-bottom:1px solid #203239;letter-spacing:.05em;font-size:12px}
#dev-console button{font:inherit;color:inherit}
#dev-console .port button{font-size:21px;width:36px}
#dev-console .lines{padding:var(--pad);height:min(33dvh,262px);overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;scrollbar-width:thin}
#dev-console .ok{color:var(--accent);display:block}
#dev-console a{text-decoration:underline}
#dev-console .warn{color:#ffb885}
#dev-console form{border-top:1px solid #203239;background:#101c21}
#dev-console input{min-width:0;flex:1;border:0;background:none;font:16px/2 monospace;color:white;outline:none;caret-color:var(--accent)}
#dev-console form:focus-within{box-shadow:inset 2px 0 var(--accent)}
#dev-console .macros{color:#a3b6c1;flex-wrap:wrap;gap:0 14px;font-size:12px}
#dev-console .macros button{height:36px}
#dev-console button:hover{color:white}
`
document.head.append(style)
export function openConsole() {
  window.dispatchEvent(new Event('console-open'))
  ;(document.fullscreenElement || document.body).append(term)
  term.showModal()
  lines.scrollTop = lines.scrollHeight
  input.focus()
}

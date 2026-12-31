import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { dispatch } from '../public/fleet.js'
import { puzzle } from '../public/missions.js'
import { carousel } from '../public/carousel.js'
import { route, overlap } from '../public/transit.js'
import { readFileSync } from 'node:fs'

// Simulate regular, slow and high refresh rates with no wall-clock timers.
for (const fps of [16, 30, 60, 120]) {
  const tour = carousel()
  const state = tour.state
  const play = (seconds, held = false) => {
    for (let i = 0; i < Math.round(fps * seconds); i++) tour.tick(1 / fps, held)
  }
  play(7.8)
  play(8, true)
  assert.equal(state.phase, 'show')
  tour.react()
  tour.step(1)
  tour.step(1)
  play(3.8)
  assert.equal(state.index, 0)
  assert.equal(state.phase, 'show')
  play(0.5)
  assert.equal(state.phase, 'leave')
  tour.select(3)
  tour.react()
  play(0.92)
  assert.equal(state.index, 3)
  assert.equal(state.phase, 'enter')
  tour.step(-1)
  play(2)
  assert.equal(state.index, 3)
  play(4)
  assert.equal(state.index, 2)
  state.paused = true
  play(60)
  assert.equal(state.index, 2)
  state.paused = false
  for (const next of [3, 0, 1, 2]) {
    for (let i = 0; i < fps * 14 && state.index !== next; i++) tour.tick(1 / fps)
    assert.equal(state.index, next)
  }
  tour.select(0)
  tour.reset()
  assert.equal(state.departing, null)
  assert.equal(state.motion, null)
  assert.equal(state.phase, 'show')
}

for (const direction of [-1, 1]) {
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < 4; b++) {
      const out = route(a, direction, false),
        enter = route(b, direction, true)
      const shared = overlap(out, enter)
      assert.ok(Math.abs(out.sample(out.duration).travel) > 3.2)
      assert.ok(Math.abs(enter.sample(enter.duration).travel) < 1e-6)
      for (let i = 0; i <= 100; i++) {
        const dt = (shared * i) / 100
        const x = out.sample(out.duration - shared + dt).travel
        const y = enter.sample(dt).travel
        assert.ok((y - x) * direction > out.radius + enter.radius, 'Crossing robots overlap')
      }
    }
}

// Test both crossing priorities, including the loaded return leg.
for (const order of [0, 1]) {
  for (let tick = 0; tick < 2160; tick++) {
    const {
      vehicles: [a, b],
      owner,
    } = dispatch(tick / 100, order)
    for (const r of [a, b]) {
      if (Math.abs(r.pos - 2) <= 0.92) assert.equal(owner, r.axis, 'Unreserved crossing')
      if (r.waiting) assert.notEqual(owner, r.axis)
      // Magnet remains within the combined reach of the two arm segments.
      assert.ok(Math.hypot(r.reach, 0.052 + (r.lift - 1) / 67) <= 0.986)
      if (tick > 0) {
        const prev = dispatch((tick - 1) / 100, order).vehicles[r.axis]
        const load = (car) =>
          car.cargo
            ? [
                car.pos + car.reach * Math.cos(car.angle - (car.axis * Math.PI) / 2),
                car.reach * Math.sin(car.angle - (car.axis * Math.PI) / 2),
                (car.lift - 1) / 67,
              ]
            : [car.dock, 0, 0]
        const before = load(prev)
        const distance = Math.hypot(...load(r).map((x, i) => x - before[i]))
        assert.ok(distance < 0.06, 'Cargo jumps on pickup, release or return')
      }
    }
    assert.ok(Math.hypot(a.u - b.u, a.v - b.v) > 0.92, 'Both vehicles in the intersection')
    assert.ok(a.cargo === b.cargo || a.done || b.done)
  }
}
const { instance } = await WebAssembly.instantiate(readFileSync('dist/lab.wasm'))
instance.exports.__wasm_call_ctors?.()
const wasm = instance.exports,
  count = 12800 * 12
const ptr = wasm.blood_alloc(count * 4, 16)
assert.ok(ptr)
const points = new Float32Array(wasm.memory.buffer, ptr, count)
points.fill(0)
for (let i = 8; i < count; i += 12) points[i] = (i % 133) / 133
for (let f = 0; f < 48; f++)
  wasm.plasma(ptr, count, f / 30, 1 / 30, 0.1, 0, f % 4, 0, 3, 1, 0.85, 0.5, 0.2, 0.5)
assert.ok(points.every(Number.isFinite))
assert.notEqual(points[0], 0)
wasm.blood_free(ptr, count * 4)
const plans = [1, 2, 3].map((n) => {
  const rules = puzzle(n, instance.exports)
  return rules.plan(rules.initial)
})
assert.deepEqual(
  plans.map((path) => path.length),
  [18, 18, 16],
)

process.env.PORT = '0'
const { server } = await import('./serve.mjs')
if (!server.listening) await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const failures = []
mkdirSync('output', { recursive: true })
try {
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  page.setDefaultTimeout(5000)
  page.on('pageerror', (err) => failures.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.url())
  })
  const snap = (name) => page.screenshot({ path: 'output/' + name + '.png' })
  const click = (selector) => page.locator(selector).click()
  const text = (selector) => page.locator(selector).textContent()
  const headerLayout = () =>
    page.locator('header .bar').evaluate((el) =>
      [...el.querySelectorAll('.logo,nav a,.lang,.theme,.contact,#menu')].map((item) => {
        const { x, y, width, height } = item.getBoundingClientRect()
        return [x, y, width, height].map(Math.round)
      }),
    )
  async function checkHeader(section, expected) {
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await text('nav a[aria-current]'), section)
    assert.deepEqual(await headerLayout(), expected)
    assert.equal(await page.locator('header #settings [data-color][aria-pressed=true]').count(), 1)
  }
  for (const [width, height] of [
    [320, 640],
    [375, 812],
    [430, 932],
    [600, 820],
    [741, 830],
    [768, 1024],
    [912, 740],
    [921, 780],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto(url + (width % 2 ? 'en.html' : ''))
    await page.evaluate(() => document.fonts.ready)
    const issues = await page.evaluate(() => {
      const problems = []
      if (document.documentElement.scrollWidth > innerWidth) problems.push('document too wide')
      for (const el of document.querySelectorAll(
        '.buttons,.lab,.bar,.project-row,.email,.place,.intro,.job,.baseline',
      )) {
        if (el.scrollWidth > el.clientWidth + 1) problems.push(el.className)
      }
      const name = document.querySelector('h1').getBoundingClientRect()
      const robot = document.querySelector('#quadruped').getBoundingClientRect()
      const picker = document.querySelector('.machines').getBoundingClientRect()
      if (picker.left < 0 || picker.right > innerWidth) problems.push('picker outside screen')
      if (innerWidth <= 740 && picker.bottom > document.querySelector('.intro').getBoundingClientRect().top)
        problems.push('picker overlaps text')
      if (innerWidth > 740 && robot.left + robot.width * 0.07 < name.right) problems.push('name vs robot')
      return problems
    })
    if (issues.length) failures.push([width, ...issues])
    if ([320, 768, 1440].includes(width)) await snap('size-' + width)
  }
  await page.setViewportSize({ width: 1366, height: 820 })
  await page.goto(url)
  assert.equal(await page.locator('.lab').count(), 0)
  assert.equal(await page.locator('#contact #ripple canvas').count(), 1)
  assert.equal(await page.locator('#experience #ripple').count(), 0)
  await page.waitForSelector('.signal-path .node.passed')
  assert.equal(await page.locator('.signal-path .node').count(), 3)
  assert.equal(await page.locator('.signal-path .beam').isVisible(), false)
  assert.equal(await page.locator('[data-post],#blog').count(), 0)
  const robot = page.locator('#quadruped')
  for (const n of [1, 2, 3, 0]) {
    await click('.machines [data-unit="' + n + '"]')
    assert.equal(await robot.getAttribute('data-unit'), String(n))
    assert.equal(await page.locator('.machines [aria-pressed=true]').getAttribute('data-unit'), String(n))
  }
  await page.keyboard.press('ArrowLeft')
  assert.equal(await robot.getAttribute('data-unit'), '3')
  await page.keyboard.press('ArrowRight')
  assert.equal(await robot.getAttribute('data-unit'), '0')
  await click('#scope')
  assert.equal(await page.locator('#scope').getAttribute('aria-pressed'), 'true')
  await robot.click({ clickCount: 3 })
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await click('.fleet-map')
  assert.equal(await page.locator('dialog[open]').count(), 0)
  const scene = page.locator('.fleet-map')
  const zoom = page.locator('.zoom-value')
  await scene.press('ArrowLeft')
  await scene.press('+')
  assert.equal(await zoom.textContent(), '120%')
  await scene.press('Home')
  assert.equal(await zoom.textContent(), '100%')
  await scene.hover()
  await page.mouse.wheel(0, -110)
  await page.waitForFunction(() => document.querySelector('.zoom-value').textContent !== '100%')
  await click('.view-reset')
  assert.equal(await zoom.textContent(), '100%')
  await click('.play-fleet')
  await page.waitForSelector('dialog.game[open]')
  await snap('mini')
  for (const move of 'DDRDDLRUU RUURRDDDD'.replaceAll(' ', '')) {
    await page.keyboard.press('Arrow' + { D: 'Down', R: 'Right', U: 'Up', L: 'Left' }[move])
  }
  assert.match(await text('.game output'), /tamamlandı/)
  for (let mission = 2; mission <= 3; mission++) {
    await click('.next-task button')
    await click('.hint')
    await click('.suggested')
    await click('[data-undo]')
    let selected = 0
    for (const { bot, key } of plans[mission - 1]) {
      if (selected !== bot) {
        await page.keyboard.press('q')
        selected = bot
      }
      await page.keyboard.press(key)
    }
    assert.match(await text('.game output'), /tamamlandı/)
    await snap('mission-' + mission)
  }
  await click('.next-task button')
  await page.waitForURL('**/tools.html#mission')
  for (const i of [14, 11, 10, 9, 8, 6, 3, 1, 0]) await click('[aria-label="Bit ' + i + '"]')
  assert.equal(await text('#hex'), '0x4F4B')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'aurora')
  await click('.logo')
  await click('.play-fleet')
  await page.waitForSelector('.game[open]')
  assert.equal(await text('#game-title'), 'Nöbet değişimi')
  await page.keyboard.press('Escape')
  await click('.theme')
  await click('[data-color="amber"]')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'amber')
  await page.keyboard.press('Escape')
  await page.reload()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'amber')
  await snap('amber')
  await click('.solid')
  await click('.priority')
  assert.match(await text('.telemetry b'), /B geçiyor/)
  const timeline = page.locator('.transport input')
  await click('.run')
  await click('.priority')
  assert.match(await text('.priority'), /Sıradaki A/)
  assert.match(await text('.telemetry b'), /B geçiyor/)
  await click('.run')
  await timeline.fill('1030')
  assert.match(await text('.telemetry b'), /Teslim edildi/)
  await timeline.fill('1473')
  assert.match(await text('.telemetry b'), /A geçiyor · B bekliyor/)
  await snap('return-trip')
  assert.equal(await page.locator('.run').getAttribute('data-playing'), 'false')
  await click('.feature-copy a.read')
  await page.waitForURL('**/cubefleet/')
  await page.waitForSelector('#network button')
  await page.waitForSelector('.carrier.loaded, .c-stage canvas[hidden]', { state: 'attached' })
  if (await page.locator('.carrier.loaded').count()) {
    await click('.c-zoom .zoom-in')
    assert.equal(await text('.c-zoom .zoom-value'), '120%')
    await page.locator('.c-stage canvas').press('Home')
    assert.equal(await text('.c-zoom .zoom-value'), '100%')
  }
  assert.equal(await page.locator('.film button').count(), 6)
  await click('#network button[aria-label^="B "]')
  assert.match(await text('#route-path'), /A → E → F → G/)
  await click('#network button[aria-label^="E "]')
  assert.match(await text('#route-path'), /Bekle/)
  await click('#route-reset')
  await click('.film button:nth-child(5)')
  assert.equal(await page.getAttribute('#feed img', 'src'), url + 'cube/frame-13.jpg')
  await click('[data-split="0"]')
  await page.locator('#lag').fill('100')
  assert.match(await text('#timing'), /80 ms/)
  await click('[data-split="1"]')
  assert.match(await text('#timing'), /20\./)
  await click('.c-back')
  await page.waitForSelector('.feature-copy')
  for (const key of ['mbus', 'audio']) {
    await click('a[href="#' + key + '"]')
    await page.waitForSelector('#' + key + '[open]')
    if (key === 'mbus') await page.goBack()
    else if (key === 'audio') await page.keyboard.press('Escape')
    else await click('dialog[open] [data-close]')
    await page.waitForSelector('dialog[open]', { state: 'detached' })
  }
  const desktopBar = await headerLayout()
  await click('nav a[href="/blog/"]')
  await page.waitForURL('**/blog/')
  assert.equal(await page.locator('[data-post]').count(), 6)
  await checkHeader('Blog', desktopBar)
  await snap('blog-list')
  await click('.theme')
  await click('[data-color="mint"]')
  await page.keyboard.press('Escape')
  for (const key of ['kol', 'uart', 'adc', 'kavsak', 'bcd', 'fft']) {
    const link = '[data-post="' + key + '"]'
    const title = await text(link + ' h2')
    await click(link)
    await page.waitForSelector('article h1')
    assert.equal(page.url(), url + 'blog/' + key + '.html')
    assert.equal(await text('article h1'), title)
    await checkHeader('Blog', desktopBar)
    assert.equal(await page.getAttribute('html', 'data-theme'), 'mint')
    await page.waitForSelector('.lesson output:not(:empty)')
    assert.equal(await page.getAttribute('.transport-play', 'aria-pressed'), 'false')
    await click('.transport-play')
    await page.waitForFunction(() => document.querySelector('.lesson input').valueAsNumber > 2)
    await page.locator('.lesson input').fill('724')
    assert.equal(await page.getAttribute('.transport-play', 'aria-pressed'), 'false')
    await snap('post-' + key)
    await click('.lang')
    await page.waitForSelector('html[lang=en]')
    await page.setViewportSize({ width: 320, height: 720 })
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, key)
    await page.setViewportSize({ width: 1366, height: 820 })
    await click('.all-posts')
    await page.waitForURL('**/blog/en/')
    await click('.lang')
    await page.waitForURL('**/blog/')
  }
  await click('.plus-link')
  await page.waitForSelector('#start:enabled')
  await checkHeader('OK+', desktopBar)
  await page.waitForSelector('#sound:not([aria-busy])')
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'true')
  assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Sesi kapat')
  assert.equal(await text('#sound-status'), '')
  await page.hover('#sound')
  await page.waitForSelector('#volume-panel:not([inert])')
  assert.equal(await page.inputValue('#volume'), '64')
  assert.equal(await page.inputValue('#effects-volume'), '64')
  await page.locator('#volume').fill('37')
  await page.locator('#volume').press('ArrowUp')
  assert.equal(await text('#volume-value'), '%38')
  assert.equal(await page.inputValue('#effects-volume'), '64')
  await page.locator('#effects-volume').fill('0')
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'true')
  await page.locator('#effects-volume').fill('21')
  assert.equal(await text('#effects-volume-value'), '%21')
  assert.equal(await page.evaluate(() => localStorage.getItem('ok.volume.ambience')), '38')
  assert.equal(await page.evaluate(() => localStorage.getItem('ok.volume.effects')), '21')
  await click('#sound')
  assert.equal(await page.getAttribute('#freeze', 'aria-pressed'), 'true')
  await click('#next')
  assert.equal(await text('#scene-name'), 'Sarmal')
  for (const name of ['Örgü', 'Kutup', 'Gelgit', 'Lotus', 'Frekans', 'Tutulma']) {
    await click('#next')
    assert.equal(await text('#scene-name'), name)
  }
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
  assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Sesi aç')
  assert.equal(await page.inputValue('#volume'), '38')
  assert.equal(await page.inputValue('#effects-volume'), '21')
  await click('#sound')
  assert.equal(await page.inputValue('#volume'), '38')
  assert.equal(await page.inputValue('#effects-volume'), '21')
  await page.waitForSelector('#sound:not([aria-busy])')
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'true')
  assert.equal(await text('#sound-status'), '')
  await click('#sound')
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
  await click('#frequency')
  assert.equal(await text('#scene-name'), 'Frekans')
  await click('#zen-open')
  await page.waitForSelector('#plus-panel[open]')
  await click('.scene-row:nth-child(7) .star')
  assert.equal(await page.evaluate(() => localStorage.getItem('ok.favorites')), '[6]')
  await click('.begin')
  await page.waitForSelector('#zen-clock:not([hidden])')
  await click('#back')
  await page.keyboard.press('Alt+k')
  await page.waitForSelector('#dev-console[open]')
  for (const cmd of ['trace', 'unlock OK+', 'unlock AEFG']) {
    await page.fill('#uart-in', cmd)
    await page.press('#uart-in', 'Enter')
  }
  await page.keyboard.press('Escape')
  await click('#goals-open')
  await click('.looks button:last-child')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ok.progress')).look), 4)
  await click('#panel-close')
  await click('#watch')
  await page.waitForSelector('body.watching')
  await page.keyboard.press('Escape')
  await click('#start')
  await page.waitForSelector('.playing .cockpit')
  await page.keyboard.press('p')
  assert.equal(await page.getAttribute('#freeze', 'aria-pressed'), 'true')
  await click('#quit')
  await click('.lang')
  await page.waitForSelector('.plus:lang(en) #start:enabled')
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'true')
  assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Mute sound')
  assert.equal(await text('#volume-value'), '38%')
  assert.equal(await text('#effects-volume-value'), '21%')
  assert.equal(await page.getAttribute('header .contact', 'href'), '/en.html#contact')
  await click('.lang')
  await page.waitForSelector('.plus:lang(tr) #start:enabled')
  await click('.logo')
  await click('nav a[href="/tools.html"]')
  await page.waitForSelector('#angles:not(:empty)')
  await checkHeader('Araçlar', desktopBar)
  assert.match(await text('#angles'), /63,2°/)
  await click('.theme')
  await click('[data-color="amber"]')
  await page.keyboard.press('Escape')
  assert.equal(await page.getAttribute('html', 'data-theme'), 'amber')
  await page.locator('#target-x').fill('210')
  assert.match(await text('#angles'), /erişim dışında/)
  await click('#reset-tool')
  await click('#elbow')
  assert.match(await text('#angles'), /θ₂ 80,7°/)
  await click('#learn')
  await page.waitForURL('**/blog/kol.html')
  await page.goBack()
  await page.waitForSelector('#angles:not(:empty)')
  await page.goto(url + 'blog/bcd.html')
  await click('a[href$="#bcd-42"]')
  await page.waitForSelector('#bcd-value:visible')
  assert.equal(await text('#hex'), '0x0042')
  assert.equal(await text('#bcd-value'), 'BCD · 42')
  await page.fill('#register', '250')
  assert.match(await text('#bcd-value'), /Geçersiz/)
  await page.fill('#hex-input', 'CAFE')
  assert.equal(await page.inputValue('#register'), '51966')
  await click('[aria-controls="uart"]')
  assert.match(await text('#duration'), /5,556 ms/)
  await page.selectOption('#parity', 'E')
  await page.selectOption('#stops', '2')
  assert.equal(await page.getAttribute('#trace', 'aria-label'), '8E2 0 1 1 1 1 0 0 1 0 1 1 1')
  await click('#reset-tool')
  await page.fill('#baud', '0')
  assert.match(await text('.error'), /Baud/)
  await page.fill('#baud', '9600')
  await page.fill('#count', '96')
  assert.match(await text('#duration'), /100 ms/)
  await page.fill('#data', 'xx')
  assert.match(await text('.error'), /HEX/)
  await page.fill('#data', '81')
  assert.equal(await page.locator('#trace').getAttribute('aria-label'), '8N1 0 1 0 0 0 0 0 0 1 1')
  await click('[aria-controls="adc"]')
  await page.fill('#vin', '3.6')
  assert.match(await text('#code'), /4095.*üst sınır/)
  await click('[aria-controls="bits"]')
  await page.fill('#register', '0')
  await click('[aria-label="Bit 15"]')
  assert.equal(await text('#hex'), '0x8000')
  await click('[data-copy-bit]')
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '0x8000')
  await snap('register')
  await click('.lang')
  await page.waitForURL('**/tools-en.html#bits')
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  await page.waitForSelector('#bits:visible')
  await click('.logo')
  const [pdf] = await Promise.all([page.waitForEvent('download'), click('.download')])
  assert.equal(pdf.suggestedFilename(), 'Olcay-Koyuturk-EN.pdf')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url + '#fft')
  await page.waitForURL('**/blog/fft.html')
  await page.evaluate(() => document.fonts.ready)
  const mobileBar = await headerLayout()
  await click('.all-posts')
  await page.waitForURL('**/blog/')
  await checkHeader('Blog', mobileBar)
  await click('#menu')
  await click('nav a[href="/tools.html"]')
  await page.waitForURL('**/tools.html')
  await page.waitForSelector('#angles:not(:empty)')
  await checkHeader('Araçlar', mobileBar)
  await snap('mobile-tools')
  for (const width of [320, 390, 741, 965, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    for (const key of ['arm', 'uart', 'adc', 'bits']) {
      await click('[aria-controls="' + key + '"]')
      assert.ok(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll('.lab,.tool:not([hidden]),.fields,.choose,.bar'),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
        key + ' ' + width,
      )
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  // Navigation works on a cold connection, before the 3D module graph loads.
  let resume
  const holdImports = new Promise((resolve) => {
    resume = resolve
  })
  await page.route(
    '**/board.js',
    async (route) => {
      await holdImports
      await route.continue()
    },
    { times: 1 },
  )
  await click('.logo')
  await click('#menu')
  assert.equal(await page.getAttribute('#menu', 'aria-expanded'), 'true')
  resume()
  await click('nav a[href="#contact"]')
  await page.waitForSelector('.mobile-contact[aria-current="location"]', { state: 'attached' })
  await snap('mobile-end')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url)
  await click('.autoplay')
  await page.waitForSelector('.signal-path .beam')
  assert.equal(await page.locator('.signal-path .node.passed').count(), 0)
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.waitForSelector('.signal-path .node:nth-last-child(1).passed')
  assert.equal(await page.locator('.signal-path .node.passed').count(), 3)
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForSelector('.signal-path .node.passed', { state: 'detached' })
  await robot.hover()
  await page.mouse.down()
  await page.waitForSelector('#quadruped[data-reaction=hold]')
  await page.mouse.up()
  await page.waitForSelector('#quadruped[data-reaction=release]')
  assert.equal(await robot.getAttribute('data-taps'), null)
  await robot.click({ clickCount: 3 })
  await page.waitForSelector('#quadruped[data-reaction=combo]')
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await click('.machines [data-unit="1"]')
  await click('.machines [data-unit="2"]')
  assert.equal(await robot.getAttribute('data-unit'), '0')
  await page.waitForSelector('.stage[data-phase="show"] #quadruped[data-unit="2"]', { timeout: 12000 })
  await click('.theme')
  await click('[data-color="blue"]')
  await page.waitForSelector('html[data-theme="blue"]:not(.change-color)')
  await page.uncheck('#motion')
  assert.equal(await page.locator('html').getAttribute('data-motion'), 'off')
  await page.keyboard.press('Escape')
  await page.reload()
  assert.equal(await page.locator('html').getAttribute('data-motion'), 'off')
  await snap('ice')
  assert.deepEqual(failures, [])
  console.log('Passed desktop, mobile, localisation, dialog, tools, game and PDF checks.')
} finally {
  await browser.close()
  server.close()
}

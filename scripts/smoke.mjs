import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { once } from 'node:events'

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
      const chip = document.querySelector('#chip').getBoundingClientRect()
      if (innerWidth > 740 && chip.left < name.right) problems.push('name vs chip')
      return problems
    })
    if (issues.length) failures.push([width, ...issues])
    if ([320, 768, 1440].includes(width)) await snap('size-' + width)
  }
  await page.setViewportSize({ width: 1366, height: 820 })
  await page.goto(url)
  await page.waitForSelector('#duration:not(:empty)')
  assert.match(await text('#duration'), /5,556 ms/)
  const chip = page.locator('#chip')
  await chip.click({ clickCount: 3 })
  await page.waitForSelector('dialog.game[open]')
  await snap('mini')
  for (const move of 'DDRDDLRUU RUURRDDDD'.replaceAll(' ', '')) {
    await page.keyboard.press('Arrow' + { D: 'Down', R: 'Right', U: 'Up', L: 'Left' }[move])
  }
  assert.match(await text('.game output'), /tamamlandı/)
  await page.keyboard.press('Escape')
  await click('.theme')
  await click('[data-color="amber"]')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'amber')
  await page.keyboard.press('Escape')
  await page.reload()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'amber')
  await snap('amber')
  await click('.solid')
  for (const key of ['cubefleet', 'mbus', 'audio', 'kavsak', 'bcd', 'fft']) {
    await click('a[href="#' + key + '"]')
    await page.waitForSelector('#' + key + '[open]')
    if (key === 'bcd') await snap('post')
    if (key === 'mbus') await page.goBack()
    else if (key === 'kavsak') await page.keyboard.press('Escape')
    else await click('dialog[open] [data-close]')
    await page.waitForSelector('dialog[open]', { state: 'detached' })
  }
  await click('a[href="#bcd"]')
  await click('a[href="#bcd-42"]')
  await page.waitForSelector('#bcd-value:visible')
  assert.equal(await text('#hex'), '0x0042')
  assert.equal(await text('#bcd-value'), 'BCD · 42')
  await page.fill('#register', '250')
  assert.match(await text('#bcd-value'), /Geçersiz/)
  await click('nav a[href="#tools"]')
  await click('[aria-controls="uart"]')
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
  await page.waitForURL('**/en.html#tools')
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  const [pdf] = await Promise.all([page.waitForEvent('download'), click('.download')])
  assert.equal(pdf.suggestedFilename(), 'Olcay-Koyuturk-EN.pdf')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url + '#fft')
  await page.waitForSelector('#fft[open]')
  await page.keyboard.press('Escape')
  await click('#menu')
  await click('nav a[href="#tools"]')
  await page.waitForURL('**/#tools')
  await snap('mobile-tools')
  await click('#menu')
  await click('nav a[href="#contact"]')
  await snap('mobile-end')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url)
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

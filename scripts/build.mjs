import { WASI } from 'node:wasi'
import { spawnSync } from 'node:child_process'
import { closeSync, openSync, readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs'
import { join, delimiter, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { build } from 'esbuild'
import assert from 'node:assert/strict'

const target = 'dist'
mkdirSync('output', { recursive: true })
mkdirSync(target, { recursive: true })
if (process.platform === 'win32') {
  const bin = (n) => join(process.env.LOCALAPPDATA, 'Programs', n, 'bin')
  process.env.PATH = [bin('Blood'), bin('LLVM-Blood'), process.env.PATH].join(delimiter)
}
function blood(...args) {
  const result = spawnSync('blood', args, { cwd: 'portfolio', stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
const test = process.argv.includes('--test')
if (test) {
  blood('check')
  blood('test', '--engine', 'vm', '--all-reaching')
  blood('lint')
}
blood('build', 'portfolio.main', '--target', 'wasm32-wasip1', '-o', '../output/render.wasm')
blood(
  'build',
  'portfolio',
  '--target',
  'wasm32-unknown-unknown',
  '--emit',
  'cdylib',
  '-o',
  '../dist/lab.wasm',
)

const output = openSync('output/pages.html', 'w')
try {
  const wasi = new WASI({ version: 'preview1', stdout: output, returnOnExit: true })
  const { instance } = await WebAssembly.instantiate(
    readFileSync('output/render.wasm'),
    wasi.getImportObject(),
  )
  assert.equal(wasi.start(instance), 0)
} finally {
  closeSync(output)
}
const parts = readFileSync('output/pages.html', 'utf8').split('\n<!--PAGE-->\n')
const posts = ['kol', 'uart', 'adc', 'kavsak', 'bcd', 'fft']
const pagesPerLanguage = 6 + posts.length
assert.equal(parts.length, 2 * pagesPerLanguage + 1)
mkdirSync('dist/cubefleet/en', { recursive: true })
mkdirSync('dist/ok/en', { recursive: true })
mkdirSync('dist/blog/en', { recursive: true })
cpSync('public', target, { recursive: true })
await build({
  entryPoints: ['model/quadruped.js', 'model/carrier.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  outdir: 'dist',
})
cpSync('node_modules/three/LICENSE', 'dist/three-LICENSE.txt')
mkdirSync('dist/fonts', { recursive: true })
for (const [alias, family, weight] of [
  ['space', 'space-grotesk', 'wght'],
  ['mono', 'ibm-plex-mono', '400'],
  ['manrope', 'manrope', 'wght'],
]) {
  const directory = 'node_modules/@fontsource' + (weight === '400' ? '' : '-variable') + '/' + family
  cpSync(directory + '/LICENSE', 'dist/fonts/' + alias + '-LICENSE.txt')
  for (const set of ['latin', 'latin-ext']) {
    cpSync(
      directory + '/files/' + family + '-' + set + '-' + weight + '-normal.woff2',
      'dist/fonts/' + alias + '-' + set + '.woff2',
    )
  }
}
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })
try {
  const page = await browser.newPage()
  for (const [i, locale] of ['TR', 'EN'].entries()) {
    const html = parts[pagesPerLanguage * i]
    const file = 'dist/' + (i ? 'en' : 'index') + '.html'
    writeFileSync(file, html)
    writeFileSync('dist/tools' + (i ? '-en' : '') + '.html', parts[pagesPerLanguage * i + 2])
    writeFileSync(
      i ? 'dist/cubefleet/en/index.html' : 'dist/cubefleet/index.html',
      parts[pagesPerLanguage * (i + 1) - 2],
    )
    writeFileSync(i ? 'dist/ok/en/index.html' : 'dist/ok/index.html', parts[pagesPerLanguage * (i + 1) - 1])
    const blogIndex = parts[pagesPerLanguage * i + 3]
    assert.equal((blogIndex.match(/data-post=/g) || []).length, posts.length)
    writeFileSync(i ? 'dist/blog/en/index.html' : 'dist/blog/index.html', blogIndex)
    for (const [p, slug] of posts.entries()) {
      const post = parts[pagesPerLanguage * i + 4 + p]
      const filename = slug + (i ? '-en' : '')
      assert.ok(post.includes('rel="canonical" href="https://olcaykoyuturk.com/blog/' + filename + '"'))
      writeFileSync('dist/blog/' + filename + '.html', post)
    }
    writeFileSync(
      'output/cv.html',
      parts[pagesPerLanguage * i + 1].replace('href="cv.css"', 'href="../dist/cv.css"'),
    )
    await page.goto(pathToFileURL(resolve('output/cv.html')).href)
    await page.evaluate(() => document.fonts.ready)
    const pdf = await page.pdf({
      path: 'dist/Olcay-Koyuturk-' + locale + '.pdf',
      format: 'A4',
      printBackground: true,
    })
    assert.equal(pdf.toString('binary').match(/\/Type\s*\/Page\b/g)?.length, 1, 'Expected single page CV')
  }
} finally {
  await browser.close()
}
if (test) {
  const { instance } = await WebAssembly.instantiate(readFileSync('dist/lab.wasm'))
  const lab = instance.exports
  lab.__wasm_call_ctors?.()
  assert.equal(lab.adc_code(12, 3.3, 1.65), 2048)
  assert.equal(lab.uart_time(115200, 1152), 100)
  for (let i = 0; i < 16; i++) assert.equal(lab.flip_bit(0, i), 2 ** i)
}
console.log('Built TR + EN in dist/')

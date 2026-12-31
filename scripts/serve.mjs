import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
const root = resolve('dist')
const types = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
}
const port = Number(process.env.PORT || 4173)
export const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (['/blog', '/blog/en', '/ok', '/ok/en', '/cubefleet', '/cubefleet/en'].includes(path)) path += '/'
    if (path.endsWith('/')) path += 'index.html'
    const file = resolve(root, '.' + path)
    const type = types[extname(file)]
    if (!type || !file.startsWith(root + sep)) throw Error()
    const body = await readFile(file)
    res.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end('404')
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port))

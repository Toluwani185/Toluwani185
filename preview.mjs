import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, relative, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'

const root = resolve('dist')
const { values } = parseArgs({
  options: { host: { type: 'string' }, port: { type: 'string' }, strictPort: { type: 'boolean' } }
})
const port = Number(values.port ?? process.env.PORT ?? 4173)
const host = values.host ?? '127.0.0.1'
const mediaTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
}

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost')
    const pathname = decodeURIComponent(url.pathname)
    let filename = resolve(root, '.' + pathname)
    if ((filename !== root && !filename.startsWith(root + sep)) || !['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(404).end()
      return
    }
    let file = await stat(filename)
    if (file.isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        const directory = relative(root, filename).split(sep).map(encodeURIComponent).join('/')
        response.writeHead(308, { Location: '/' + directory + '/' + url.search }).end()
        return
      }
      filename = resolve(filename, 'index.html')
      file = await stat(filename)
    }
    if (!file.isFile()) {
      response.writeHead(404).end()
      return
    }

    const headers = {
      'Content-Type': mediaTypes[extname(filename)] ?? 'application/octet-stream',
      'Content-Length': file.size,
      'Accept-Ranges': 'bytes'
    }
    const range = request.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    if (range) {
      const start = Number(range[1])
      const end = Math.min(range[2] ? Number(range[2]) : file.size - 1, file.size - 1)
      if (start > end) {
        response.writeHead(416, { 'Content-Range': 'bytes */' + file.size }).end()
        return
      }
      response.writeHead(206, {
        ...headers,
        'Content-Range': 'bytes ' + start + '-' + end + '/' + file.size,
        'Content-Length': end - start + 1
      })
      if (request.method === 'HEAD') response.end()
      else createReadStream(filename, { start, end }).pipe(response)
      return
    }
    response.writeHead(200, headers)
    if (request.method === 'HEAD') response.end()
    else createReadStream(filename).pipe(response)
  } catch {
    response.writeHead(404).end()
  }
}).listen(port, host, () => {
  console.log('Portfolio preview on http://' + host + ':' + port)
})

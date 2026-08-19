/**
 * Local preview of `dist/` — serves the static output on port 44192 and
 * forwards `/api/*` to a running proxy. By default it targets the sibling
 * Cloudflare Worker running via `wrangler dev` on :8787.
 *
 * Usage:
 *   npm run preview:static
 *   # or with a different API origin:
 *   API_ORIGIN=http://localhost:44101 npm run preview:static
 *
 * This simulates what Cloudflare Pages + a same-domain Worker route will do
 * in production, so we can browser-test the built shell without deploying.
 */

import * as http from 'node:http'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'

const PORT = Number(process.env.PORT ?? 44192)
const API_ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:8787'
const ROOT = path.resolve(new URL('..', import.meta.url).pathname)
const DIST = path.join(ROOT, 'dist')

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.ts': 'application/javascript; charset=utf-8',
  '.tsx': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

async function serveFile(reqPath: string): Promise<{ status: number; body: Buffer; type: string } | null> {
  let rel = decodeURIComponent(reqPath.split('?')[0]!)
  if (rel === '/') rel = '/index.html'
  let full = path.join(DIST, rel)
  // Prevent escape.
  if (!full.startsWith(DIST)) return { status: 403, body: Buffer.from('Forbidden'), type: 'text/plain' }
  try {
    let body = await fs.readFile(full)
    let ext = path.extname(full).toLowerCase()
    return { status: 200, body, type: MIME[ext] ?? 'application/octet-stream' }
  } catch {
    return null
  }
}

let server = http.createServer(async (req, res) => {
  let url = req.url ?? '/'
  try {
    if (url.startsWith('/api/')) {
      // Proxy to the Worker (or any origin serving the API).
      let upstream = await fetch(API_ORIGIN + url, {
        method: req.method,
        headers: { Accept: 'application/json' },
      })
      let buf = Buffer.from(await upstream.arrayBuffer())
      res.writeHead(upstream.status, {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
        'Access-Control-Allow-Origin': '*',
      })
      res.end(buf)
      return
    }

    let hit = await serveFile(url)
    if (hit) {
      res.writeHead(hit.status, { 'Content-Type': hit.type })
      res.end(hit.body)
      return
    }

    // SPA fallback — mirrors the `_redirects` `/*    /index.html   200` rule.
    let fallback = await serveFile('/index.html')
    if (fallback) {
      res.writeHead(fallback.status, { 'Content-Type': fallback.type })
      res.end(fallback.body)
      return
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Not Found')
  } catch (err) {
    console.error(err)
    res.writeHead(500, { 'Content-Type': 'text/plain' })
    res.end('Internal Server Error')
  }
})

server.listen(PORT, () => {
  console.log(`Static preview on http://localhost:${PORT}`)
  console.log(`  /api/* → ${API_ORIGIN}`)
  console.log(`  everything else served from ${path.relative(process.cwd(), DIST)}/`)
})

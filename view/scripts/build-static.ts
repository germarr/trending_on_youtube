/**
 * Snapshots the running dev server into a static `dist/` directory suitable
 * for Cloudflare Pages or Azure Static Web Apps (config files for both are
 * emitted; each host ignores the other's).
 *
 * Strategy: Remix 3's asset server doesn't bundle — it transforms modules on
 * demand. We turn its live output into a static mirror by:
 *   1. Booting the server in a child process.
 *   2. Fetching `/` and saving as `dist/index.html`.
 *   3. Extracting every `/assets/*` URL referenced by the HTML and the
 *      transitive JS import graph.
 *   4. Saving each response verbatim under `dist/` at the same path.
 *   5. Copying the `public/` tree (favicon, etc.).
 *
 * Deployment notes:
 *   - The dev server serves `.tsx`/`.ts` URLs with `Content-Type: application/javascript`.
 *     Cloudflare Pages needs an explicit `_headers` override for those extensions
 *     (see dist/_headers written by this script).
 *   - `/api/*` calls at runtime are served by the sibling Cloudflare Worker
 *     via a route pattern like `your-domain/api/*` → worker. Nothing to
 *     bundle for those.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'

const ROOT = path.resolve(new URL('..', import.meta.url).pathname)
const DIST = path.join(ROOT, 'dist')
const PUBLIC_DIR = path.join(ROOT, 'public')
const PORT = process.env.BUILD_PORT ?? '44190'
const ORIGIN = `http://localhost:${PORT}`

function extractUrlsFromHtml(html: string): string[] {
  let urls = new Set<string>()
  let re1 = /<script[^>]+src=["']([^"']+)["']/g
  let re2 = /<link[^>]+href=["']([^"']+)["']/g
  let re3 = /"moduleUrl"\s*:\s*"([^"]+)"/g
  for (let re of [re1, re2, re3]) {
    let m: RegExpExecArray | null
    while ((m = re.exec(html)) !== null) urls.add(m[1]!)
  }
  return [...urls]
}

function extractUrlsFromJs(source: string): string[] {
  let urls = new Set<string>()
  // Match every static or dynamic import target. This has to survive both
  // pretty and minified output, so we don't require whitespace anywhere.
  // Note: dynamic `import(variable)` (no string literal) can't be resolved
  // statically — those are followed at runtime by the browser.
  let patterns = [
    // from "path" — covers `import x from "path"`, `export * from "path"`, etc.
    /\bfrom\s*["']([^"']+)["']/g,
    // import "path" — side-effect import
    /\bimport\s*["']([^"']+)["']/g,
    // import("path") — dynamic import with a literal
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ]
  for (let re of patterns) {
    let m: RegExpExecArray | null
    while ((m = re.exec(source)) !== null) urls.add(m[1]!)
  }
  return [...urls]
}

function looksLikeModule(url: string, contentType: string | null): boolean {
  if (contentType && /javascript|typescript/i.test(contentType)) return true
  return /\.(m?js|c?js|ts|tsx|jsx)(\?|$)/.test(url)
}

async function waitForServer(url: string, timeoutMs = 30_000): Promise<void> {
  let start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      let res = await fetch(url, { method: 'HEAD' })
      if (res.status < 500) return
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`Dev server did not become ready at ${url} in ${timeoutMs}ms`)
}

function bootServer(): { proc: ChildProcess; ready: Promise<void> } {
  console.log(`Booting build server on :${PORT}…`)
  // Use development so the asset server serves unminified modules. Minified
  // output is harder to parse imports out of, and the payload difference is
  // small since Cloudflare Pages gzips on the wire regardless.
  let proc = spawn('node', ['--import', 'remix/node-tsx', 'server.ts'], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: 'development', PORT },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  proc.on('exit', (code) => {
    if (code !== 0 && code !== null) console.error(`Server exited with code ${code}`)
  })
  return { proc, ready: waitForServer(`${ORIGIN}/`) }
}

async function copyRecursive(src: string, dest: string): Promise<void> {
  let entries: string[]
  try {
    entries = await fs.readdir(src)
  } catch {
    return
  }
  await fs.mkdir(dest, { recursive: true })
  for (let name of entries) {
    let srcPath = path.join(src, name)
    let destPath = path.join(dest, name)
    let st = await fs.stat(srcPath)
    if (st.isDirectory()) {
      await copyRecursive(srcPath, destPath)
    } else {
      await fs.copyFile(srcPath, destPath)
    }
  }
}

async function fetchAndSave(url: string): Promise<{ body: string; contentType: string | null } | null> {
  let res = await fetch(ORIGIN + url)
  if (!res.ok) {
    console.warn(`  ${res.status} ${url}`)
    return null
  }
  let body = await res.text()
  let contentType = res.headers.get('content-type')
  // The URL may contain percent-encoded segments (e.g. `%40remix-run`).
  // Static hosts decode the URL before looking up a file on disk, so we must
  // save under the decoded path — otherwise the browser fetches `@remix-run`
  // and Pages 404s because the file is literally `%40remix-run` on disk.
  let stripped = url.split('?')[0]!
  // `decodeURI` leaves reserved chars (like `%40` → `@`) alone. We need per
  // path-segment decoding via decodeURIComponent so scoped packages land at
  // `@remix-run/` on disk, not `%40remix-run/`.
  let decoded = stripped.split('/').map((s) => decodeURIComponent(s)).join('/')
  if (decoded.startsWith('/')) decoded = decoded.slice(1)
  let outPath = path.join(DIST, decoded)
  await fs.mkdir(path.dirname(outPath), { recursive: true })
  await fs.writeFile(outPath, body)
  return { body, contentType }
}

async function crawl(): Promise<number> {
  let seen = new Set<string>()
  let queue: string[] = []

  console.log('Fetching /…')
  let rootRes = await fetch(`${ORIGIN}/`)
  if (!rootRes.ok) throw new Error(`GET / returned ${rootRes.status}`)
  let html = await rootRes.text()
  await fs.mkdir(DIST, { recursive: true })
  await fs.writeFile(path.join(DIST, 'index.html'), html)
  for (let u of extractUrlsFromHtml(html)) if (u.startsWith('/')) queue.push(u)

  while (queue.length > 0) {
    let url = queue.shift()!
    if (seen.has(url)) continue
    seen.add(url)
    if (!url.startsWith('/assets/') && !url.startsWith('/favicon')) continue // don't crawl /api etc.

    let out = await fetchAndSave(url)
    if (!out) continue
    if (looksLikeModule(url, out.contentType)) {
      for (let u of extractUrlsFromJs(out.body)) {
        if (u.startsWith('/')) queue.push(u)
      }
    }
  }

  return seen.size + 1 // include index.html
}

async function writePagesConfig(): Promise<void> {
  // Cloudflare Pages: single-page fallback so any URL renders the shell.
  await fs.writeFile(path.join(DIST, '_redirects'), `/*    /index.html   200\n`)

  // Serve .tsx and .ts as JavaScript, and make asset caching aggressive
  // (they're immutable per-content since the URL includes the source path).
  let headers = [
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/assets/*.tsx',
    '  Content-Type: application/javascript; charset=utf-8',
    '',
    '/assets/*.ts',
    '  Content-Type: application/javascript; charset=utf-8',
    '',
    '/index.html',
    '  Cache-Control: public, max-age=60, must-revalidate',
    '',
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '',
  ].join('\n')
  await fs.writeFile(path.join(DIST, '_headers'), headers)
}

async function writeAzureConfig(): Promise<void> {
  // Azure Static Web Apps: equivalent of _headers + _redirects. Cloudflare
  // ignores this file; Azure ignores _headers/_redirects, so emitting both
  // sets keeps one dist/ deployable to either host.
  //
  // Order in `routes` matters — SWA uses first-match, so the more specific
  // /*.tsx and /*.ts patterns come before the generic /assets/*.
  let config = {
    navigationFallback: {
      rewrite: '/index.html',
      exclude: ['/assets/*', '/api/*', '/favicon*'],
    },
    routes: [
      {
        route: '/assets/*.tsx',
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      },
      {
        route: '/assets/*.ts',
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      },
      {
        route: '/assets/*',
        headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
      },
      {
        route: '/index.html',
        headers: { 'Cache-Control': 'public, max-age=60, must-revalidate' },
      },
    ],
    mimeTypes: {
      '.ts': 'application/javascript',
      '.tsx': 'application/javascript',
    },
    globalHeaders: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
    platform: { apiRuntime: 'node:20' },
  }
  await fs.writeFile(path.join(DIST, 'staticwebapp.config.json'), JSON.stringify(config, null, 2) + '\n')
}

async function main(): Promise<void> {
  await fs.rm(DIST, { recursive: true, force: true })

  let { proc, ready } = bootServer()
  let cleanup = () => {
    if (!proc.killed) proc.kill('SIGTERM')
  }
  process.on('exit', cleanup)
  process.on('SIGINT', cleanup)

  try {
    await ready
    console.log('Server ready. Crawling…')
    let count = await crawl()
    console.log(`Copying public/ tree…`)
    await copyRecursive(PUBLIC_DIR, DIST)
    console.log(`Writing Cloudflare Pages config…`)
    await writePagesConfig()
    console.log(`Writing Azure Static Web Apps config…`)
    await writeAzureConfig()
    console.log(`Done. ${count} files written to ${path.relative(process.cwd(), DIST)}/`)
  } finally {
    cleanup()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

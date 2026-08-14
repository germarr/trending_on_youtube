import { run } from 'remix/ui'

// Shim Node's `process` for browser libraries loaded via dynamic import (e.g. ECharts,
// which references `process.env.NODE_ENV` at module top-level). Client entries are
// loaded lazily inside `run.loadModule`, so setting this before `run(...)` executes
// is early enough.
;(globalThis as unknown as { process?: unknown }).process =
  (globalThis as { process?: unknown }).process ?? {
    env: { NODE_ENV: 'production' },
    platform: 'browser',
    versions: {},
    nextTick: (fn: () => void) => setTimeout(fn, 0),
  }

run({
  async loadModule(moduleUrl, exportName) {
    let mod = await import(moduleUrl)
    return mod[exportName]
  },
  async resolveFrame(src, signal) {
    let response = await fetch(src, { headers: { Accept: 'text/html' }, signal })
    if (!response.ok) {
      return `<pre>Frame error: ${response.status} ${response.statusText}</pre>`
    }

    if (response.body) return response.body
    return await response.text()
  },
})

/**
 * YouTube Trending API proxy — Azure Functions v4 sibling of
 * `worker/index.ts`. Deployed as a Managed Function inside the same Azure
 * Static Web App; SWA routes `/api/*` here automatically. Purpose:
 *   1. Hide the upstream host from the client.
 *   2. Coerce/enforce our own defaults (limit, include, etc.).
 *   3. Set Cache-Control so the browser (and any downstream CDN) caches 60s.
 *
 * Differences vs. the Cloudflare Worker:
 *   - No `caches.default` (Managed Functions have no edge cache). Front SWA
 *     with Azure Front Door if edge caching becomes important.
 *   - No CORS headers — `/api/*` is same-origin with the SWA site.
 */

import { app } from '@azure/functions'
import type { HttpHandler, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions'

const UPSTREAM = 'https://youtubetrending.gerardomarr.com'
const CACHE_TTL_S = 60

interface RouteSpec {
  upstreamPath: string
  allow: readonly string[]
  force?: Record<string, string>
}

const ROUTES: Record<string, RouteSpec> = {
  countries: {
    upstreamPath: '/v1/countries',
    allow: [],
  },
  trending: {
    upstreamPath: '/v1/trending',
    allow: ['country', 'date', 'date_from', 'date_to', 'genre_id'],
    force: {
      include: 'reach,context,latest',
      sort: 'rank',
      order: 'asc',
      limit: '20000',
    },
  },
  stats: {
    upstreamPath: '/v1/stats',
    allow: ['country', 'date', 'date_from', 'date_to', 'genre_id'],
  },
  timeseries: {
    upstreamPath: '/v1/stats/timeseries',
    allow: ['country', 'date_from', 'date_to', 'genre_id'],
  },
  leaderboards: {
    upstreamPath: '/v1/stats/leaderboards',
    allow: ['country', 'date', 'date_from', 'date_to', 'genre_id'],
  },
  categories: {
    upstreamPath: '/v1/categories',
    allow: ['country'],
  },
}

function buildUpstreamUrl(spec: RouteSpec, incoming: URL): string {
  let out = new URL(UPSTREAM + spec.upstreamPath)
  for (let key of spec.allow) {
    let v = incoming.searchParams.get(key)
    if (v != null) out.searchParams.set(key, v)
  }
  if (spec.force) {
    for (let [k, v] of Object.entries(spec.force)) out.searchParams.set(k, v)
  }
  return out.toString()
}

const handler: HttpHandler = async (
  request: HttpRequest,
  _ctx: InvocationContext,
): Promise<HttpResponseInit> => {
  let name = request.params.name
  let spec = name ? ROUTES[name] : undefined
  if (!spec) {
    return { status: 404, body: 'Not Found' }
  }

  let upstreamUrl = buildUpstreamUrl(spec, new URL(request.url))

  let upstream = await fetch(upstreamUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })

  let body = Buffer.from(await upstream.arrayBuffer())
  let contentType = upstream.headers.get('content-type') ?? 'application/json'

  return {
    status: upstream.status,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': `public, max-age=${CACHE_TTL_S}`,
    },
    body,
  }
}

app.http('proxy', {
  route: '{name}',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler,
})

/**
 * YouTube Trending API proxy — deployed as a Cloudflare Worker at
 * `/api/*` for the Pages site. Purpose:
 *   1. Add CORS so the browser can consume the upstream JSON.
 *   2. Hide the upstream host from the client.
 *   3. Coerce/enforce our own defaults (limit, include, etc.).
 *   4. Cache each unique upstream URL for 60s on Cloudflare's edge.
 *
 * All routes are GET-only. Unknown paths return 404.
 */

const UPSTREAM = 'https://youtubetrending.gerardomarr.com'
const CACHE_TTL_S = 60

interface RouteSpec {
  upstreamPath: string
  // If present, only these query params are forwarded to the upstream.
  allow: readonly string[]
  // Extra params always applied on top (client can't override).
  force?: Record<string, string>
}

const ROUTES: Record<string, RouteSpec> = {
  '/api/countries': {
    upstreamPath: '/v1/countries',
    allow: [],
  },
  '/api/trending': {
    upstreamPath: '/v1/trending',
    allow: ['country', 'date', 'date_from', 'date_to', 'genre_id'],
    force: {
      include: 'reach,context,latest',
      sort: 'rank',
      order: 'asc',
      limit: '20000',
    },
  },
  '/api/stats': {
    upstreamPath: '/v1/stats',
    allow: ['country', 'date', 'date_from', 'date_to', 'genre_id'],
  },
  '/api/timeseries': {
    upstreamPath: '/v1/stats/timeseries',
    allow: ['country', 'date_from', 'date_to', 'genre_id'],
  },
  '/api/leaderboards': {
    upstreamPath: '/v1/stats/leaderboards',
    allow: ['country', 'date', 'date_from', 'date_to', 'genre_id'],
  },
  '/api/categories': {
    upstreamPath: '/v1/categories',
    allow: ['country'],
  },
}

function corsHeaders(origin: string | null): HeadersInit {
  return {
    'Access-Control-Allow-Origin': origin ?? '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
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

export default {
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    let url = new URL(request.url)
    let origin = request.headers.get('Origin')

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) })
    }

    if (request.method !== 'GET') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { ...corsHeaders(origin), Allow: 'GET, OPTIONS' },
      })
    }

    let spec = ROUTES[url.pathname]
    if (!spec) {
      return new Response('Not Found', { status: 404, headers: corsHeaders(origin) })
    }

    let upstreamUrl = buildUpstreamUrl(spec, url)
    let cacheKey = new Request(upstreamUrl, { method: 'GET' })
    let cache = caches.default

    let cached = await cache.match(cacheKey)
    if (cached) {
      let h = new Headers(cached.headers)
      for (let [k, v] of Object.entries(corsHeaders(origin))) h.set(k, v as string)
      h.set('X-Cache', 'HIT')
      return new Response(cached.body, { status: cached.status, headers: h })
    }

    let upstream = await fetch(upstreamUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })

    // Buffer body once so we can put it in cache AND return it.
    let body = await upstream.arrayBuffer()
    let contentType = upstream.headers.get('content-type') ?? 'application/json'
    let commonHeaders = {
      ...corsHeaders(origin),
      'Content-Type': contentType,
      'Cache-Control': `public, max-age=${CACHE_TTL_S}`,
    }

    if (upstream.ok) {
      // Store a copy without CORS-varying headers in the edge cache.
      let toCache = new Response(body.slice(0), {
        status: upstream.status,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': `public, max-age=${CACHE_TTL_S}`,
        },
      })
      ctx.waitUntil(cache.put(cacheKey, toCache))
    }

    return new Response(body, {
      status: upstream.status,
      headers: { ...commonHeaders, 'X-Cache': 'MISS' },
    })
  },
}

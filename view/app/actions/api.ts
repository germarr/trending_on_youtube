const API_BASE = 'https://youtubetrending.gerardomarr.com'

const CACHE_TTL_MS = 60_000

type CacheEntry = { at: number; body: string; contentType: string }
const cache = new Map<string, CacheEntry>()

export interface UpstreamOptions {
  path: string
  search?: URLSearchParams
  signal?: AbortSignal
  cache?: boolean
}

export async function fetchUpstream({
  path,
  search,
  signal,
  cache: useCache = true,
}: UpstreamOptions): Promise<Response> {
  let url = `${API_BASE}${path}${search && [...search].length ? `?${search.toString()}` : ''}`

  if (useCache) {
    let hit = cache.get(url)
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return new Response(hit.body, {
        status: 200,
        headers: {
          'Content-Type': hit.contentType,
          'Cache-Control': 'private, max-age=60',
          'X-Cache': 'hit',
        },
      })
    }
  }

  let upstream = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  })

  let body = await upstream.text()
  let contentType = upstream.headers.get('content-type') ?? 'application/json'

  if (upstream.ok && useCache) {
    cache.set(url, { at: Date.now(), body, contentType })
  }

  return new Response(body, {
    status: upstream.status,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=60',
      'X-Cache': 'miss',
    },
  })
}

export type { Country } from '../assets/dashboard/types.ts'
import type { Country } from '../assets/dashboard/types.ts'

export async function fetchCountries(signal?: AbortSignal): Promise<Country[]> {
  let res = await fetchUpstream({ path: '/v1/countries', signal })
  if (!res.ok) return []
  let json = (await res.json()) as { data?: Country[] }
  return json.data ?? []
}

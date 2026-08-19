import { createController } from 'remix/router'

import { assetServer } from '../assets.ts'
import { routes } from '../routes.ts'
import { DashboardPage } from '../ui/dashboard-page.tsx'
import { fetchUpstream } from './api.ts'

/**
 * For proxies that support both single-day (`date=`) and range (`date_from`+`date_to`),
 * forward whichever form the client sent. The upstream treats the two as mutually
 * exclusive, so we only ever forward one form.
 */
function copyDateParams(from: URL, to: URLSearchParams): void {
  let d = from.searchParams.get('date')
  let df = from.searchParams.get('date_from')
  let dt = from.searchParams.get('date_to')
  if (df && dt) {
    to.set('date_from', df)
    to.set('date_to', dt)
  } else if (d) {
    to.set('date', d)
  }
}

function makeProxy(pathBuilder: (u: URL) => { path: string; search: URLSearchParams }) {
  return async function proxyAction(context: { request: Request }): Promise<Response> {
    let url = new URL(context.request.url)
    let { path, search } = pathBuilder(url)
    return fetchUpstream({ path, search, signal: context.request.signal })
  }
}

export default createController(routes, {
  actions: {
    async assets(context) {
      return (
        (await assetServer.fetch(context.request)) ?? new Response('Not Found', { status: 404 })
      )
    },

    async home(context) {
      // Static-shell mode: the same HTML must work for every URL, so we render
      // a URL-agnostic skeleton and let DashboardRoot read `location.search` +
      // fetch `/api/countries` on hydration. No server-side upstream calls.
      void context
      return context.render(<DashboardPage />)
    },

    apiCountries: makeProxy(() => ({ path: '/v1/countries', search: new URLSearchParams() })),

    apiTrending: makeProxy((url) => {
      let search = new URLSearchParams()
      let country = url.searchParams.get('country')
      if (country) search.set('country', country)
      copyDateParams(url, search)
      search.set('include', 'reach,context,latest')
      search.set('sort', 'rank')
      search.set('order', 'asc')
      // The upstream now serves ranges up to 20K rows, which returns the full
      // market for a country + window (a week of MX is ~4K videos). This makes
      // client-side filters exact instead of a rank-truncated sample.
      search.set('limit', '20000')
      return { path: '/v1/trending', search }
    }),

    apiStats: makeProxy((url) => {
      let search = new URLSearchParams()
      let country = url.searchParams.get('country')
      if (country) search.set('country', country)
      copyDateParams(url, search)
      return { path: '/v1/stats', search }
    }),

    apiTimeseries: makeProxy((url) => {
      let search = new URLSearchParams()
      let country = url.searchParams.get('country')
      let dateFrom = url.searchParams.get('date_from')
      let dateTo = url.searchParams.get('date_to')
      if (country) search.set('country', country)
      if (dateFrom) search.set('date_from', dateFrom)
      if (dateTo) search.set('date_to', dateTo)
      return { path: '/v1/stats/timeseries', search }
    }),

    apiLeaderboards: makeProxy((url) => {
      let search = new URLSearchParams()
      let country = url.searchParams.get('country')
      if (country) search.set('country', country)
      copyDateParams(url, search)
      return { path: '/v1/stats/leaderboards', search }
    }),

    apiCategories: makeProxy((url) => {
      let search = new URLSearchParams()
      let country = url.searchParams.get('country')
      if (country) search.set('country', country)
      return { path: '/v1/categories', search }
    }),
  },
})

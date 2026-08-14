import { createController } from 'remix/router'

import { assetServer } from '../assets.ts'
import { routes } from '../routes.ts'
import { DashboardPage } from '../ui/dashboard-page.tsx'
import { fetchCountries, fetchUpstream } from './api.ts'

const COUNTRY_RE = /^[A-Za-z]{2}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

interface PickerParams {
  country: string | null
  date: string | null
  dateFrom: string | null
  dateTo: string | null
}

function parsePicker(url: URL): PickerParams {
  let rawCountry = url.searchParams.get('country')
  let rawDate = url.searchParams.get('date')
  let rawFrom = url.searchParams.get('date_from')
  let rawTo = url.searchParams.get('date_to')
  return {
    country: rawCountry && COUNTRY_RE.test(rawCountry) ? rawCountry.toUpperCase() : null,
    date: rawDate && DATE_RE.test(rawDate) ? rawDate : null,
    dateFrom: rawFrom && DATE_RE.test(rawFrom) ? rawFrom : null,
    dateTo: rawTo && DATE_RE.test(rawTo) ? rawTo : null,
  }
}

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
      let url = new URL(context.request.url)
      let picker = parsePicker(url)

      let countries = await fetchCountries(context.request.signal)

      let country =
        picker.country ?? countries.find((c) => c.code === 'US')?.code ?? countries[0]?.code ?? 'US'
      let countryRow = countries.find((c) => c.code === country)
      let latest = countryRow?.latest_date ?? new Date().toISOString().slice(0, 10)

      // Precedence: explicit range > single date > country's latest date.
      let dateFrom: string
      let dateTo: string
      if (picker.dateFrom && picker.dateTo) {
        dateFrom = picker.dateFrom
        dateTo = picker.dateTo
      } else if (picker.date) {
        dateFrom = picker.date
        dateTo = picker.date
      } else {
        dateFrom = latest
        dateTo = latest
      }

      return context.render(
        <DashboardPage
          country={country}
          dateFrom={dateFrom}
          dateTo={dateTo}
          countries={countries}
        />,
      )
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

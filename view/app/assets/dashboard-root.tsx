import { clientEntry, css, type Handle, type SerializableProps } from 'remix/ui'
import { animateEntrance, spring } from 'remix/ui/animation'

import { AvgViewsPerCategory } from './dashboard/avg-views-per-category.tsx'
import { CategoryBreakdown } from './dashboard/category-breakdown.tsx'
import { CategoryDistribution } from './dashboard/category-distribution.tsx'
import { KpiRow } from './dashboard/kpi-row.tsx'
import { PickerBar } from './dashboard/picker-bar.tsx'
import { ReachBar } from './dashboard/reach-bar.tsx'
import { TimeseriesPanel } from './dashboard/timeseries-panel.tsx'
import { TopChannels } from './dashboard/top-channels.tsx'
import { LongestTrending, WidestReach } from './dashboard/top-lists.tsx'
import { VideoList } from './dashboard/video-list.tsx'
import { ViewsDistribution } from './dashboard/views-distribution.tsx'
import { daysBetween, shiftDate, todayIso } from './dashboard/format.ts'
import type {
  CategoryRow,
  Country,
  DurationBucket,
  FormatFilter,
  PanelData,
  TrendingVideo,
} from './dashboard/types.ts'
import { videoInDurationBucket, videoMatchesFormat } from './dashboard/types.ts'

interface DashboardRootProps extends SerializableProps {
  // All optional so the same static HTML shell serves any URL — the client
  // reads location.search on hydration and fetches /api/countries itself.
  // Server-side defaults just seed the initial render.
  country?: string
  dateFrom?: string
  dateTo?: string
  countries?: Country[]
}

const COUNTRY_RE = /^[A-Za-z]{2}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function readPickerFromLocation(): { country: string | null; dateFrom: string | null; dateTo: string | null } {
  if (typeof window === 'undefined') return { country: null, dateFrom: null, dateTo: null }
  let params = new URL(location.href).searchParams
  let rawCountry = params.get('country')
  let rawDate = params.get('date')
  let rawFrom = params.get('date_from')
  let rawTo = params.get('date_to')
  let country = rawCountry && COUNTRY_RE.test(rawCountry) ? rawCountry.toUpperCase() : null
  let from: string | null = null
  let to: string | null = null
  if (rawFrom && rawTo && DATE_RE.test(rawFrom) && DATE_RE.test(rawTo)) {
    from = rawFrom
    to = rawTo
  } else if (rawDate && DATE_RE.test(rawDate)) {
    from = rawDate
    to = rawDate
  }
  return { country, dateFrom: from, dateTo: to }
}

function emptyPanelData(): PanelData {
  return {
    trending: null,
    stats: null,
    timeseries: null,
    leaderboards: null,
    categories: null,
    errors: {
      trending: false,
      stats: false,
      timeseries: false,
      leaderboards: false,
      categories: false,
    },
  }
}

export const DashboardRoot = clientEntry(
  import.meta.url,
  function DashboardRoot(handle: Handle<DashboardRootProps>) {
    // Resolve the initial state: browser reads URL, server uses SSR defaults.
    // The static shell is URL-agnostic — every URL gets the same HTML, and this
    // block runs on hydration to reconcile with the actual location.
    let today = todayIso()
    let urlPicker = readPickerFromLocation()
    let country = urlPicker.country ?? handle.props.country ?? 'US'
    let dateFrom = urlPicker.dateFrom ?? handle.props.dateFrom ?? today
    let dateTo = urlPicker.dateTo ?? handle.props.dateTo ?? today
    let countries: Country[] = handle.props.countries ?? []

    let data: PanelData = emptyPanelData()

    let categoryId: number | null = null
    let durations: DurationBucket[] = []
    let format: FormatFilter = 'all'
    let localOnly = false

    let requestedKey = ''
    let currentAbort: AbortController | null = null

    // Countries fetch state — only needed when the server didn't inline them
    // (i.e. static shell mode).
    let countriesRequested = false
    let countriesAbort: AbortController | null = null
    function ensureCountries(): void {
      if (typeof window === 'undefined') return
      if (countriesRequested || countries.length > 0) return
      countriesRequested = true
      countriesAbort = new AbortController()
      let signal = countriesAbort.signal
      fetch('/api/countries', { signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status}`))))
        .then((json: { data?: Country[] }) => {
          if (signal.aborted) return
          countries = json.data ?? []
          void handle.update()
        })
        .catch((err) => {
          if ((err as { name?: string })?.name === 'AbortError') return
          // Non-fatal — picker just stays without options. Retry on next reload.
          countriesRequested = false
        })
    }

    let escBound = false
    function bindEsc() {
      if (escBound || typeof window === 'undefined') return
      escBound = true
      let onKey = (e: KeyboardEvent) => {
        if (
          e.key === 'Escape' &&
          (categoryId !== null ||
            durations.length > 0 ||
            format !== 'all' ||
            localOnly)
        ) {
          categoryId = null
          durations = []
          format = 'all'
          localOnly = false
          void handle.update()
        }
      }
      window.addEventListener('keydown', onKey)
      handle.signal.addEventListener('abort', () => {
        window.removeEventListener('keydown', onKey)
        currentAbort?.abort()
        countriesAbort?.abort()
      })
    }

    async function loadOne<K extends keyof Omit<PanelData, 'errors'>>(
      key: K,
      url: string,
      signal: AbortSignal,
      launchKey: string,
    ): Promise<void> {
      try {
        let res = await fetch(url, { signal })
        if (signal.aborted || launchKey !== requestedKey) return
        if (!res.ok) throw new Error(`${res.status}`)
        let json = (await res.json()) as PanelData[K]
        if (signal.aborted || launchKey !== requestedKey) return
        ;(data as unknown as Record<string, unknown>)[key as string] = json
        data.errors[key as keyof PanelData['errors']] = false
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return
        if (launchKey !== requestedKey) return
        data.errors[key as keyof PanelData['errors']] = true
      } finally {
        if (!signal.aborted && launchKey === requestedKey) {
          void handle.update()
        }
      }
    }

    /**
     * Build query string for endpoints that accept either `date=` (single day, cheaper
     * server path) or `date_from&date_to` (range).
     */
    function dateParams(from: string, to: string): string {
      let cc = encodeURIComponent(country)
      if (from === to) return `country=${cc}&date=${encodeURIComponent(to)}`
      return `country=${cc}&date_from=${encodeURIComponent(from)}&date_to=${encodeURIComponent(to)}`
    }

    function launchFetches(from: string, to: string): void {
      let launchKey = `${country}|${from}|${to}`
      currentAbort?.abort()
      currentAbort = new AbortController()
      let signal = currentAbort.signal

      let dp = dateParams(from, to)

      // Timeseries fetch: we want enough history to power both the trend chart AND
      // the KPI delta (which compares range mean vs the same-length window right
      // before). So:
      //   single-day mode -> 14 days back (unchanged: gives the 14-day chart + 7d delta)
      //   range mode      -> 2 * rangeDays back so the prior-range baseline exists
      let rangeDays = daysBetween(from, to)
      let historyDays = rangeDays === 1 ? 14 : rangeDays * 2
      let tsFrom = shiftDate(to, -(historyDays - 1))
      let tsTo = to
      let cc = encodeURIComponent(country)

      void loadOne('trending', `/api/trending?${dp}`, signal, launchKey)
      void loadOne('stats', `/api/stats?${dp}`, signal, launchKey)
      void loadOne(
        'timeseries',
        `/api/timeseries?country=${cc}&date_from=${encodeURIComponent(tsFrom)}&date_to=${encodeURIComponent(tsTo)}`,
        signal,
        launchKey,
      )
      void loadOne('leaderboards', `/api/leaderboards?${dp}`, signal, launchKey)
      void loadOne('categories', `/api/categories?country=${cc}`, signal, launchKey)
    }

    function pushUrl(): void {
      if (typeof window === 'undefined') return
      let url = new URL(location.href)
      url.searchParams.set('country', country)
      if (dateFrom === dateTo) {
        url.searchParams.set('date', dateTo)
        url.searchParams.delete('date_from')
        url.searchParams.delete('date_to')
        document.title = `Trending · ${country} · ${dateTo}`
      } else {
        url.searchParams.delete('date')
        url.searchParams.set('date_from', dateFrom)
        url.searchParams.set('date_to', dateTo)
        document.title = `Trending · ${country} · ${dateFrom}…${dateTo}`
      }
      history.replaceState(null, '', url.toString())
    }

    function onPickerChange(next: {
      country?: string
      dateFrom?: string
      dateTo?: string
      categoryId?: number | null
      durations?: DurationBucket[]
      format?: FormatFilter
      localOnly?: boolean
    }): void {
      let nc = next.country ?? country
      let nfrom = next.dateFrom ?? dateFrom
      let nto = next.dateTo ?? dateTo

      let filtersChanged = false
      if (Object.prototype.hasOwnProperty.call(next, 'categoryId')) {
        if (categoryId !== next.categoryId!) {
          categoryId = next.categoryId ?? null
          filtersChanged = true
        }
      }
      if (next.durations) {
        durations = next.durations
        filtersChanged = true
      }
      if (next.format && format !== next.format) {
        format = next.format
        filtersChanged = true
      }
      if (Object.prototype.hasOwnProperty.call(next, 'localOnly')) {
        if (localOnly !== next.localOnly) {
          localOnly = !!next.localOnly
          filtersChanged = true
        }
      }

      let marketChanged = nc !== country || nfrom !== dateFrom || nto !== dateTo
      if (!marketChanged && !filtersChanged) return

      if (marketChanged) {
        country = nc
        dateFrom = nfrom
        dateTo = nto
        pushUrl()
        data = emptyPanelData()
      }
      void handle.update()
    }

    function setCategory(id: number | null): void {
      categoryId = id
      void handle.update()
    }

    function clearFilters(): void {
      categoryId = null
      durations = []
      format = 'all'
      localOnly = false
      void handle.update()
    }

    return () => {
      bindEsc()
      ensureCountries()
      let key = `${country}|${dateFrom}|${dateTo}`
      if (typeof window !== 'undefined' && requestedKey !== key) {
        requestedKey = key
        launchFetches(dateFrom, dateTo)
      }

      let rangeDays = daysBetween(dateFrom, dateTo)
      let trendingList: TrendingVideo[] = data.trending?.data ?? []
      let categories: CategoryRow[] = data.categories?.data ?? []

      let filtered = trendingList.filter((v) => {
        if (categoryId != null && v.genre?.id !== categoryId) return false
        if (!videoMatchesFormat(v, format)) return false
        if (durations.length > 0) {
          let match = durations.some((b) => videoInDurationBucket(v, b))
          if (!match) return false
        }
        if (localOnly && v.channel?.country !== country) return false
        return true
      })

      let activeCategoryName =
        categoryId != null
          ? (categories.find((c) => c.id === categoryId)?.name ??
              trendingList.find((v) => v.genre?.id === categoryId)?.genre?.name ??
              null)
          : null

      let meta = data.trending?.meta
      let isLive = (meta?.source ?? 'live') === 'live'

      return (
        <div mix={rootStyle}>
          <PickerBar
            country={country}
            dateFrom={dateFrom}
            dateTo={dateTo}
            countries={countries}
            categories={categories}
            categoryId={categoryId}
            durations={durations}
            format={format}
            localOnly={localOnly}
            isLive={isLive}
            observations={meta?.observations ?? null}
            distinctVideos={meta?.distinct_videos ?? null}
            onChange={onPickerChange}
          />

          <div mix={contentStyle}>
            <div mix={panelEntrance}>
              <KpiRow
                data={data}
                filtered={data.trending ? filtered : null}
                sampleSize={trendingList.length}
                hasClientFilter={
                  categoryId != null ||
                  durations.length > 0 ||
                  format !== 'all' ||
                  localOnly
                }
                activeGenreName={activeCategoryName}
                rangeDays={rangeDays}
              />
            </div>

            <div mix={gridStyle}>
              <div key="panel-category-dist" mix={panelEntrance}>
                <CategoryDistribution
                  data={data}
                  filtered={filtered}
                  categories={categories}
                  activeCategoryId={categoryId}
                  onCategoryClick={setCategory}
                />
              </div>
              <div key="panel-timeseries" mix={panelEntrance}>
                <TimeseriesPanel data={data} focusDate={dateTo} rangeDays={rangeDays} />
              </div>
              <div key="panel-views-dist" mix={panelEntrance}>
                <ViewsDistribution data={data} filtered={filtered} />
              </div>
              <div key="panel-avg-views" mix={panelEntrance}>
                <AvgViewsPerCategory data={data} filtered={filtered} />
              </div>
              <div key="panel-reach" mix={panelEntrance}>
                <ReachBar
                  data={data}
                  filtered={filtered}
                  countries={countries}
                  currentCountry={country}
                />
              </div>
              <div key="panel-top-channels" mix={panelEntrance}>
                <TopChannels data={data} filtered={filtered} />
              </div>
              <div key="panel-longest" mix={panelEntrance}>
                <LongestTrending data={data} rangeDays={rangeDays} />
              </div>
              <div key="panel-widest" mix={panelEntrance}>
                <WidestReach data={data} filtered={filtered} />
              </div>
            </div>

            <div mix={panelEntrance}>
              <CategoryBreakdown data={data} filtered={filtered} />
            </div>

            <div mix={panelEntrance}>
              <VideoList
                data={data}
                filtered={filtered}
                activeGenreName={activeCategoryName}
                activeHour={null}
                onClearAll={clearFilters}
              />
            </div>

            <footer mix={footerStyle}>
              <span>YOUTUBE TRENDING CONSOLE · v1</span>
              <span>
                DATA ·{' '}
                <a href="https://youtubetrending.gerardomarr.com/docs" mix={footerLinkStyle}>
                  API DOCS
                </a>
              </span>
            </footer>
          </div>
        </div>
      )
    }
  },
)

const rootStyle = css({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100vh',
})

const contentStyle = css({
  padding: '20px 24px 48px',
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
  maxWidth: '1440px',
  width: '100%',
  margin: '0 auto',
})

const gridStyle = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '20px',
  '@media (max-width: 900px)': {
    gridTemplateColumns: '1fr',
  },
})

const panelEntrance = animateEntrance({
  opacity: 0,
  transform: 'translateY(6px)',
  ...spring('snappy'),
})

const footerStyle = css({
  display: 'flex',
  justifyContent: 'space-between',
  padding: '16px 4px 0',
  borderTop: '1px solid var(--rule)',
  color: 'var(--muted)',
  fontSize: '10px',
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
})

const footerLinkStyle = css({
  color: 'var(--ink)',
  textDecoration: 'none',
  borderBottom: '1px solid var(--rule-strong)',
  '&:hover': { color: 'var(--accent)', borderColor: 'var(--accent)' },
})

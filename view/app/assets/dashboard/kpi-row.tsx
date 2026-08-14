import { css, type Handle } from 'remix/ui'

import { HEADING_FONT, MONO_FONT, labelStyle } from './tokens.ts'
import { fmtCompact, fmtPct } from './format.ts'
import { Skeleton } from './skeleton.tsx'
import type { PanelData, TrendingVideo } from './types.ts'

export interface KpiRowProps {
  data: PanelData
  filtered: TrendingVideo[] | null
  sampleSize: number
  hasClientFilter: boolean
  activeGenreName: string | null
  rangeDays: number
}

export function KpiRow(handle: Handle<KpiRowProps>) {
  return () => {
    let { data, filtered, sampleSize, hasClientFilter, activeGenreName, rangeDays } = handle.props
    let meta = data.trending?.meta
    let summary = data.stats?.data?.summary
    let series = data.timeseries?.data ?? null

    // Market-level aggregates (no client filter applied).
    let marketVideos = meta?.distinct_videos ?? summary?.distinct_videos ?? null
    let marketViews = summary?.total_views ?? null
    let marketObs = meta?.observations ?? summary?.observations ?? null
    let marketChannels = summary?.distinct_channels ?? null

    // Filtered aggregates from the fetched trending rows. With the 20K limit,
    // this is usually the whole market; occasionally still a top-N slice for
    // very large windows.
    let sampleVideos = filtered?.length ?? null
    let sampleViews = filtered
      ? filtered.reduce((s, v) => s + (v.metrics.views ?? 0), 0)
      : null
    let sampleChannels = filtered
      ? new Set(filtered.map((v) => v.channel.id)).size
      : null

    // Primary values swap depending on whether a filter is active. When filtered,
    // the numbers reflect what the user sees in the list; when not, the numbers
    // reflect the whole market/range.
    let videos = hasClientFilter ? sampleVideos : marketVideos
    let totalViews = hasClientFilter ? sampleViews : marketViews
    let channels = hasClientFilter ? sampleChannels : marketChannels

    let avgEngagement =
      filtered && filtered.length > 0
        ? filtered.reduce((s, v) => s + (v.metrics.engagement_rate ?? 0), 0) / filtered.length
        : null

    // Delta: single-day compares latest vs prior 7-day mean; range mode compares
    // range mean vs the same-length window immediately prior.
    let latest: number | null = null
    let baseline: number | null = null
    if (series && series.length > 0) {
      if (rangeDays === 1) {
        let last = series[series.length - 1]!
        let prev = series.slice(-8, -1)
        latest = last.total_views ?? null
        if (prev.length > 0) {
          baseline = prev.reduce((s, p) => s + (p.total_views ?? 0), 0) / prev.length
        }
      } else {
        let inRange = series.slice(-rangeDays)
        let priorLen = Math.min(rangeDays, Math.max(0, series.length - rangeDays))
        let prior = priorLen > 0 ? series.slice(-rangeDays - priorLen, -rangeDays) : []
        if (inRange.length > 0) {
          latest = inRange.reduce((s, p) => s + (p.total_views ?? 0), 0) / inRange.length
        }
        if (prior.length > 0) {
          baseline = prior.reduce((s, p) => s + (p.total_views ?? 0), 0) / prior.length
        }
      }
    }
    let delta =
      latest != null && baseline != null && baseline > 0 ? (latest - baseline) / baseline : null

    let deltaLabel =
      rangeDays === 1 ? 'Δ vs 7d avg views' : `Δ ${rangeDays}d vs prior ${rangeDays}d`
    let trendingLoaded = data.trending != null || data.errors.trending
    let statsLoaded = data.stats != null || data.errors.stats
    let timeseriesLoaded = data.timeseries != null || data.errors.timeseries

    // When the fetched sample equals the market count, filters are exact and we
    // just show "of N in market". When the sample is truncated (very large
    // window hitting the 20K row cap), we say so explicitly.
    let sampleIsFullMarket = marketVideos != null && sampleSize >= marketVideos
    let videosSubtitle =
      hasClientFilter && sampleVideos != null
        ? sampleIsFullMarket
          ? `of ${marketVideos!.toLocaleString()} in market`
          : `of top ${sampleSize.toLocaleString()} · ${marketVideos?.toLocaleString() ?? '—'} in market`
        : null
    let viewsSubtitle =
      hasClientFilter && sampleViews != null
        ? sampleIsFullMarket
          ? `filtered from ${marketViews != null ? fmtCompact(marketViews) : '—'}`
          : `top ${sampleSize.toLocaleString()} sum · ${marketViews != null ? fmtCompact(marketViews) : '—'} in market`
        : null
    let channelsSubtitle =
      hasClientFilter && sampleChannels != null
        ? sampleIsFullMarket
          ? `of ${marketChannels?.toLocaleString() ?? '—'} in market`
          : `in top ${sampleSize.toLocaleString()} · ${marketChannels?.toLocaleString() ?? '—'} in market`
        : null
    let engagementSubtitle =
      filtered && filtered.length > 0
        ? `mean of ${filtered.length.toLocaleString()} videos${hasClientFilter ? ' (filtered)' : ''}`
        : null

    return (
      <section mix={rowStyle} aria-label="Key performance indicators">
        <Kpi
          label={activeGenreName ? `Videos · ${activeGenreName}` : 'Videos tracked'}
          value={videos}
          subtitle={videosSubtitle}
          loading={!trendingLoaded && !statsLoaded}
          format="compact"
        />
        <Kpi
          label="Channels"
          value={channels}
          subtitle={channelsSubtitle}
          loading={!trendingLoaded && !statsLoaded}
          format="compact"
        />
        <Kpi
          label="Total views"
          value={totalViews}
          subtitle={viewsSubtitle}
          loading={!statsLoaded && !trendingLoaded}
          format="compact"
        />
        <Kpi
          label="Avg engagement"
          value={avgEngagement}
          subtitle={engagementSubtitle}
          loading={!trendingLoaded}
          format="pct"
        />
        <Kpi
          label="Observations"
          value={marketObs}
          loading={!trendingLoaded && !statsLoaded}
          format="compact"
        />
        <Kpi
          label={deltaLabel}
          value={delta}
          loading={!timeseriesLoaded}
          format="delta"
        />
      </section>
    )
  }
}

interface KpiProps {
  label: string
  value: number | null
  subtitle?: string | null
  loading: boolean
  format: 'compact' | 'pct' | 'delta'
}

function Kpi(handle: Handle<KpiProps>) {
  return () => {
    let { label, value, subtitle, loading, format } = handle.props

    if (loading) {
      return (
        <div mix={cellStyle}>
          <span mix={labelStyle}>{label}</span>
          <Skeleton width="120px" height="34px" />
        </div>
      )
    }

    let display: string
    let color = 'var(--ink)'
    if (value == null) {
      display = '—'
      color = 'var(--muted)'
    } else if (format === 'compact') {
      display = fmtCompact(value)
    } else if (format === 'pct') {
      display = fmtPct(value)
    } else {
      display = (value >= 0 ? '+' : '') + fmtPct(value)
      color = value >= 0 ? 'var(--up)' : 'var(--down)'
    }

    return (
      <div mix={cellStyle}>
        <span mix={labelStyle}>{label}</span>
        <span mix={valueStyle} style={{ color }}>
          {display}
        </span>
        {subtitle ? <span mix={subtitleStyle}>{subtitle}</span> : null}
      </div>
    )
  }
}

const rowStyle = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
  gap: '1px',
  background: 'var(--rule)',
  border: '1px solid var(--rule)',
  '@media (max-width: 1200px)': {
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  },
  '@media (max-width: 640px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
})

const cellStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  padding: '16px 18px',
  background: 'var(--surface)',
  minHeight: '108px',
})

const valueStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '28px',
  fontWeight: 500,
  lineHeight: 1,
  letterSpacing: '-0.01em',
  fontVariantNumeric: 'tabular-nums',
})

const subtitleStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '10px',
  color: 'var(--muted)',
  letterSpacing: '0.02em',
  marginTop: '4px',
  lineHeight: 1.35,
})

// Keep HEADING_FONT reachable for tsc even if unused elsewhere
void HEADING_FONT

import { css, type Handle } from 'remix/ui'

import { PanelFrame } from './panel-frame.tsx'
import { HEADING_FONT, MONO_FONT, focusRingStyle } from './tokens.ts'
import type { PanelData, TrendingVideo } from './types.ts'

// -------- Longest trending (from /v1/stats/leaderboards.longest_trending) --------

export interface LongestTrendingProps {
  data: PanelData
  rangeDays: number
}

export function LongestTrending(handle: Handle<LongestTrendingProps>) {
  return () => {
    let { data, rangeDays } = handle.props

    if (data.errors.leaderboards) {
      return <PanelFrame title="Longest trending" state="error" />
    }
    if (!data.leaderboards) {
      return <PanelFrame title="Longest trending" state="loading" />
    }

    let rows = (data.leaderboards.data?.longest_trending ?? []).slice(0, 10)
    if (rows.length === 0) {
      return <PanelFrame title="Longest trending" state="empty" />
    }

    let sub =
      rangeDays > 1
        ? `days trending · out of ${rangeDays}`
        : 'days trending · single-day snapshot'

    return (
      <PanelFrame title="Longest trending" sub={sub} state="ready">
        <ol mix={listStyle}>
          {rows.map((v, i) => {
            let days = typeof v.value === 'number' ? v.value : null
            let valueLabel =
              days == null
                ? '—'
                : rangeDays > 1
                  ? `${days}d / ${rangeDays}`
                  : `${days}d`
            let progress = days != null && rangeDays > 0 ? Math.min(1, days / rangeDays) : null
            return (
              <TopListRow
                key={v.video_id}
                rank={i + 1}
                title={v.title ?? '(untitled)'}
                subtitle={v.channel_title ?? v.channel_id ?? ''}
                value={valueLabel}
                progress={progress}
                thumbnail={v.thumbnail}
                href={`https://www.youtube.com/watch?v=${v.video_id}`}
              />
            )
          })}
        </ol>
      </PanelFrame>
    )
  }
}

// -------- Widest reach (derived from filtered trending, sorted by reach.country_count) --------

export interface WidestReachProps {
  data: PanelData
  filtered: TrendingVideo[]
}

export function WidestReach(handle: Handle<WidestReachProps>) {
  return () => {
    let { data, filtered } = handle.props

    if (data.errors.trending) {
      return <PanelFrame title="Widest reach" state="error" />
    }
    if (!data.trending) {
      return <PanelFrame title="Widest reach" state="loading" />
    }

    let rows = filtered
      .filter((v) => (v.reach?.country_count ?? 0) > 0)
      .sort((a, b) => (b.reach?.country_count ?? 0) - (a.reach?.country_count ?? 0))
      .slice(0, 10)

    if (rows.length === 0) {
      return <PanelFrame title="Widest reach" state="empty" />
    }

    let maxReach = rows[0]!.reach?.country_count ?? 1

    return (
      <PanelFrame title="Widest reach" sub="trending across the most countries" state="ready">
        <ol mix={listStyle}>
          {rows.map((v, i) => {
            let n = v.reach?.country_count ?? 0
            return (
              <TopListRow
                key={v.video_id}
                rank={i + 1}
                title={v.title ?? '(untitled)'}
                subtitle={`${v.channel.title ?? v.channel.id} · ${v.genre?.name ?? ''}`}
                value={`${n} 🌐`}
                progress={n / maxReach}
                thumbnail={v.thumbnail}
                href={v.url}
              />
            )
          })}
        </ol>
      </PanelFrame>
    )
  }
}

// -------- Shared row --------

function TopListRow(
  handle: Handle<{
    rank: number
    title: string
    subtitle: string
    value: string
    progress: number | null
    thumbnail: string | null
    href: string
  }>,
) {
  return () => {
    let { rank, title, subtitle, value, progress, thumbnail, href } = handle.props
    return (
      <li mix={rowLiStyle}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          mix={[rowStyle, focusRingStyle]}
          aria-label={`${title} — ${subtitle} — ${value}`}
        >
          <span mix={rankStyle}>#{String(rank).padStart(2, '0')}</span>
          {thumbnail ? (
            <img
              src={thumbnail}
              alt=""
              width={96}
              height={54}
              loading="lazy"
              decoding="async"
              mix={thumbStyle}
            />
          ) : (
            <span mix={[thumbStyle, css({ background: 'var(--rule)' })]} aria-hidden="true" />
          )}
          <span mix={mainStyle}>
            <span mix={titleStyle}>{title}</span>
            <span mix={subtitleStyle}>{subtitle}</span>
          </span>
          <span mix={valueWrapStyle}>
            {progress != null ? (
              <span
                aria-hidden="true"
                mix={progressTrackStyle}
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            ) : null}
            <span mix={valueStyle}>{value}</span>
          </span>
        </a>
      </li>
    )
  }
}

const listStyle = css({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  border: '1px solid var(--rule)',
  borderBottom: 'none',
  background: 'var(--surface)',
})

const rowLiStyle = css({
  borderBottom: '1px solid var(--rule)',
})

const rowStyle = css({
  display: 'grid',
  gridTemplateColumns: '44px 96px 1fr 80px',
  gap: '12px',
  alignItems: 'center',
  padding: '10px 14px',
  textDecoration: 'none',
  color: 'inherit',
  background: 'var(--surface)',
  transition: 'background 100ms ease',
  '&:hover': { background: 'var(--bg)' },
})

const rankStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '12px',
  color: 'var(--muted)',
  letterSpacing: '0.02em',
})

const thumbStyle = css({
  display: 'block',
  width: '96px',
  height: '54px',
  objectFit: 'cover',
  background: 'var(--rule)',
})

const mainStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '3px',
  minWidth: 0,
})

const titleStyle = css({
  fontFamily: HEADING_FONT,
  fontSize: '13px',
  fontWeight: 500,
  color: 'var(--ink)',
  lineHeight: 1.3,
  overflow: 'hidden',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
})

const subtitleStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '10px',
  color: 'var(--muted)',
  letterSpacing: '0.02em',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
})

const valueWrapStyle = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  height: '32px',
  padding: '0 8px',
  overflow: 'hidden',
})

const progressTrackStyle = css({
  position: 'absolute',
  left: 0,
  top: '25%',
  bottom: '25%',
  background: 'var(--accent-soft)',
  borderLeft: '2px solid var(--accent)',
  transition: 'width 280ms ease',
  zIndex: 0,
})

const valueStyle = css({
  position: 'relative',
  zIndex: 1,
  fontFamily: MONO_FONT,
  fontSize: '13px',
  fontWeight: 500,
  color: 'var(--ink)',
  letterSpacing: '0.02em',
  whiteSpace: 'nowrap',
})

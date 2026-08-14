import { css, on, type Handle } from 'remix/ui'

import { HEADING_FONT, MONO_FONT, focusRingStyle, labelStyle } from './tokens.ts'
import { fmtCompact, fmtDuration, fmtPct } from './format.ts'
import { Skeleton } from './skeleton.tsx'
import type { PanelData, TrendingVideo } from './types.ts'

export interface VideoListProps {
  data: PanelData
  filtered: TrendingVideo[]
  activeGenreName: string | null
  activeHour: number | null
  onClearAll: () => void
}

export function VideoList(handle: Handle<VideoListProps>) {
  return () => {
    let { data, filtered, activeGenreName, activeHour, onClearAll } = handle.props

    if (data.errors.trending) {
      return (
        <section mix={sectionStyle}>
          <Header count={null} active={null} onClear={onClearAll} />
          <div mix={emptyStyle}>Signal lost. Try again.</div>
        </section>
      )
    }

    let filterLabel = buildFilterLabel(activeGenreName, activeHour)

    return (
      <section mix={sectionStyle} aria-label="Ranked trending videos">
        <Header
          count={data.trending ? filtered.length : null}
          active={filterLabel}
          onClear={onClearAll}
        />
        <ol mix={listStyle}>
          {data.trending
            ? filtered.slice(0, 50).map((v, i) => <Row key={v.video_id} v={v} rank={i + 1} />)
            : Array.from({ length: 10 }, (_, i) => <SkeletonRow key={`sk-${i}`} n={i + 1} />)}
        </ol>
      </section>
    )
  }
}

function Header(handle: Handle<{ count: number | null; active: string | null; onClear: () => void }>) {
  return () => (
    <header mix={headerStyle}>
      <div mix={headerLeftStyle}>
        <h2 mix={headerTitleStyle}>Ranked feed</h2>
        <span mix={headerCountStyle}>
          {handle.props.count == null ? 'loading…' : `${handle.props.count.toLocaleString()} videos`}
        </span>
      </div>
      {handle.props.active ? (
        <button
          type="button"
          mix={[chipStyle, focusRingStyle, on('click', () => handle.props.onClear())]}
          aria-label="Clear all filters"
        >
          <span>{handle.props.active.toUpperCase()}</span>
          <span aria-hidden="true">× ESC</span>
        </button>
      ) : null}
    </header>
  )
}

function Row(handle: Handle<{ v: TrendingVideo; rank: number }>) {
  return () => {
    let { v, rank } = handle.props
    let thumb = v.thumbnail ?? ''

    return (
      <li mix={rowLiStyle}>
        <a
          href={v.url}
          target="_blank"
          rel="noopener noreferrer"
          mix={[rowStyle, focusRingStyle, on('click', () => { /* default */ })]}
        >
          <span mix={rankStyle}>#{String(rank).padStart(3, '0')}</span>
          {thumb ? (
            <img
              src={thumb}
              alt=""
              width={128}
              height={72}
              loading="lazy"
              decoding="async"
              mix={thumbStyle}
            />
          ) : (
            <span mix={thumbStyle} aria-hidden="true" />
          )}
          <span mix={mainStyle}>
            <span mix={titleStyle}>{v.title ?? '(untitled)'}</span>
            <span mix={metaStyle}>
              <span>{v.channel.title ?? v.channel.id}</span>
              <span aria-hidden="true">·</span>
              <span>{v.genre?.name ?? '—'}</span>
              <span aria-hidden="true">·</span>
              <span>{fmtDuration(v.duration_seconds)}</span>
            </span>
          </span>
          <span mix={numColStyle}>
            <span mix={labelStyle}>views</span>
            <span mix={numStyle}>{fmtCompact(v.metrics.views)}</span>
          </span>
          <span mix={numColStyle}>
            <span mix={labelStyle}>likes</span>
            <span mix={numStyle}>{fmtCompact(v.metrics.likes)}</span>
          </span>
          <span mix={numColStyle}>
            <span mix={labelStyle}>eng.</span>
            <span mix={numStyle}>{fmtPct(v.metrics.engagement_rate)}</span>
          </span>
          <span mix={rankBadge}>
            #{v.trending.country_rank}
          </span>
        </a>
      </li>
    )
  }
}

function SkeletonRow(handle: Handle<{ n: number }>) {
  return () => (
    <li mix={rowLiStyle}>
      <div mix={rowStyle}>
        <span mix={rankStyle}>#{String(handle.props.n).padStart(3, '0')}</span>
        <span mix={[thumbStyle, css({ background: 'var(--rule)' })]} aria-hidden="true" />
        <span mix={mainStyle}>
          <Skeleton width="60%" height="14px" />
          <Skeleton width="40%" height="10px" />
        </span>
        <span mix={numColStyle}>
          <Skeleton width="40px" height="16px" />
        </span>
        <span mix={numColStyle}>
          <Skeleton width="40px" height="16px" />
        </span>
        <span mix={numColStyle}>
          <Skeleton width="40px" height="16px" />
        </span>
        <span mix={rankBadge} aria-hidden="true">—</span>
      </div>
    </li>
  )
}

function buildFilterLabel(genre: string | null, hour: number | null): string | null {
  let parts: string[] = []
  if (genre) parts.push(genre)
  if (hour != null) parts.push(`${String(hour).padStart(2, '0')}:00`)
  return parts.length ? parts.join(' · ') : null
}

const sectionStyle = css({
  background: 'var(--surface)',
  border: '1px solid var(--rule)',
})

const headerStyle = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '16px',
  padding: '14px 20px',
  borderBottom: '1px solid var(--rule)',
})

const headerLeftStyle = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '12px',
})

const headerTitleStyle = css({
  margin: 0,
  fontFamily: HEADING_FONT,
  fontSize: '11px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.14em',
  color: 'var(--ink)',
})

const headerCountStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '11px',
  color: 'var(--muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
})

const chipStyle = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '10px',
  padding: '4px 10px',
  border: '1px solid var(--ink)',
  background: 'var(--ink)',
  color: 'var(--surface)',
  fontFamily: MONO_FONT,
  fontSize: '10px',
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  cursor: 'pointer',
  '&:hover': { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--ink)' },
})

const listStyle = css({
  listStyle: 'none',
  margin: 0,
  padding: 0,
})

const rowLiStyle = css({
  borderBottom: '1px solid var(--rule)',
  '&:last-child': { borderBottom: 'none' },
})

const rowStyle = css({
  display: 'grid',
  gridTemplateColumns: '60px 128px 1fr 76px 76px 76px 60px',
  gap: '16px',
  alignItems: 'center',
  padding: '12px 20px',
  textDecoration: 'none',
  color: 'inherit',
  background: 'var(--surface)',
  transition: 'background 100ms ease',
  '&:hover': { background: 'var(--bg)' },
  '@media (max-width: 900px)': {
    gridTemplateColumns: '48px 96px 1fr 64px 60px',
    '& > :nth-child(6), & > :nth-child(7)': { display: 'none' },
  },
})

const rankStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '13px',
  color: 'var(--muted)',
  letterSpacing: '0.02em',
})

const thumbStyle = css({
  display: 'block',
  width: '128px',
  height: '72px',
  objectFit: 'cover',
  background: 'var(--rule)',
  '@media (max-width: 900px)': { width: '96px', height: '54px' },
})

const mainStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  minWidth: 0,
})

const titleStyle = css({
  fontFamily: HEADING_FONT,
  fontSize: '15px',
  fontWeight: 500,
  color: 'var(--ink)',
  lineHeight: 1.3,
  overflow: 'hidden',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
})

const metaStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '11px',
  color: 'var(--muted)',
  display: 'flex',
  gap: '8px',
  letterSpacing: '0.02em',
})

const numColStyle = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-end',
  gap: '2px',
})

const numStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '15px',
  color: 'var(--ink)',
  letterSpacing: '0.01em',
})

const rankBadge = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '44px',
  padding: '4px 8px',
  border: '1px solid var(--rule-strong)',
  background: 'var(--bg)',
  color: 'var(--ink)',
  fontFamily: MONO_FONT,
  fontSize: '11px',
  letterSpacing: '0.04em',
})

const emptyStyle = css({
  padding: '48px 20px',
  textAlign: 'center',
  fontFamily: MONO_FONT,
  fontSize: '11px',
  color: 'var(--muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.14em',
})

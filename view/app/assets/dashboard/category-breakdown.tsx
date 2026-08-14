import { css, type Handle } from 'remix/ui'

import { fmtCompact, fmtPct } from './format.ts'
import { PanelFrame } from './panel-frame.tsx'
import { HEADING_FONT, MONO_FONT } from './tokens.ts'
import type { PanelData, TrendingVideo } from './types.ts'

export interface CategoryBreakdownProps {
  data: PanelData
  filtered: TrendingVideo[]
}

interface Row {
  id: number
  name: string
  videos: number
  pct: number
  engRate: number
  views: number
  likes: number
  comments: number
}

function buildRows(videos: TrendingVideo[]): Row[] {
  let groups = new Map<
    number,
    { name: string; n: number; eng: number; views: number; likes: number; comments: number }
  >()
  for (let v of videos) {
    let g = v.genre
    if (!g) continue
    let cur = groups.get(g.id)
    let m = v.metrics
    if (cur) {
      cur.n += 1
      cur.eng += m.engagement_rate ?? 0
      cur.views += m.views ?? 0
      cur.likes += m.likes ?? 0
      cur.comments += m.comments ?? 0
    } else {
      groups.set(g.id, {
        name: g.name,
        n: 1,
        eng: m.engagement_rate ?? 0,
        views: m.views ?? 0,
        likes: m.likes ?? 0,
        comments: m.comments ?? 0,
      })
    }
  }
  let total = videos.length
  return [...groups.entries()]
    .map(([id, x]) => ({
      id,
      name: x.name,
      videos: x.n,
      pct: total > 0 ? x.n / total : 0,
      engRate: x.n > 0 ? x.eng / x.n : 0,
      views: x.views,
      likes: x.likes,
      comments: x.comments,
    }))
    .sort((a, b) => b.videos - a.videos)
}

export function CategoryBreakdown(handle: Handle<CategoryBreakdownProps>) {
  return () => {
    let { data, filtered } = handle.props

    if (data.errors.trending) {
      return <PanelFrame title="Category breakdown" state="error" />
    }
    if (!data.trending) {
      return <PanelFrame title="Category breakdown" state="loading" />
    }
    let rows = buildRows(filtered)
    if (rows.length === 0) {
      return <PanelFrame title="Category breakdown" state="empty" />
    }

    let maxVideos = rows[0]!.videos

    return (
      <PanelFrame title="Category breakdown" sub={`${rows.length} categories`} state="ready">
        <div mix={tableWrap} role="region" aria-label="Category breakdown table">
          <table mix={tableStyle}>
            <thead>
              <tr>
                <th mix={[thStyle, thLeft]}>Category</th>
                <th mix={[thStyle, thRight]}>Videos</th>
                <th mix={[thStyle, thRight]}>% total</th>
                <th mix={[thStyle, thRight]}>Eng. rate</th>
                <th mix={[thStyle, thRight]}>Views</th>
                <th mix={[thStyle, thRight]}>Likes</th>
                <th mix={[thStyle, thRight]}>Comments</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} mix={trStyle}>
                  <td mix={[tdStyle, tdName]}>
                    <span mix={catNameStyle}>{r.name}</span>
                  </td>
                  <td mix={[tdStyle, tdRight]}>
                    <span mix={barCellStyle}>
                      <span
                        aria-hidden="true"
                        mix={barTrackStyle}
                        style={{
                          width: `${maxVideos > 0 ? (r.videos / maxVideos) * 100 : 0}%`,
                        }}
                      />
                      <span mix={numStyle}>{r.videos}</span>
                    </span>
                  </td>
                  <td mix={[tdStyle, tdRight, numStyle]}>{fmtPct(r.pct)}</td>
                  <td mix={[tdStyle, tdRight, numStyle]}>{fmtPct(r.engRate)}</td>
                  <td mix={[tdStyle, tdRight, numStyle]}>{fmtCompact(r.views)}</td>
                  <td mix={[tdStyle, tdRight, numStyle]}>{fmtCompact(r.likes)}</td>
                  <td mix={[tdStyle, tdRight, numStyle]}>{fmtCompact(r.comments)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PanelFrame>
    )
  }
}

const tableWrap = css({
  width: '100%',
  overflowX: 'auto',
})

const tableStyle = css({
  width: '100%',
  borderCollapse: 'collapse',
  fontFamily: MONO_FONT,
  fontSize: '13px',
})

const thStyle = css({
  fontFamily: HEADING_FONT,
  fontWeight: 700,
  fontSize: '10px',
  textTransform: 'uppercase',
  letterSpacing: '0.12em',
  color: 'var(--muted)',
  padding: '10px 14px',
  borderBottom: '1px solid var(--rule)',
  background: 'var(--bg)',
  position: 'sticky',
  top: 0,
})

const thLeft = css({ textAlign: 'left' })
const thRight = css({ textAlign: 'right' })

const trStyle = css({
  '&:hover td': { background: 'var(--bg)' },
})

const tdStyle = css({
  padding: '10px 14px',
  borderBottom: '1px solid var(--rule)',
  color: 'var(--ink)',
  verticalAlign: 'middle',
  transition: 'background 100ms ease',
})

const tdName = css({ textAlign: 'left' })
const tdRight = css({ textAlign: 'right', fontVariantNumeric: 'tabular-nums' })

const catNameStyle = css({
  fontFamily: HEADING_FONT,
  fontSize: '13px',
  fontWeight: 500,
  color: 'var(--ink)',
})

const numStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '13px',
  color: 'var(--ink)',
  fontVariantNumeric: 'tabular-nums',
})

const barCellStyle = css({
  position: 'relative',
  display: 'inline-block',
  minWidth: '90px',
  padding: '4px 8px',
  textAlign: 'right',
})

const barTrackStyle = css({
  position: 'absolute',
  left: 0,
  top: '30%',
  bottom: '30%',
  background: 'var(--accent-soft)',
  borderLeft: '2px solid var(--accent)',
  zIndex: 0,
  transition: 'width 260ms ease',
})

import { css, on, type Handle } from 'remix/ui'

import { MONO_FONT } from './tokens.ts'
import { EChartsMount } from './echarts-mount.tsx'
import { PanelFrame } from './panel-frame.tsx'
import type { CategoryRow, PanelData, TrendingVideo } from './types.ts'

export interface CategoryDistributionProps {
  data: PanelData
  filtered: TrendingVideo[]
  categories: CategoryRow[]
  activeCategoryId: number | null
  onCategoryClick: (id: number | null) => void
}

interface Bar {
  id: number
  name: string
  value: number
}

function buildBars(videos: TrendingVideo[]): Bar[] {
  let counts = new Map<number, { name: string; count: number }>()
  for (let v of videos) {
    let g = v.genre
    if (!g) continue
    let cur = counts.get(g.id)
    if (cur) cur.count += 1
    else counts.set(g.id, { name: g.name, count: 1 })
  }
  return [...counts.entries()]
    .map(([id, x]) => ({ id, name: x.name, value: x.count }))
    .sort((a, b) => b.value - a.value)
}

export function CategoryDistribution(handle: Handle<CategoryDistributionProps>) {
  return () => {
    let { data, filtered, activeCategoryId, onCategoryClick } = handle.props

    if (data.errors.trending) {
      return <PanelFrame title="Category distribution" state="error" />
    }
    if (!data.trending) {
      return <PanelFrame title="Category distribution" state="loading" />
    }

    let bars = buildBars(filtered)
    if (bars.length === 0) {
      return <PanelFrame title="Category distribution" state="empty" />
    }

    let activeIndex =
      activeCategoryId != null ? bars.findIndex((b) => b.id === activeCategoryId) : -1
    let activeBar = activeIndex >= 0 ? bars[activeIndex] : null
    // Bars are sorted descending, so index 0 always holds the max.

    let option = {
      grid: { left: 44, right: 20, top: 24, bottom: 96 },
      xAxis: {
        type: 'category',
        data: bars.map((b) => b.name),
        axisTick: { show: false, alignWithLabel: true },
        axisLine: { lineStyle: { color: '#E7E5E4' } },
        axisLabel: {
          color: '#6B7280',
          fontFamily: MONO_FONT,
          fontSize: 10,
          interval: 0,
          rotate: 32,
          margin: 12,
          formatter: (v: string) => (v.length > 16 ? v.slice(0, 15) + '…' : v),
        },
      },
      yAxis: {
        type: 'value',
        splitLine: { show: true, lineStyle: { color: '#F5F5F4', type: 'dashed' } },
        axisLabel: { color: '#6B7280', fontFamily: MONO_FONT, fontSize: 10 },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(245,165,36,0.10)' } },
        formatter: (params: Array<{ axisValue: string; value: number; dataIndex: number }>) => {
          let p = params[0]!
          let bar = bars[p.dataIndex]!
          let pct = filtered.length > 0 ? Math.round((bar.value / filtered.length) * 100) : 0
          return `<div style="font-family:${MONO_FONT};font-size:11px"><b>${bar.name}</b><br/>${bar.value} videos · ${pct}%</div>`
        },
      },
      series: [
        {
          type: 'bar',
          data: bars.map((b, i) => ({
            value: b.value,
            id: b.id,
            itemStyle: {
              color:
                activeIndex >= 0
                  ? i === activeIndex
                    ? '#F5A524'
                    : '#E7E5E4'
                  : i === 0
                    ? '#F5A524'
                    : '#171717',
            },
          })),
          barCategoryGap: '25%',
        },
      ],
    }

    return (
      <PanelFrame
        title="Category distribution"
        sub={
          activeBar
            ? `${activeBar.name.toUpperCase()} · ${activeBar.value}`
            : `${bars.length} categories · click a bar to filter`
        }
        state="ready"
        filterChip={
          activeBar ? <FilterChip label={activeBar.name} onClear={() => onCategoryClick(null)} /> : null
        }
      >
        <EChartsMount
          option={option}
          height={280}
          ariaLabel="Video count per category, sorted descending"
          onClick={(p) => {
            let idx = p.dataIndex
            let bar = bars[idx]
            if (!bar) return
            onCategoryClick(bar.id === activeCategoryId ? null : bar.id)
          }}
        />
      </PanelFrame>
    )
  }
}

function FilterChip(handle: Handle<{ label: string; onClear: () => void }>) {
  return () => (
    <button
      type="button"
      mix={[chipStyle, on('click', () => handle.props.onClear())]}
      aria-label={`Clear ${handle.props.label} filter`}
    >
      <span>{handle.props.label.toUpperCase()}</span>
      <span aria-hidden="true">×</span>
    </button>
  )
}

const chipStyle = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  padding: '4px 8px',
  border: '1px solid var(--ink)',
  background: 'var(--ink)',
  color: 'var(--surface)',
  fontFamily: MONO_FONT,
  fontSize: '10px',
  letterSpacing: '0.14em',
  cursor: 'pointer',
  '&:hover': { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--ink)' },
  '&:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
})

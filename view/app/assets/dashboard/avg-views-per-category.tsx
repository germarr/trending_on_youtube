import type { Handle } from 'remix/ui'

import { MONO_FONT } from './tokens.ts'
import { EChartsMount } from './echarts-mount.tsx'
import { PanelFrame } from './panel-frame.tsx'
import type { PanelData, TrendingVideo } from './types.ts'

export interface AvgViewsPerCategoryProps {
  data: PanelData
  filtered: TrendingVideo[]
}

interface Row {
  name: string
  avg: number
  n: number
}

function buildRows(videos: TrendingVideo[]): Row[] {
  let groups = new Map<number, { name: string; sum: number; n: number }>()
  for (let v of videos) {
    let g = v.genre
    if (!g) continue
    let views = v.metrics.views ?? 0
    let cur = groups.get(g.id)
    if (cur) {
      cur.sum += views
      cur.n += 1
    } else {
      groups.set(g.id, { name: g.name, sum: views, n: 1 })
    }
  }
  return [...groups.values()]
    .map((x) => ({ name: x.name, avg: x.n > 0 ? x.sum / x.n : 0, n: x.n }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 10)
    .reverse()
}

function fmtViews(v: number): string {
  return v >= 1e9
    ? `${(v / 1e9).toFixed(1)}B`
    : v >= 1e6
      ? `${(v / 1e6).toFixed(1)}M`
      : v >= 1e3
        ? `${Math.round(v / 1e3)}K`
        : String(Math.round(v))
}

export function AvgViewsPerCategory(handle: Handle<AvgViewsPerCategoryProps>) {
  return () => {
    let { data, filtered } = handle.props

    if (data.errors.trending) {
      return <PanelFrame title="Avg views per category" state="error" />
    }
    if (!data.trending) {
      return <PanelFrame title="Avg views per category" state="loading" />
    }
    let rows = buildRows(filtered)
    if (rows.length === 0) {
      return <PanelFrame title="Avg views per category" state="empty" />
    }

    let option = {
      grid: { left: 132, right: 40, top: 12, bottom: 24 },
      xAxis: {
        type: 'value',
        splitLine: { show: true, lineStyle: { color: '#F5F5F4', type: 'dashed' } },
        axisLabel: {
          color: '#6B7280',
          fontFamily: MONO_FONT,
          fontSize: 10,
          formatter: (v: number) => fmtViews(v),
        },
      },
      yAxis: {
        type: 'category',
        data: rows.map((r) => (r.name.length > 18 ? r.name.slice(0, 17) + '…' : r.name)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#E7E5E4' } },
        axisLabel: { color: '#171717', fontFamily: MONO_FONT, fontSize: 11 },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(245,165,36,0.10)' } },
        formatter: (params: Array<{ axisValue: string; value: number; dataIndex: number }>) => {
          let p = params[0]!
          let row = rows[p.dataIndex]!
          return `<div style="font-family:${MONO_FONT};font-size:11px"><b>${row.name}</b><br/>${fmtViews(row.avg)} avg views · ${row.n} videos</div>`
        },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((r, i) => ({
            value: Math.round(r.avg),
            itemStyle: { color: i === rows.length - 1 ? '#F5A524' : '#171717' },
          })),
          barCategoryGap: '30%',
        },
      ],
    }

    return (
      <PanelFrame title="Avg views per category" sub={`top ${rows.length}`} state="ready">
        <EChartsMount option={option} height={280} ariaLabel="Average views per category" />
      </PanelFrame>
    )
  }
}

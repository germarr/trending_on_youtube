import type { Handle } from 'remix/ui'

import { MONO_FONT } from './tokens.ts'
import { EChartsMount } from './echarts-mount.tsx'
import { PanelFrame } from './panel-frame.tsx'
import type { PanelData, TrendingVideo } from './types.ts'

export interface TopChannelsProps {
  data: PanelData
  filtered: TrendingVideo[]
}

export function TopChannels(handle: Handle<TopChannelsProps>) {
  return () => {
    let { data, filtered } = handle.props

    if (data.errors.leaderboards && data.errors.trending) {
      return <PanelFrame title="Top channels" state="error" />
    }
    if (!data.trending) {
      return <PanelFrame title="Top channels" state="loading" />
    }

    let byChannel = new Map<string, { title: string; videos: number; views: number }>()
    for (let v of filtered) {
      let key = v.channel.id
      let cur = byChannel.get(key)
      let views = v.metrics.views ?? 0
      if (cur) {
        cur.videos += 1
        cur.views += views
      } else {
        byChannel.set(key, { title: v.channel.title ?? key, videos: 1, views })
      }
    }

    let rows = [...byChannel.values()]
      .sort((a, b) => b.views - a.views)
      .slice(0, 8)
      .reverse()

    if (rows.length === 0) {
      return <PanelFrame title="Top channels" state="empty" />
    }

    let option = {
      grid: { left: 140, right: 40, top: 12, bottom: 24 },
      xAxis: {
        type: 'value',
        splitLine: { show: true, lineStyle: { color: '#F5F5F4', type: 'dashed' } },
        axisLabel: {
          color: '#6B7280',
          fontFamily: MONO_FONT,
          fontSize: 10,
          formatter: (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${Math.round(v / 1e6)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : String(v)),
        },
      },
      yAxis: {
        type: 'category',
        data: rows.map((r) => trim(r.title, 22)),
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
          return `<div style="font-family:${MONO_FONT};font-size:11px"><b>${row.title}</b><br/>${row.views.toLocaleString()} views · ${row.videos} videos</div>`
        },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((r, i) => ({
            value: r.views,
            itemStyle: { color: i === rows.length - 1 ? '#F5A524' : '#171717' },
          })),
          barCategoryGap: '35%',
        },
      ],
    }

    return (
      <PanelFrame title="Top channels" sub={`by views · top ${rows.length}`} state="ready">
        <EChartsMount option={option} height={280} ariaLabel="Top channels by views" />
      </PanelFrame>
    )
  }
}

function trim(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}

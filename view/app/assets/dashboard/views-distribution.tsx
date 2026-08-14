import type { Handle } from 'remix/ui'

import { MONO_FONT } from './tokens.ts'
import { EChartsMount } from './echarts-mount.tsx'
import { PanelFrame } from './panel-frame.tsx'
import type { PanelData, TrendingVideo } from './types.ts'

export interface ViewsDistributionProps {
  data: PanelData
  filtered: TrendingVideo[]
}

interface Bucket {
  label: string
  min: number
  max: number | null
}

const BUCKETS: Bucket[] = [
  { label: '0–100K', min: 0, max: 100_000 },
  { label: '100K–500K', min: 100_000, max: 500_000 },
  { label: '500K–1M', min: 500_000, max: 1_000_000 },
  { label: '1M–5M', min: 1_000_000, max: 5_000_000 },
  { label: '5M–10M', min: 5_000_000, max: 10_000_000 },
  { label: '10M+', min: 10_000_000, max: null },
]

function bucketOf(views: number | null): number {
  if (views == null || Number.isNaN(views)) return -1
  for (let i = 0; i < BUCKETS.length; i++) {
    let b = BUCKETS[i]!
    if (b.max == null) {
      if (views >= b.min) return i
    } else if (views >= b.min && views < b.max) {
      return i
    }
  }
  return -1
}

export function ViewsDistribution(handle: Handle<ViewsDistributionProps>) {
  return () => {
    let { data, filtered } = handle.props

    if (data.errors.trending) {
      return <PanelFrame title="Views distribution" state="error" />
    }
    if (!data.trending) {
      return <PanelFrame title="Views distribution" state="loading" />
    }
    if (filtered.length === 0) {
      return <PanelFrame title="Views distribution" state="empty" />
    }

    let counts = new Array<number>(BUCKETS.length).fill(0)
    for (let v of filtered) {
      let i = bucketOf(v.metrics.views)
      if (i >= 0) counts[i] += 1
    }

    let maxIdx = 0
    for (let i = 1; i < counts.length; i++) if (counts[i]! > counts[maxIdx]!) maxIdx = i

    let option = {
      grid: { left: 40, right: 20, top: 24, bottom: 40 },
      xAxis: {
        type: 'category',
        data: BUCKETS.map((b) => b.label),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#E7E5E4' } },
        axisLabel: {
          color: '#6B7280',
          fontFamily: MONO_FONT,
          fontSize: 10,
          interval: 0,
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
        formatter: (params: Array<{ axisValue: string; value: number }>) => {
          let p = params[0]!
          let pct = filtered.length > 0 ? Math.round((p.value / filtered.length) * 100) : 0
          return `<div style="font-family:${MONO_FONT};font-size:11px"><b>${p.axisValue} views</b><br/>${p.value} videos · ${pct}%</div>`
        },
      },
      series: [
        {
          type: 'bar',
          data: counts.map((v, i) => ({
            value: v,
            itemStyle: { color: i === maxIdx ? '#F5A524' : '#171717' },
          })),
          barCategoryGap: '25%',
        },
      ],
    }

    return (
      <PanelFrame title="Views distribution" sub={`${filtered.length} videos`} state="ready">
        <EChartsMount option={option} height={260} ariaLabel="Distribution of videos by view count bucket" />
      </PanelFrame>
    )
  }
}

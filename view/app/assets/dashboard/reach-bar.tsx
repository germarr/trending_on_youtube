import type { Handle } from 'remix/ui'

import { MONO_FONT } from './tokens.ts'
import type { Country } from './types.ts'
import { EChartsMount } from './echarts-mount.tsx'
import { PanelFrame } from './panel-frame.tsx'
import type { PanelData, TrendingVideo } from './types.ts'

export interface ReachBarProps {
  data: PanelData
  filtered: TrendingVideo[]
  countries: Country[]
  currentCountry: string
}

export function ReachBar(handle: Handle<ReachBarProps>) {
  return () => {
    let { data, filtered, countries, currentCountry } = handle.props

    if (data.errors.trending) {
      return <PanelFrame title="Cross-border reach" state="error" />
    }
    if (!data.trending) {
      return <PanelFrame title="Cross-border reach" state="loading" />
    }

    let counts = new Map<string, number>()
    for (let v of filtered) {
      let reach = v.reach?.countries ?? []
      for (let cc of reach) {
        if (cc === currentCountry) continue
        counts.set(cc, (counts.get(cc) ?? 0) + 1)
      }
    }

    let nameMap = new Map(countries.map((c) => [c.code, c.name] as const))
    let rows = [...counts.entries()]
      .map(([code, count]) => ({ code, count, name: nameMap.get(code) ?? code }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
      .reverse()

    if (rows.length === 0) {
      return (
        <PanelFrame title="Cross-border reach" state="empty" />
      )
    }

    let option = {
      grid: { left: 100, right: 32, top: 12, bottom: 24 },
      xAxis: {
        type: 'value',
        splitLine: { show: true, lineStyle: { color: '#F5F5F4', type: 'dashed' } },
        axisLabel: { color: '#6B7280', fontFamily: MONO_FONT, fontSize: 10 },
      },
      yAxis: {
        type: 'category',
        data: rows.map((r) => `${r.code} · ${r.name}`),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#E7E5E4' } },
        axisLabel: { color: '#171717', fontFamily: MONO_FONT, fontSize: 11 },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(245,165,36,0.10)' } },
        formatter: (params: Array<{ axisValue: string; value: number }>) => {
          let p = params[0]!
          return `<div style="font-family:${MONO_FONT};font-size:11px"><b>${p.axisValue}</b><br/>${p.value} videos also trended here</div>`
        },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((r) => r.count),
          itemStyle: { color: '#F5A524' },
          barCategoryGap: '40%',
        },
      ],
    }

    return (
      <PanelFrame
        title="Cross-border reach"
        sub={`Top ${rows.length} · shared trend`}
        state="ready"
      >
        <EChartsMount
          option={option}
          height={280}
          ariaLabel="Top countries where the same videos also trended"
        />
      </PanelFrame>
    )
  }
}

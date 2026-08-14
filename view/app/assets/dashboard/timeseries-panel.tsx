import type { Handle } from 'remix/ui'

import { MONO_FONT } from './tokens.ts'
import { EChartsMount } from './echarts-mount.tsx'
import { PanelFrame } from './panel-frame.tsx'
import type { PanelData } from './types.ts'

export interface TimeseriesPanelProps {
  data: PanelData
  focusDate: string
  rangeDays: number
}

export function TimeseriesPanel(handle: Handle<TimeseriesPanelProps>) {
  return () => {
    let { data, focusDate, rangeDays } = handle.props
    let title = rangeDays > 1 ? `${rangeDays}-day trend` : '14-day trend'

    if (data.errors.timeseries) {
      return <PanelFrame title={title} state="error" />
    }
    if (!data.timeseries) {
      return <PanelFrame title={title} state="loading" />
    }

    let series = data.timeseries.data ?? []
    if (series.length === 0) {
      return <PanelFrame title={title} state="empty" />
    }

    let hasViews = series.some((p) => p.total_views != null)
    let values = series.map((p) => (hasViews ? p.total_views : p.observations) ?? 0)

    let option = {
      grid: { left: 56, right: 20, top: 24, bottom: 28 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: series.map((p) => p.date.slice(5)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#E7E5E4' } },
        axisLabel: {
          color: '#6B7280',
          fontFamily: MONO_FONT,
          fontSize: 10,
          interval: Math.max(0, Math.floor(series.length / 7) - 1),
        },
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitLine: { show: true, lineStyle: { color: '#F5F5F4', type: 'dashed' } },
        axisLabel: {
          color: '#6B7280',
          fontFamily: MONO_FONT,
          fontSize: 10,
          formatter: (v: number) =>
            v >= 1e9
              ? `${(v / 1e9).toFixed(1)}B`
              : v >= 1e6
                ? `${Math.round(v / 1e6)}M`
                : v >= 1e3
                  ? `${Math.round(v / 1e3)}K`
                  : String(v),
        },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: '#F5A524', width: 1 } },
      },
      series: [
        {
          name: hasViews ? 'Total views' : 'Observations',
          type: 'line',
          data: values,
          itemStyle: { color: '#F5A524' },
          lineStyle: { color: '#F5A524', width: 2 },
          areaStyle: { color: 'rgba(245,165,36,0.14)' },
          symbol: 'circle',
          symbolSize: 5,
          showSymbol: true,
          markLine: {
            symbol: 'none',
            silent: true,
            lineStyle: { color: '#171717', type: 'dashed', width: 1 },
            data: [{ xAxis: focusDate.slice(5), label: { show: false } }],
          },
        },
      ],
    }

    return (
      <PanelFrame title={title} sub="market total views" state="ready">
        <EChartsMount
          option={option}
          height={220}
          ariaLabel={`${series.length} day timeseries of total views`}
        />
      </PanelFrame>
    )
  }
}

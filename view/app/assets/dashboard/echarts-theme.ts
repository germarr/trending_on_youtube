import * as echarts from 'echarts'

let registered = false

export function registerBroadcastTheme(): void {
  if (registered) return
  registered = true

  echarts.registerTheme('broadcast', {
    color: [
      '#F5A524',
      '#171717',
      '#6B7280',
      '#D97706',
      '#404040',
      '#78716C',
      '#E7E5E4',
      '#10B981',
      '#DC2626',
    ],
    backgroundColor: 'transparent',
    textStyle: {
      fontFamily: "'IBM Plex Mono', ui-monospace, Menlo, monospace",
      color: '#171717',
      fontSize: 11,
    },
    title: {
      textStyle: {
        color: '#171717',
        fontFamily: "'IBM Plex Sans Condensed', system-ui, sans-serif",
        fontSize: 13,
        fontWeight: 600,
      },
    },
    grid: {
      left: 44,
      right: 12,
      top: 20,
      bottom: 24,
      containLabel: false,
    },
    categoryAxis: {
      axisLine: { lineStyle: { color: '#E7E5E4' } },
      axisTick: { lineStyle: { color: '#E7E5E4' } },
      axisLabel: {
        color: '#6B7280',
        fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
        fontSize: 10,
      },
      splitLine: { show: false },
    },
    valueAxis: {
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: '#6B7280',
        fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
        fontSize: 10,
      },
      splitLine: {
        show: true,
        lineStyle: { color: '#E7E5E4', type: 'dashed' },
      },
    },
    tooltip: {
      backgroundColor: '#FFFFFF',
      borderColor: '#171717',
      borderWidth: 1,
      padding: [8, 10],
      textStyle: {
        color: '#171717',
        fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
        fontSize: 11,
      },
      extraCssText: 'box-shadow: 0 4px 12px rgba(23,23,23,0.08); border-radius:0;',
    },
    line: {
      lineStyle: { width: 2 },
      symbolSize: 4,
      symbol: 'circle',
      smooth: false,
    },
    bar: {
      itemStyle: { borderRadius: 0 },
    },
    pie: {
      itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
    },
  } as unknown as Parameters<typeof echarts.registerTheme>[1])
}

export { echarts }

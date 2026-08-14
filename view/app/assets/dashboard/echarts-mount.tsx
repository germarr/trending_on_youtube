import { css, ref, type Handle } from 'remix/ui'

import { registerBroadcastTheme, echarts } from './echarts-theme.ts'

type EChartsInstance = ReturnType<typeof echarts.init>

export interface EChartsMountProps {
  option: unknown
  height?: number
  onClick?: (params: {
    componentType: string
    seriesType: string
    name: string
    value: unknown
    dataIndex: number
    data: unknown
  }) => void
  ariaLabel?: string
}

export function EChartsMount(handle: Handle<EChartsMountProps>) {
  let chart: EChartsInstance | null = null
  let hostNode: HTMLDivElement | null = null
  let clickHandler: ((params: unknown) => void) | null = null
  let resizeObserver: ResizeObserver | null = null

  function ensureChart(): void {
    if (typeof window === 'undefined') return
    if (!hostNode) return
    if (chart && !chart.isDisposed()) {
      // Chart exists and is healthy; just push the latest option.
      chart.setOption(handle.props.option as never, true)
      return
    }
    // (Re)create the chart.
    registerBroadcastTheme()
    chart = echarts.init(hostNode, 'broadcast', { renderer: 'canvas' })
    chart.setOption(handle.props.option as never, true)
    clickHandler = (params: unknown) => handle.props.onClick?.(params as never)
    chart.on('click', clickHandler)
    if (!resizeObserver) {
      resizeObserver = new ResizeObserver(() => chart?.resize())
      resizeObserver.observe(hostNode)
    }
  }

  // Attach cleanup once at component teardown.
  if (typeof window !== 'undefined') {
    handle.signal.addEventListener('abort', () => {
      resizeObserver?.disconnect()
      resizeObserver = null
      if (chart && clickHandler) chart.off('click', clickHandler)
      chart?.dispose()
      chart = null
      hostNode = null
    })
  }

  return () => {
    // After every render, verify the chart still has a canvas — if the
    // reconciler pruned it, rebuild.
    if (typeof window !== 'undefined' && hostNode) {
      handle.queueTask(() => {
        if (!hostNode) return
        let alive = chart && !chart.isDisposed() && !!hostNode.querySelector('canvas')
        if (!alive) {
          chart?.dispose()
          chart = null
          ensureChart()
        } else {
          chart!.setOption(handle.props.option as never, true)
        }
      })
    }

    return (
      <div
        role="img"
        aria-label={handle.props.ariaLabel ?? 'chart'}
        style={{ height: `${handle.props.height ?? 220}px` }}
        mix={[
          mountStyle,
          ref((node) => {
            hostNode = node as HTMLDivElement
            ensureChart()
          }),
        ]}
      />
    )
  }
}

const mountStyle = css({
  display: 'block',
  width: '100%',
  minWidth: '1px',
})

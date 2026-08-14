import { css, type Handle } from 'remix/ui'

export function DonutSpinner(handle: Handle<{ size?: number; label?: string }>) {
  return () => {
    let size = handle.props.size ?? 40
    let stroke = Math.max(2, Math.round(size / 10))
    let r = (size - stroke) / 2
    let c = size / 2
    let circumference = 2 * Math.PI * r
    let dash = circumference * 0.28

    return (
      <span
        role="status"
        aria-live="polite"
        aria-label={handle.props.label ?? 'Loading'}
        mix={css({
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: `${size}px`,
          height: `${size}px`,
          '@media (prefers-reduced-motion: no-preference)': {
            '& > svg': { animation: 'donut-spin 1.2s linear infinite' },
          },
          '@keyframes donut-spin': {
            from: { transform: 'rotate(0deg)' },
            to: { transform: 'rotate(360deg)' },
          },
        })}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke="var(--rule)"
            stroke-width={stroke}
          />
          <circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke="var(--accent)"
            stroke-width={stroke}
            stroke-linecap="round"
            stroke-dasharray={`${dash} ${circumference - dash}`}
            transform={`rotate(-90 ${c} ${c})`}
          />
        </svg>
      </span>
    )
  }
}

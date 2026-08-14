import { css, type Handle } from 'remix/ui'

export function Skeleton(handle: Handle<{ width?: string; height?: string; radius?: string }>) {
  return () => {
    let { width = '100%', height = '14px', radius = '2px' } = handle.props

    return (
      <span
        aria-hidden="true"
        mix={css({
          display: 'inline-block',
          background:
            'linear-gradient(90deg, var(--rule) 0%, var(--accent-soft) 50%, var(--rule) 100%)',
          backgroundSize: '200% 100%',
          borderRadius: radius,
          '@media (prefers-reduced-motion: no-preference)': {
            animation: 'skel-shimmer 1.8s ease-in-out infinite',
          },
          '@keyframes skel-shimmer': {
            '0%': { backgroundPosition: '200% 0' },
            '100%': { backgroundPosition: '-200% 0' },
          },
        })}
        style={{ width, height }}
      />
    )
  }
}

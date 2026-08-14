import { css } from 'remix/ui'

export const HEADING_FONT =
  "'IBM Plex Sans Condensed', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"

export const MONO_FONT =
  "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

export const tokens = {
  bg: '#F5F5F4',
  surface: '#FFFFFF',
  ink: '#171717',
  inkSoft: '#404040',
  muted: '#6B7280',
  rule: '#E7E5E4',
  ruleStrong: '#D6D3D1',
  accent: '#F5A524',
  accentSoft: '#FEF3C7',
  up: '#10B981',
  down: '#DC2626',
} as const

export const pageStyle = css({
  '--bg': tokens.bg,
  '--surface': tokens.surface,
  '--ink': tokens.ink,
  '--ink-soft': tokens.inkSoft,
  '--muted': tokens.muted,
  '--rule': tokens.rule,
  '--rule-strong': tokens.ruleStrong,
  '--accent': tokens.accent,
  '--accent-soft': tokens.accentSoft,
  '--up': tokens.up,
  '--down': tokens.down,
  '& *, & *::before, & *::after': { boxSizing: 'border-box' },
  margin: 0,
  minHeight: '100vh',
  background: 'var(--bg)',
  color: 'var(--ink)',
  fontFamily: HEADING_FONT,
  fontSize: '14px',
  lineHeight: 1.5,
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
  fontVariantNumeric: 'tabular-nums',
})

export const labelStyle = css({
  fontFamily: HEADING_FONT,
  fontSize: '11px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'var(--muted)',
})

export const monoStyle = css({
  fontFamily: MONO_FONT,
  fontVariantNumeric: 'tabular-nums',
})

export const cardStyle = css({
  background: 'var(--surface)',
  border: '1px solid var(--rule)',
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  position: 'relative',
  minHeight: '260px',
})

export const cardHeaderStyle = css({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: '12px',
  borderBottom: '1px solid var(--rule)',
  paddingBottom: '10px',
})

export const focusRingStyle = css({
  '&:focus-visible': {
    outline: '2px solid var(--accent)',
    outlineOffset: '2px',
  },
})

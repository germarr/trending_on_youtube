import { css, on, type Handle, type RemixNode } from 'remix/ui'

import { HEADING_FONT, MONO_FONT, cardHeaderStyle, cardStyle } from './tokens.ts'
import { DonutSpinner } from './donut-spinner.tsx'

export interface PanelFrameProps {
  title: string
  sub?: string
  state: 'loading' | 'error' | 'empty' | 'ready'
  onRetry?: () => void
  children?: RemixNode
  filterChip?: RemixNode
}

export function PanelFrame(handle: Handle<PanelFrameProps>) {
  return () => {
    let { title, sub, state, onRetry, children, filterChip } = handle.props

    return (
      <section mix={cardStyle}>
        <header mix={cardHeaderStyle}>
          <div mix={titleWrap}>
            <h2 mix={titleStyle}>{title}</h2>
            {sub ? <span mix={subStyle}>{sub}</span> : null}
          </div>
          {filterChip ? <div mix={filterChipSlot}>{filterChip}</div> : null}
        </header>
        <div mix={bodyStyle}>
          {state === 'loading' ? (
            <div mix={placeholder}>
              <DonutSpinner size={44} label={`Loading ${title}`} />
            </div>
          ) : state === 'error' ? (
            <div mix={placeholder}>
              <span mix={placeholderText}>Signal lost.</span>
              {onRetry ? (
                <button
                  type="button"
                  mix={[retryButton, on('click', () => onRetry())]}
                >
                  Retry
                </button>
              ) : null}
            </div>
          ) : state === 'empty' ? (
            <div mix={placeholder}>
              <span mix={placeholderText}>No data for this window.</span>
            </div>
          ) : (
            children
          )}
        </div>
      </section>
    )
  }
}

const titleWrap = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '10px',
})

const titleStyle = css({
  margin: 0,
  fontFamily: HEADING_FONT,
  fontSize: '11px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.14em',
  color: 'var(--ink)',
})

const subStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '10px',
  color: 'var(--muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
})

const bodyStyle = css({
  position: 'relative',
  minHeight: '200px',
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 auto',
})

const placeholder = css({
  flex: 1,
  minHeight: '180px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '12px',
  color: 'var(--muted)',
})

const placeholderText = css({
  fontFamily: MONO_FONT,
  fontSize: '11px',
  textTransform: 'uppercase',
  letterSpacing: '0.14em',
})

const retryButton = css({
  appearance: 'none',
  border: '1px solid var(--rule-strong)',
  background: 'var(--surface)',
  color: 'var(--ink)',
  fontFamily: MONO_FONT,
  fontSize: '11px',
  textTransform: 'uppercase',
  letterSpacing: '0.1em',
  padding: '6px 10px',
  cursor: 'pointer',
  '&:hover': { borderColor: 'var(--accent)', color: 'var(--accent)' },
})

const filterChipSlot = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
})

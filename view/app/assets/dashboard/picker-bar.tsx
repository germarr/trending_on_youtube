import { css, on, type Handle } from 'remix/ui'
import { Option, Select } from 'remix/ui/select'
import { onSelectChange } from 'remix/ui/select/primitives'

import { HEADING_FONT, MONO_FONT, focusRingStyle, labelStyle } from './tokens.ts'
import type { CategoryRow, Country, DurationBucket, FormatFilter } from './types.ts'
import { DURATION_BUCKETS } from './types.ts'
import { daysBetween, fmtDate, shiftDate, todayIso } from './format.ts'

const FORMAT_OPTIONS: Array<{ id: FormatFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'videos', label: 'Videos' },
]

const MAX_RANGE_DAYS = 90

const RANGE_PRESETS: Array<{ id: string; label: string; days: number }> = [
  { id: 'today', label: 'Today', days: 1 },
  { id: 'last3', label: 'Last 3 days', days: 3 },
  { id: 'week', label: 'Last week', days: 7 },
  { id: 'month', label: 'Last month', days: 30 },
]

function matchPreset(from: string, to: string): string | null {
  let today = todayIso()
  if (to !== today) return null
  let n = daysBetween(from, to)
  let hit = RANGE_PRESETS.find((p) => p.days === n)
  return hit ? hit.id : null
}

function applyPreset(id: string): { from: string; to: string } {
  let preset = RANGE_PRESETS.find((p) => p.id === id) ?? RANGE_PRESETS[0]!
  let to = todayIso()
  let from = shiftDate(to, -(preset.days - 1))
  return { from, to }
}

/**
 * Clamp the from date so the range never exceeds MAX_RANGE_DAYS days. If it does,
 * snap `from` forward.
 */
function clampFrom(from: string, to: string): string {
  let n = daysBetween(from, to)
  if (n > MAX_RANGE_DAYS) return shiftDate(to, -(MAX_RANGE_DAYS - 1))
  return from
}

export interface PickerBarProps {
  country: string
  dateFrom: string
  dateTo: string
  countries: Country[]
  categories: CategoryRow[]
  categoryId: number | null
  durations: DurationBucket[]
  format: FormatFilter
  localOnly: boolean
  isLive: boolean
  observations: number | null
  distinctVideos: number | null
  onChange: (next: {
    country?: string
    dateFrom?: string
    dateTo?: string
    categoryId?: number | null
    durations?: DurationBucket[]
    format?: FormatFilter
    localOnly?: boolean
  }) => void
}

export function PickerBar(handle: Handle<PickerBarProps>) {
  let customMode = false

  return () => {
    let {
      country,
      dateFrom,
      dateTo,
      countries,
      categories,
      categoryId,
      durations,
      format,
      localOnly,
      isLive,
      observations,
      distinctVideos,
      onChange,
    } = handle.props
    let countryRow = countries.find((c) => c.code === country)
    let categoryRow = categoryId != null ? categories.find((c) => c.id === categoryId) : null
    let categoryLabel = categoryRow ? categoryRow.name : 'All categories'

    let activePreset = customMode ? null : matchPreset(dateFrom, dateTo)
    let rangeDays = daysBetween(dateFrom, dateTo)
    let showCustom = customMode || activePreset == null

    let summary =
      dateFrom === dateTo
        ? fmtDate(dateTo)
        : `${fmtDate(dateFrom)} — ${fmtDate(dateTo)}`

    return (
      <header mix={headerStyle}>
        <div mix={topRowStyle}>
          <div mix={brandStyle}>
            <span mix={brandMarkStyle} aria-hidden="true">
              ▲▼
            </span>
            <span mix={brandTextStyle}>Trending Console</span>
          </div>

          <div mix={statusStyle}>
            <span
              mix={css({
                width: '8px',
                height: '8px',
                borderRadius: '999px',
                background: isLive ? 'var(--accent)' : 'var(--muted)',
                '@media (prefers-reduced-motion: no-preference)': {
                  animation: isLive ? 'live-pulse 1.6s ease-in-out infinite' : undefined,
                },
                '@keyframes live-pulse': {
                  '0%,100%': { opacity: 1 },
                  '50%': { opacity: 0.35 },
                },
              })}
            />
            <span mix={statusTextStyle}>{isLive ? 'LIVE' : 'CACHED'}</span>
            <span mix={statusDivider} aria-hidden="true">
              //
            </span>
            <span mix={statusTextStyle}>
              {distinctVideos != null ? `${distinctVideos.toLocaleString()} VIDEOS` : '— VIDEOS'}
            </span>
            <span mix={statusDivider} aria-hidden="true">
              //
            </span>
            <span mix={statusTextStyle}>
              {observations != null ? `${observations.toLocaleString()} OBS` : '— OBS'}
            </span>
            <span mix={statusDivider} aria-hidden="true">
              //
            </span>
            <span mix={statusTextStyle}>
              {rangeDays === 1 ? 'SINGLE DAY' : `${rangeDays}-DAY RANGE`}
            </span>
          </div>
        </div>

        <div mix={pickerRowStyle}>
          <div mix={fieldStyle}>
            <label mix={labelStyle} for="picker-country">
              Market
            </label>
            <Select
              name="country"
              defaultValue={country}
              defaultLabel={countryRow ? `${countryRow.code} · ${countryRow.name}` : country}
              mix={[
                selectWrapStyle,
                onSelectChange((event) => {
                  if (event.value && event.value !== country) {
                    onChange({ country: event.value })
                  }
                }),
              ]}
            >
              {countries.map((c) => (
                <Option key={c.code} label={`${c.code} · ${c.name}`} value={c.code}>
                  {`${c.code} · ${c.name}`}
                </Option>
              ))}
            </Select>
          </div>

          <div mix={rangeFieldStyle}>
            <span mix={labelStyle}>Date range</span>
            <div mix={presetRow} role="group" aria-label="Date range presets">
              {RANGE_PRESETS.map((p) => {
                let active = activePreset === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    mix={[
                      presetChip,
                      focusRingStyle,
                      on('click', () => {
                        customMode = false
                        let { from, to } = applyPreset(p.id)
                        if (from !== dateFrom || to !== dateTo) {
                          onChange({ dateFrom: from, dateTo: to })
                        } else {
                          void handle.update()
                        }
                      }),
                    ]}
                    style={{
                      background: active ? 'var(--ink)' : 'var(--bg)',
                      color: active ? 'var(--surface)' : 'var(--ink)',
                      borderColor: active ? 'var(--ink)' : 'var(--rule-strong)',
                    }}
                  >
                    {p.label}
                  </button>
                )
              })}
              <button
                type="button"
                aria-pressed={showCustom && activePreset == null}
                mix={[
                  presetChip,
                  focusRingStyle,
                  on('click', () => {
                    customMode = true
                    void handle.update()
                  }),
                ]}
                style={{
                  background: showCustom && activePreset == null ? 'var(--accent)' : 'var(--bg)',
                  color: 'var(--ink)',
                  borderColor:
                    showCustom && activePreset == null ? 'var(--accent)' : 'var(--rule-strong)',
                }}
              >
                Custom
              </button>
            </div>
            {showCustom ? (
              <div mix={rangeInputsRow}>
                <input
                  // Key on the value so external clamps (e.g. 90d cap) re-mount
                  // the input with the corrected value. `ref` only fires once.
                  key={`from-${dateFrom}`}
                  id="picker-from"
                  type="date"
                  defaultValue={dateFrom}
                  max={dateTo}
                  aria-label="Start date"
                  mix={[
                    dateInputStyle,
                    focusRingStyle,
                    on('change', (event) => {
                      let value = (event.currentTarget as HTMLInputElement).value
                      if (!value) return
                      let clamped = clampFrom(value, dateTo)
                      if (clamped !== dateFrom) onChange({ dateFrom: clamped })
                    }),
                  ]}
                />
                <span aria-hidden="true" mix={rangeArrow}>→</span>
                <input
                  key={`to-${dateTo}`}
                  id="picker-to"
                  type="date"
                  defaultValue={dateTo}
                  min={dateFrom}
                  max={todayIso()}
                  aria-label="End date"
                  mix={[
                    dateInputStyle,
                    focusRingStyle,
                    on('change', (event) => {
                      let value = (event.currentTarget as HTMLInputElement).value
                      if (!value || value === dateTo) return
                      let clampedFrom = clampFrom(dateFrom, value)
                      onChange({ dateFrom: clampedFrom, dateTo: value })
                    }),
                  ]}
                />
              </div>
            ) : null}
          </div>

          <div mix={fieldStyle}>
            <label mix={labelStyle} for="picker-category">
              Category
            </label>
            <Select
              key={`cat-select-${categoryId ?? 'all'}-${categories.length}`}
              name="category"
              defaultValue={categoryId != null ? String(categoryId) : ''}
              defaultLabel={categoryLabel}
              mix={[
                selectWrapStyle,
                onSelectChange((event) => {
                  let raw = event.value
                  let next = raw === '' || raw == null ? null : Number(raw)
                  if (next !== categoryId) onChange({ categoryId: next })
                }),
              ]}
            >
              <Option label="All categories" value="">
                All categories
              </Option>
              {categories.map((c) => (
                <Option key={c.id} label={c.name} value={String(c.id)}>
                  {c.name}
                </Option>
              ))}
            </Select>
          </div>

          <div mix={fieldStyle}>
            <span mix={labelStyle}>Format</span>
            <div mix={segmentRow} role="radiogroup" aria-label="Video format filter">
              {FORMAT_OPTIONS.map((opt) => {
                let active = format === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    mix={[
                      segmentChip,
                      focusRingStyle,
                      on('click', () => {
                        if (opt.id !== format) onChange({ format: opt.id })
                      }),
                    ]}
                    style={{
                      background: active ? 'var(--ink)' : 'var(--bg)',
                      color: active ? 'var(--surface)' : 'var(--ink)',
                      borderColor: active ? 'var(--ink)' : 'var(--rule-strong)',
                    }}
                    title={
                      opt.id === 'shorts'
                        ? 'Videos under 3 minutes'
                        : opt.id === 'videos'
                          ? 'Videos 3 minutes or longer'
                          : 'All formats'
                    }
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div mix={fieldStyle}>
            <span mix={labelStyle}>Duration</span>
            <div mix={durationRow} role="group" aria-label="Duration filters">
              {DURATION_BUCKETS.map((b) => {
                let active = durations.includes(b.id)
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={active}
                    mix={[
                      durationChip,
                      focusRingStyle,
                      on('click', () => {
                        let next = active
                          ? durations.filter((d) => d !== b.id)
                          : [...durations, b.id]
                        onChange({ durations: next })
                      }),
                    ]}
                    style={{
                      background: active ? 'var(--ink)' : 'var(--bg)',
                      color: active ? 'var(--surface)' : 'var(--ink)',
                      borderColor: active ? 'var(--ink)' : 'var(--rule-strong)',
                    }}
                  >
                    {b.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div mix={fieldStyle}>
            <span mix={labelStyle}>Origin</span>
            <button
              type="button"
              aria-pressed={localOnly}
              mix={[
                localToggleStyle,
                focusRingStyle,
                on('click', () => onChange({ localOnly: !localOnly })),
              ]}
              style={{
                background: localOnly ? 'var(--accent)' : 'var(--bg)',
                color: localOnly ? 'var(--ink)' : 'var(--ink)',
                borderColor: localOnly ? 'var(--accent)' : 'var(--rule-strong)',
              }}
              title={localOnly ? `Only channels based in ${country}` : 'All channels'}
            >
              <span aria-hidden="true" mix={dotStyle} style={{
                background: localOnly ? 'var(--ink)' : 'var(--rule-strong)',
              }} />
              <span>Local only</span>
              <span mix={countryPill}>{country}</span>
            </button>
          </div>

          <div mix={summaryStyle}>
            <span mix={summaryLabelStyle}>Current</span>
            <span mix={summaryValueStyle}>
              {countryRow?.name.toUpperCase() ?? country}
            </span>
            <span mix={summarySubStyle}>{summary}</span>
          </div>
        </div>
      </header>
    )
  }
}

const headerStyle = css({
  background: 'var(--surface)',
  borderBottom: '1px solid var(--rule)',
  position: 'sticky',
  top: 0,
  zIndex: 10,
})

const topRowStyle = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 24px',
  borderBottom: '1px solid var(--rule)',
  fontFamily: MONO_FONT,
  fontSize: '11px',
  color: 'var(--muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  gap: '16px',
  flexWrap: 'wrap',
})

const brandStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
})

const brandMarkStyle = css({
  color: 'var(--accent)',
  fontFamily: MONO_FONT,
  fontSize: '12px',
  letterSpacing: '0.15em',
})

const brandTextStyle = css({
  fontFamily: HEADING_FONT,
  fontWeight: 700,
  color: 'var(--ink)',
  fontSize: '12px',
  letterSpacing: '0.14em',
})

const statusStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  flexWrap: 'wrap',
})

const statusTextStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '11px',
  fontWeight: 500,
  color: 'var(--ink)',
})

const statusDivider = css({
  color: 'var(--rule-strong)',
})

const pickerRowStyle = css({
  display: 'grid',
  gridTemplateColumns:
    'minmax(170px, 210px) minmax(300px, 400px) minmax(170px, 210px) minmax(160px, 200px) minmax(200px, auto) minmax(150px, 190px) 1fr',
  gap: '14px',
  alignItems: 'start',
  padding: '18px 24px',
  '@media (max-width: 1400px)': {
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  },
  '@media (max-width: 900px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
  '@media (max-width: 640px)': {
    gridTemplateColumns: '1fr',
  },
})

const fieldStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  minWidth: 0,
})

const rangeFieldStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  minWidth: 0,
})

const presetRow = css({
  display: 'flex',
  gap: '6px',
  flexWrap: 'wrap',
})

const presetChip = css({
  height: '32px',
  padding: '0 12px',
  border: '1px solid var(--rule-strong)',
  fontFamily: MONO_FONT,
  fontSize: '11px',
  letterSpacing: '0.04em',
  cursor: 'pointer',
  transition: 'background 120ms ease, color 120ms ease, border-color 120ms ease',
  '&:hover': { borderColor: 'var(--ink)' },
})

const rangeInputsRow = css({
  display: 'grid',
  gridTemplateColumns: '1fr auto 1fr',
  gap: '8px',
  alignItems: 'center',
})

const rangeArrow = css({
  fontFamily: MONO_FONT,
  color: 'var(--muted)',
  fontSize: '14px',
})

const selectWrapStyle = css({
  '& button': {
    width: '100%',
    height: '40px',
    padding: '0 12px',
    border: '1px solid var(--rule-strong)',
    borderRadius: '0',
    background: 'var(--bg)',
    fontFamily: MONO_FONT,
    fontSize: '13px',
    color: 'var(--ink)',
    letterSpacing: '0.02em',
    textAlign: 'left',
    cursor: 'pointer',
    outline: 'none',
    transition: 'border-color 120ms ease, background 120ms ease',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    '&:hover': {
      borderColor: 'var(--ink)',
      background: 'var(--surface)',
    },
    '&:focus-visible': {
      borderColor: 'var(--accent)',
      background: 'var(--surface)',
      outline: '2px solid var(--accent)',
      outlineOffset: '2px',
    },
    '&::after': {
      content: '"▾"',
      color: 'var(--muted)',
      fontSize: '11px',
    },
  },
})

const dateInputStyle = css({
  height: '32px',
  padding: '0 10px',
  border: '1px solid var(--rule-strong)',
  borderRadius: '0',
  background: 'var(--bg)',
  fontFamily: MONO_FONT,
  fontSize: '12px',
  color: 'var(--ink)',
  outline: 'none',
  width: '100%',
  transition: 'border-color 120ms ease, background 120ms ease',
  '&:focus': {
    borderColor: 'var(--accent)',
    background: 'var(--surface)',
  },
})

const durationRow = css({
  display: 'flex',
  gap: '6px',
  height: '40px',
  alignItems: 'center',
})

const segmentRow = css({
  display: 'inline-flex',
  height: '40px',
  alignItems: 'stretch',
  border: '1px solid var(--rule-strong)',
  overflow: 'hidden',
  '& > button + button': {
    borderLeft: '1px solid var(--rule-strong)',
  },
})

const segmentChip = css({
  border: 'none',
  padding: '0 14px',
  fontFamily: MONO_FONT,
  fontSize: '12px',
  letterSpacing: '0.06em',
  cursor: 'pointer',
  transition: 'background 120ms ease, color 120ms ease',
  minWidth: '52px',
})

const durationChip = css({
  height: '32px',
  padding: '0 10px',
  border: '1px solid var(--rule-strong)',
  fontFamily: MONO_FONT,
  fontSize: '11px',
  letterSpacing: '0.04em',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  transition: 'background 120ms ease, color 120ms ease, border-color 120ms ease',
  '&:hover': { borderColor: 'var(--ink)' },
})

const localToggleStyle = css({
  height: '40px',
  padding: '0 12px',
  border: '1px solid var(--rule-strong)',
  fontFamily: MONO_FONT,
  fontSize: '12px',
  letterSpacing: '0.04em',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '10px',
  justifyContent: 'flex-start',
  transition: 'background 120ms ease, color 120ms ease, border-color 120ms ease',
  '&:hover': { borderColor: 'var(--ink)' },
})

const dotStyle = css({
  width: '8px',
  height: '8px',
  borderRadius: '999px',
  flex: '0 0 auto',
  transition: 'background 120ms ease',
})

const countryPill = css({
  marginLeft: 'auto',
  padding: '2px 6px',
  fontFamily: MONO_FONT,
  fontSize: '10px',
  letterSpacing: '0.14em',
  background: 'rgba(23,23,23,0.10)',
  color: 'inherit',
  borderRadius: '2px',
})

const summaryStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  alignItems: 'flex-end',
  '@media (max-width: 1280px)': { alignItems: 'flex-start' },
})

const summaryLabelStyle = css({
  fontFamily: HEADING_FONT,
  fontSize: '10px',
  color: 'var(--muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.14em',
})

const summaryValueStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '18px',
  color: 'var(--ink)',
  letterSpacing: '0.02em',
})

const summarySubStyle = css({
  fontFamily: MONO_FONT,
  fontSize: '11px',
  color: 'var(--muted)',
  letterSpacing: '0.04em',
})

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat('en-US')
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })

export function fmtCompact(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—'
  return compact.format(n)
}

export function fmtFull(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—'
  return full.format(n)
}

export function fmtPct(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—'
  return percent.format(n)
}

export function fmtDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds)) return '—'
  let s = Math.floor(seconds)
  let h = Math.floor(s / 3600)
  let m = Math.floor((s % 3600) / 60)
  let ss = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
  return `${m}:${String(ss).padStart(2, '0')}`
}

const displayDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
})

export function fmtDate(iso: string): string {
  let [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  let dt = new Date(Date.UTC(y, m - 1, d))
  return displayDate.format(dt).toUpperCase()
}

export function shiftDate(iso: string, days: number): string {
  let [y, m, d] = iso.split('-').map(Number)
  let dt = new Date(Date.UTC(y!, m! - 1, d!))
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}

/**
 * Number of days in the closed range [from, to] (both inclusive).
 * Returns 1 when from === to.
 */
export function daysBetween(from: string, to: string): number {
  let [ay, am, ad] = from.split('-').map(Number)
  let [by, bm, bd] = to.split('-').map(Number)
  if (!ay || !am || !ad || !by || !bm || !bd) return 1
  let a = Date.UTC(ay, am - 1, ad)
  let b = Date.UTC(by, bm - 1, bd)
  return Math.round((b - a) / 86_400_000) + 1
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

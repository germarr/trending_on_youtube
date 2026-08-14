import { css, type Handle } from 'remix/ui'

import { DashboardRoot } from '../assets/dashboard-root.tsx'
import type { Country } from '../assets/dashboard/types.ts'
import { pageStyle } from '../assets/dashboard/tokens.ts'
import { Document } from './document.tsx'

export interface DashboardPageProps {
  country: string
  dateFrom: string
  dateTo: string
  countries: Country[]
}

export function DashboardPage(handle: Handle<DashboardPageProps>) {
  return () => {
    let { country, dateFrom, dateTo, countries } = handle.props
    let title =
      dateFrom === dateTo
        ? `Trending · ${country} · ${dateTo}`
        : `Trending · ${country} · ${dateFrom}…${dateTo}`
    return (
      <Document title={title}>
        <main mix={[pageStyle, mainStyle]}>
          <DashboardRoot
            country={country}
            dateFrom={dateFrom}
            dateTo={dateTo}
            countries={countries}
          />
        </main>
      </Document>
    )
  }
}

const mainStyle = css({
  display: 'block',
  padding: '0',
})

import { css, type Handle } from 'remix/ui'

import { DashboardRoot } from '../assets/dashboard-root.tsx'
import { pageStyle } from '../assets/dashboard/tokens.ts'
import { Document } from './document.tsx'

export function DashboardPage(handle: Handle) {
  return () => {
    void handle
    return (
      <Document title="Trending Console">
        <main mix={[pageStyle, mainStyle]}>
          <DashboardRoot />
        </main>
      </Document>
    )
  }
}

const mainStyle = css({
  display: 'block',
  padding: '0',
})

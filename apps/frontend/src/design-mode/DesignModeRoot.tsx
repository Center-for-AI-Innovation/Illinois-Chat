import React, { useEffect, useState, type ReactNode } from 'react'
import { MockAuthProvider } from './MockAuthProvider'
import { PersonaSwitcher } from './PersonaSwitcher'

/**
 * Replaces KeycloakProvider when NEXT_PUBLIC_DESIGN_MODE=true. It starts the
 * MSW browser worker, waits for it so no request slips through to the real
 * API routes, and then renders the app as a fake signed-in user.
 */
export default function DesignModeRoot({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void import('./browser').then(async ({ startDesignModeWorker }) => {
      await startDesignModeWorker()
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (!ready) return null

  return (
    <MockAuthProvider>
      {children}
      <PersonaSwitcher />
    </MockAuthProvider>
  )
}

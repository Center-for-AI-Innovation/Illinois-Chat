import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'

const ABORT = 'Route change aborted: unsaved changes.'

const pathOf = (url: string) => url.split(/[?#]/)[0]

/**
 * Warns before leaving with unsaved changes: the browser's own prompt for
 * reload or tab close, and `pendingUrl` (for the "Keep editing / Discard and
 * leave" dialog) for in-app navigation, Back and Forward included.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  const router = useRouter()
  // `viaHistory`: the leave came from Back/Forward, so leaving means going back again.
  const [pending, setPending] = useState<{
    url: string
    viaHistory: boolean
  } | null>(null)
  const bypass = useRef(false)

  useEffect(() => {
    if (!isDirty) return
    const here: unknown = window.history.state
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    const onRouteChangeStart = (url: string) => {
      if (bypass.current) return
      setPending({ url, viaHistory: false })
      router.events.emit(
        'routeChangeError',
        Object.assign(new Error(ABORT), { cancelled: true }),
        url,
        { shallow: false },
      )
      // Next.js cancels the navigation when a string is thrown.
      throw ABORT
    }
    // Link navigation rejects with the abort; it is expected, not an error.
    const onRejection = (e: PromiseRejectionEvent) => {
      if (e.reason === ABORT) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('unhandledrejection', onRejection)
    router.events.on('routeChangeStart', onRouteChangeStart)
    router.beforePopState(({ as }) => {
      if (bypass.current || pathOf(as) === pathOf(router.asPath)) return true
      // The browser has already moved the URL: put this page's entry back.
      window.history.pushState(here, '', router.asPath)
      setPending({ url: as, viaHistory: true })
      return false
    })
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('unhandledrejection', onRejection)
      router.events.off('routeChangeStart', onRouteChangeStart)
      router.beforePopState(() => true)
    }
  }, [isDirty, router])

  const keepEditing = useCallback(() => setPending(null), [])

  const discardAndLeave = useCallback(() => {
    const p = pending
    setPending(null)
    if (!p) return
    bypass.current = true
    // The restored entry sits right after the target, so Back reaches it.
    if (p.viaHistory) {
      window.history.back()
      return
    }
    void router.push(p.url).finally(() => {
      bypass.current = false
    })
  }, [pending, router])

  return { pendingUrl: pending?.url ?? null, keepEditing, discardAndLeave }
}

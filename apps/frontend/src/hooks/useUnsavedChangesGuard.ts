import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'

/**
 * Warns before leaving with unsaved changes: the browser's own prompt for
 * reload or tab close, and `pendingUrl` (for the "Keep editing / Discard and
 * leave" dialog) for in-app navigation.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  const router = useRouter()
  const [pendingUrl, setPendingUrl] = useState<string | null>(null)
  const bypass = useRef(false)

  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    const onRouteChangeStart = (url: string) => {
      if (bypass.current) return
      setPendingUrl(url)
      router.events.emit('routeChangeError')
      // Next.js cancels the navigation when a string is thrown.
      throw 'Route change aborted: unsaved changes.'
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    router.events.on('routeChangeStart', onRouteChangeStart)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      router.events.off('routeChangeStart', onRouteChangeStart)
    }
  }, [isDirty, router.events])

  const keepEditing = useCallback(() => setPendingUrl(null), [])

  const discardAndLeave = useCallback(() => {
    const url = pendingUrl
    setPendingUrl(null)
    if (!url) return
    bypass.current = true
    void router.push(url).finally(() => {
      bypass.current = false
    })
  }, [pendingUrl, router])

  return { pendingUrl, keepEditing, discardAndLeave }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

const router = vi.hoisted(() => ({
  asPath: '/test/access-and-sharing',
  push: vi.fn(),
  beforePopState: vi.fn(),
  events: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
}))
vi.mock('next/router', () => ({ useRouter: () => router }))

import { useUnsavedChangesGuard } from '../useUnsavedChangesGuard'

type PopState = { as: string }
const popHandler = () =>
  router.beforePopState.mock.calls.at(-1)![0] as (s: PopState) => boolean
const routeStartHandler = () =>
  router.events.on.mock.calls.findLast(
    ([name]) => name === 'routeChangeStart',
  )![1] as (url: string) => void

describe('useUnsavedChangesGuard', () => {
  beforeEach(() => {
    router.push.mockReset().mockResolvedValue(true)
    router.beforePopState.mockReset()
    router.events.on.mockReset()
    router.events.emit.mockReset()
    vi.spyOn(window.history, 'pushState').mockImplementation(() => {})
    vi.spyOn(window.history, 'back').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('does nothing while there are no unsaved changes', () => {
    renderHook(() => useUnsavedChangesGuard(false))
    expect(router.beforePopState).not.toHaveBeenCalled()
    expect(router.events.on).not.toHaveBeenCalled()
  })

  it('warns on reload or tab close only while dirty', () => {
    const { rerender } = renderHook(
      ({ dirty }) => useUnsavedChangesGuard(dirty),
      { initialProps: { dirty: true } },
    )
    const unload = () => {
      const ev = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(ev)
      return ev.defaultPrevented
    }
    expect(unload()).toBe(true)
    rerender({ dirty: false })
    expect(unload()).toBe(false)
  })

  it('Keep editing stays on the page and keeps guarding', () => {
    const { result } = renderHook(() => useUnsavedChangesGuard(true))
    act(() => {
      popHandler()({ as: '/test/dashboard' })
    })
    act(() => result.current.keepEditing())
    expect(result.current.pendingUrl).toBeNull()
    expect(window.history.back).not.toHaveBeenCalled()
    expect(popHandler()({ as: '/test/dashboard' })).toBe(false)
  })

  it('on Back, puts the URL back and asks first', () => {
    const { result } = renderHook(() => useUnsavedChangesGuard(true))
    let allowed!: boolean
    act(() => {
      allowed = popHandler()({ as: '/test/dashboard' })
    })
    expect(allowed).toBe(false)
    expect(window.history.pushState).toHaveBeenCalledWith(
      window.history.state,
      '',
      '/test/access-and-sharing',
    )
    expect(result.current.pendingUrl).toBe('/test/dashboard')

    act(() => result.current.discardAndLeave())
    expect(window.history.back).toHaveBeenCalled()
    expect(router.push).not.toHaveBeenCalled()
    expect(popHandler()({ as: '/test/dashboard' })).toBe(true)
  })

  it('lets Back/Forward between sections of this page through', () => {
    renderHook(() => useUnsavedChangesGuard(true))
    expect(popHandler()({ as: '/test/access-and-sharing#admins' })).toBe(true)
    expect(window.history.pushState).not.toHaveBeenCalled()
  })

  it('on a link click, cancels with arguments and leaves via push', async () => {
    const { result } = renderHook(() => useUnsavedChangesGuard(true))
    act(() => {
      expect(() => routeStartHandler()('/test/dashboard')).toThrow()
    })
    expect(router.events.emit).toHaveBeenCalledWith(
      'routeChangeError',
      expect.objectContaining({ cancelled: true }),
      '/test/dashboard',
      { shallow: false },
    )
    expect(result.current.pendingUrl).toBe('/test/dashboard')

    act(() => result.current.discardAndLeave())
    expect(router.push).toHaveBeenCalledWith('/test/dashboard')
  })

  it('keeps the expected abort out of unhandled rejections', () => {
    renderHook(() => useUnsavedChangesGuard(true))
    const ev = new Event('unhandledrejection', { cancelable: true })
    Object.assign(ev, { reason: 'Route change aborted: unsaved changes.' })
    window.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
  })

  it('releases Back/Forward when changes are gone', () => {
    const { rerender } = renderHook(
      ({ dirty }) => useUnsavedChangesGuard(dirty),
      {
        initialProps: { dirty: true },
      },
    )
    rerender({ dirty: false })
    expect(popHandler()({ as: '/test/dashboard' })).toBe(true)
  })
})

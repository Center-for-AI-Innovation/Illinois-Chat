import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

import { useUnsavedChangesGuard } from '../useUnsavedChangesGuard'

function makeRouter() {
  const handlers = new Set<(url: string) => void>()
  const push = vi.fn(() => Promise.resolve(true))
  const events = {
    on: vi.fn((_e: string, h: (url: string) => void) => handlers.add(h)),
    off: vi.fn((_e: string, h: (url: string) => void) => handlers.delete(h)),
    emit: vi.fn(),
  }
  ;(globalThis as any).__TEST_ROUTER__ = { events, push }
  return { handlers, push, events }
}

afterEach(() => {
  delete (globalThis as any).__TEST_ROUTER__
})

describe('useUnsavedChangesGuard', () => {
  it('registers nothing when clean', () => {
    const { handlers } = makeRouter()
    const add = vi.spyOn(window, 'addEventListener')
    renderHook(() => useUnsavedChangesGuard(false))
    expect(handlers.size).toBe(0)
    expect(add.mock.calls.some(([n]) => n === 'beforeunload')).toBe(false)
    add.mockRestore()
  })

  it('holds navigation while dirty, then lets discardAndLeave through', async () => {
    const { handlers, push } = makeRouter()
    const add = vi.spyOn(window, 'addEventListener')
    const { result } = renderHook(() => useUnsavedChangesGuard(true))
    expect(add.mock.calls.some(([n]) => n === 'beforeunload')).toBe(true)
    add.mockRestore()
    const handler = [...handlers][0]!
    act(() => {
      expect(() => handler('/next')).toThrow()
    })
    expect(result.current.pendingUrl).toBe('/next')
    act(() => result.current.keepEditing())
    expect(result.current.pendingUrl).toBeNull()
    act(() => {
      expect(() => handler('/next')).toThrow()
    })
    await act(async () => result.current.discardAndLeave())
    expect(push).toHaveBeenCalledWith('/next')
  })

  it('releases the guard when no longer dirty', () => {
    const { handlers } = makeRouter()
    const { rerender } = renderHook(({ d }) => useUnsavedChangesGuard(d), {
      initialProps: { d: true },
    })
    expect(handlers.size).toBe(1)
    rerender({ d: false })
    expect(handlers.size).toBe(0)
  })
})

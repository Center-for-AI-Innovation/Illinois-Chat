import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'

const call = vi.hoisted(() => vi.fn())
vi.mock('~/utils/apiUtils', () => ({ callSetCourseMetadata: call }))

import { saveCourseFields } from '../saveAccessLists'

describe('saveCourseFields', () => {
  let qc: QueryClient
  let invalidate: ReturnType<typeof vi.fn>
  const refetch = vi.fn()
  beforeEach(() => {
    call.mockReset()
    refetch.mockReset()
    qc = new QueryClient()
    invalidate = vi.fn().mockResolvedValue(undefined)
    qc.invalidateQueries = invalidate as unknown as typeof qc.invalidateQueries
  })

  it('sends only the given fields and refreshes the right queries', async () => {
    call.mockResolvedValue(true)
    const ok = await saveCourseFields({
      courseName: 'CS101',
      fields: { course_admins: ['a@x.edu'] },
      refetch,
      queryClient: qc,
    })
    expect(ok).toBe(true)
    expect(call).toHaveBeenCalledWith('CS101', { course_admins: ['a@x.edu'] })
    expect(refetch).toHaveBeenCalledTimes(1)
    const keys = invalidate.mock.calls.map(
      (c) => (c[0] as { queryKey: unknown }).queryKey,
    )
    expect(keys).toEqual([
      ['allCourseMetadata'],
      ['pagedChatbots'],
      ['maintainerProfiles', 'CS101'],
      ['memberProfiles', 'CS101'],
    ])
  })

  it('reports failure without refreshing', async () => {
    call.mockResolvedValue(false)
    const ok = await saveCourseFields({
      courseName: 'CS101',
      fields: { is_private: true, allow_logged_in_users: false },
      refetch,
      queryClient: qc,
    })
    expect(ok).toBe(false)
    expect(refetch).not.toHaveBeenCalled()
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('does nothing for an empty change', async () => {
    expect(
      await saveCourseFields({
        courseName: 'CS101',
        fields: {},
        refetch,
        queryClient: qc,
      }),
    ).toBe(true)
    expect(call).not.toHaveBeenCalled()
  })
})

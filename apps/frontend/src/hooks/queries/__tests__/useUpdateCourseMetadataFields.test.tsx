import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const setMeta = vi.hoisted(() => vi.fn())
vi.mock('~/utils/apiUtils', () => ({ callSetCourseMetadata: setMeta }))

import { useUpdateCourseMetadataFields } from '../useUpdateCourseMetadataFields'

const KEY = ['courseMetadataWithAccess', 'CS101']
function setup() {
  const qc = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  qc.setQueryData(KEY, {
    courseMetadata: { project_description: 'old', course_intro_message: 'hi' },
    lastAccessedAt: 'yesterday',
  })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return {
    qc,
    ...renderHook(() => useUpdateCourseMetadataFields('CS101'), { wrapper }),
  }
}

describe('useUpdateCourseMetadataFields', () => {
  it('merges only the changed fields into the cache', async () => {
    setMeta.mockResolvedValue(true)
    const { qc, result } = setup()
    await result.current.mutateAsync({ project_description: 'new' })
    expect(setMeta).toHaveBeenCalledWith('CS101', {
      project_description: 'new',
    })
    expect(qc.getQueryData(KEY)).toEqual({
      courseMetadata: {
        project_description: 'new',
        course_intro_message: 'hi',
      },
      lastAccessedAt: 'yesterday',
    })
  })

  it('sanitizes tags in the cache like the server does', async () => {
    setMeta.mockResolvedValue(true)
    const { qc, result } = setup()
    await result.current.mutateAsync({
      tags: [
        { category: 'general', value: ' ok ' },
        { category: 'general', value: 'bad@tag' },
      ],
    })
    expect((qc.getQueryData(KEY) as any).courseMetadata.tags).toEqual([
      { category: 'general', value: 'ok' },
    ])
  })

  it('leaves the cache unchanged and rejects when the save fails', async () => {
    setMeta.mockResolvedValue(false)
    const { qc, result } = setup()
    await expect(
      result.current.mutateAsync({ project_description: 'new' }),
    ).rejects.toThrow()
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(
      (qc.getQueryData(KEY) as any).courseMetadata.project_description,
    ).toBe('old')
  })
})

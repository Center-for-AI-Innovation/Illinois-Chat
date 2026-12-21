import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useFetchConversationStats } from '../useFetchConversationStats'
import { useFetchProjectStats } from '../useFetchProjectStats'
import { useFetchModelUsage } from '../useFetchModelUsage'

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { Wrapper, client }
}

function mockFetch(body: unknown) {
  const fn = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => body,
  }))
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => vi.unstubAllGlobals())

describe('usage analysis hooks', () => {
  const range = {
    from: '2026-11-01T00:00:00-05:00',
    to: '2026-11-07T00:00:00-06:00',
  }

  it('POSTs conversation stats with the range and keys the query on it', async () => {
    const fetchMock = mockFetch({ per_day: {}, total_count: 0 })
    const { Wrapper, client } = wrapper()
    const { result } = renderHook(
      () => useFetchConversationStats('bot', range),
      {
        wrapper: Wrapper,
      },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/UIUC-api/getConversationStats')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      course_name: 'bot',
      from_date: range.from,
      to_date: range.to,
    })
    expect(
      client.getQueryCache().find({
        queryKey: ['conversationStats', 'bot', range.from, range.to],
      }),
    ).toBeDefined()
  })

  it('POSTs project stats without a range for all time', async () => {
    const fetchMock = mockFetch({ total_conversations: 1 })
    const { Wrapper, client } = wrapper()
    const { result } = renderHook(() => useFetchProjectStats('bot'), {
      wrapper: Wrapper,
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/UIUC-api/getProjectStats')
    expect(JSON.parse(init.body as string)).toEqual({ project_name: 'bot' })
    expect(
      client
        .getQueryCache()
        .find({ queryKey: ['projectStats', 'bot', null, null] }),
    ).toBeDefined()
  })

  it('POSTs model usage with the range', async () => {
    const fetchMock = mockFetch([])
    const { Wrapper, client } = wrapper()
    const { result } = renderHook(() => useFetchModelUsage('bot', range), {
      wrapper: Wrapper,
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/UIUC-api/getModelUsageCounts')
    expect(JSON.parse(init.body as string)).toEqual({
      project_name: 'bot',
      from_date: range.from,
      to_date: range.to,
    })
    expect(
      client.getQueryCache().find({
        queryKey: ['modelUsage', 'bot', range.from, range.to],
      }),
    ).toBeDefined()
  })
})

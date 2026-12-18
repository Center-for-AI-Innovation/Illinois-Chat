import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiKeyQueryKey, useFetchApiKey } from '../useFetchApiKey'
import { useGenerateApiKey } from '../useGenerateApiKey'

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, wrapper }
}

function mockFetch(ok: boolean, body: unknown) {
  const fn = vi.fn().mockResolvedValue({ ok, json: async () => body })
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => vi.unstubAllGlobals())

describe('useFetchApiKey', () => {
  it('returns the key', async () => {
    const fetchMock = mockFetch(true, { apiKey: 'uc_abc' })
    const { wrapper } = setup()
    const { result } = renderHook(
      () => useFetchApiKey({ courseName: 'my course' }),
      { wrapper },
    )
    await waitFor(() => expect(result.current.data).toBe('uc_abc'))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat-api/keys/fetch?course_name=my%20course',
    )
  })

  it('returns null when the user has no key', async () => {
    mockFetch(true, { apiKey: null })
    const { wrapper } = setup()
    const { result } = renderHook(() => useFetchApiKey({ courseName: 'c' }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBeNull()
  })

  it('surfaces an error', async () => {
    mockFetch(false, { error: 'Forbidden' })
    const { wrapper } = setup()
    const { result } = renderHook(() => useFetchApiKey({ courseName: 'c' }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.message).toBe('Forbidden')
  })
})

describe('useGenerateApiKey', () => {
  it('posts and writes the new key into the cache', async () => {
    const fetchMock = mockFetch(true, { apiKey: 'uc_new' })
    const { client, wrapper } = setup()
    client.setQueryData(apiKeyQueryKey('c'), null)
    const { result } = renderHook(() => useGenerateApiKey('c'), { wrapper })
    await act(async () => {
      await result.current.mutateAsync()
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat-api/keys/generate?course_name=c',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(client.getQueryData(apiKeyQueryKey('c'))).toBe('uc_new')
  })

  it("updates every chatbot's cached key, since the key is account-wide", async () => {
    mockFetch(true, { apiKey: 'uc_new' })
    const { client, wrapper } = setup()
    client.setQueryData(apiKeyQueryKey('a'), null)
    client.setQueryData(apiKeyQueryKey('b'), null)
    const { result } = renderHook(() => useGenerateApiKey('a'), { wrapper })
    await act(async () => {
      await result.current.mutateAsync()
    })
    expect(client.getQueryData(apiKeyQueryKey('b'))).toBe('uc_new')
  })

  it('refetches the key after a 409 so the card shows the real state', async () => {
    mockFetch(false, { error: 'User already has an API key' })
    const { client, wrapper } = setup()
    client.setQueryData(apiKeyQueryKey('c'), null)
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useGenerateApiKey('c'), { wrapper })
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toThrow(
        'User already has an API key',
      )
    })
    expect(spy).toHaveBeenCalledWith({ queryKey: ['apiKey'] })
  })

  it('rejects on failure and leaves the cache alone', async () => {
    mockFetch(false, { error: 'nope' })
    const { client, wrapper } = setup()
    client.setQueryData(apiKeyQueryKey('c'), null)
    const { result } = renderHook(() => useGenerateApiKey('c'), { wrapper })
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toThrow('nope')
    })
    expect(client.getQueryData(apiKeyQueryKey('c'))).toBeNull()
  })
})

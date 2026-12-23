import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiKeyAliasCard, maskApiKey } from '../ApiKeyAliasCard'

const KEY = 'uc_0123456789abcdef0123456789abcdef'

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = render(
    <QueryClientProvider client={client}>
      <ApiKeyAliasCard courseName="my-bot" />
    </QueryClientProvider>,
  )
  return { ...view, client }
}

function mockApi(initialKey: string | null) {
  const fetchMock = vi.fn(async (url: string, init?: { method?: string }) => {
    if (init?.method === 'POST') {
      return { ok: true, json: async () => ({ apiKey: KEY }) }
    }
    return { ok: true, json: async () => ({ apiKey: initialKey }) }
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('ApiKeyAliasCard', () => {
  let writeText: ReturnType<typeof vi.fn>
  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('masks the key and never renders it in full', async () => {
    mockApi(KEY)
    const { container } = renderCard()
    const input = (await screen.findByLabelText(
      /your api key \(masked\)/i,
    )) as HTMLInputElement
    expect(input.value).toBe(maskApiKey(KEY))
    expect(input.value.endsWith(KEY.slice(-4))).toBe(true)
    expect(container.innerHTML).not.toContain(KEY)
  })

  it('copies the full key', async () => {
    mockApi(KEY)
    renderCard()
    await userEvent.click(
      await screen.findByRole('button', { name: /copy api key/i }),
    )
    expect(writeText).toHaveBeenCalledWith(KEY)
  })

  it('links to Account settings and has no rotate or delete controls', async () => {
    mockApi(KEY)
    renderCard()
    const link = await screen.findByRole('link', {
      name: /manage in account settings/i,
    })
    expect(link.getAttribute('href')).toBe('/my-bot/api')
    expect(screen.queryByText(/rotate/i, { selector: 'button' })).toBeNull()
    expect(screen.queryByText(/delete/i, { selector: 'button' })).toBeNull()
  })

  it('offers only Generate without a key, then switches to the key state', async () => {
    const fetchMock = mockApi(null)
    renderCard()
    const generate = await screen.findByRole('button', {
      name: /generate api key/i,
    })
    expect(screen.queryByRole('button', { name: /copy/i })).toBeNull()
    await userEvent.click(generate)
    await waitFor(() =>
      expect(screen.getByLabelText(/your api key \(masked\)/i)).toBeTruthy(),
    )
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'POST'),
    ).toBe(true)
    expect(screen.queryByRole('button', { name: /generate/i })).toBeNull()
  })

  it('keeps the cached key and warns when a refetch fails', async () => {
    mockApi(KEY)
    const { client } = renderCard()
    await screen.findByLabelText(/your api key \(masked\)/i)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, json: async () => ({ error: 'boom' }) })),
    )
    await client.refetchQueries()
    expect(
      await screen.findByText(/couldn't refresh your api key/i),
    ).toBeTruthy()
    expect(screen.getByLabelText(/your api key \(masked\)/i)).toBeTruthy()
    expect(screen.queryByText(/could not load your api key/i)).toBeNull()
  })

  it('never reveals a short or malformed key in the mask', () => {
    expect(maskApiKey('abcd')).not.toContain('abcd')
    expect(maskApiKey('uc_ab')).not.toContain('ab')
    expect(maskApiKey(KEY).endsWith('cdef')).toBe(true)
  })
})

import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiSettingsContent } from '../ApiSettingsContent'

const KEY = 'uc_0123456789abcdef0123456789abcdef'

const providers = {
  OpenAI: {
    provider: 'OpenAI',
    enabled: true,
    models: [
      { id: 'gpt-4o-mini', name: 'GPT A', enabled: true, default: true },
    ],
  },
}

function mockApi(apiKey: string | null, { modelsOk = true } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = String(url)
      if (u.includes('/keys/generate'))
        return { ok: true, json: async () => ({ apiKey: KEY }) }
      if (u.includes('/keys/fetch'))
        return { ok: true, json: async () => ({ apiKey }) }
      if (u.includes('/api/models'))
        return { ok: modelsOk, json: async () => providers }
      return {
        ok: true,
        json: async () => ({
          success: true,
          course_metadata: { system_prompt: 'Be brief' },
        }),
      }
    }),
  )
}

function renderPage() {
  const client = new QueryClient({
    // The provider hook sets its own retry count, so make retries immediate.
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  })
  const view = render(
    <QueryClientProvider client={client}>
      <ApiSettingsContent courseName="my-bot" />
    </QueryClientProvider>,
  )
  return { ...view, client }
}

const snippet = () => screen.getByLabelText('Code snippet').textContent ?? ''

describe('ApiSettingsContent', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('1A: shows the masked key and a snippet that never contains it', async () => {
    mockApi(KEY)
    const { container } = renderPage()
    await screen.findByLabelText(/your api key \(masked\)/i)
    await waitFor(() => expect(snippet()).toContain('"model": "gpt-4o-mini"'))
    expect(snippet()).toContain('YOUR-API-KEY')
    expect(container.innerHTML).not.toContain(KEY)
    expect(snippet()).toContain('"course_name": "my-bot"')
    expect(snippet()).toContain('"top_n": 100')
  })

  it('1B: offers Generate when there is no key', async () => {
    mockApi(null)
    renderPage()
    expect(
      await screen.findByRole('button', { name: /generate api key/i }),
    ).toBeTruthy()
  })

  it('keeps the loaded models without an error when a refetch fails', async () => {
    mockApi(KEY)
    const { client } = renderPage()
    await waitFor(() => expect(snippet()).toContain('"model": "gpt-4o-mini"'))
    mockApi(KEY, { modelsOk: false })
    const queryKey = ['projectLLMProviders', 'my-bot']
    await act(async () => {
      await client.refetchQueries({ queryKey })
      // React Query notifies components on the next tick.
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(client.getQueryState(queryKey)?.status).toBe('error')
    expect(screen.queryByText(/could not load the models/i)).toBeNull()
    expect(snippet()).toContain('"model": "gpt-4o-mini"')
  })

  it('shows an error when the models never load', async () => {
    mockApi(KEY, { modelsOk: false })
    renderPage()
    expect(await screen.findByText(/could not load the models/i)).toBeTruthy()
  })

  it('rewrites the snippet when a control changes', async () => {
    mockApi(KEY)
    renderPage()
    await waitFor(() => expect(snippet()).toContain('"model": "gpt-4o-mini"'))
    await waitFor(() => expect(snippet()).toContain('Be brief'))

    const topN = screen.getByLabelText(/chunks to retrieve/i)
    await userEvent.clear(topN)
    await userEvent.type(topN, '150')
    expect(snippet()).toContain('"top_n": 150')

    await userEvent.type(screen.getByLabelText('User query'), ' Hi')
    expect(snippet()).toContain('Hi')

    expect(snippet()).toContain('"stream": true')
    await userEvent.click(
      screen.getByRole('switch', { name: /retrieval only/i }),
    )
    expect(snippet()).not.toContain('temperature')
    expect(snippet()).not.toContain('"stream"')
    expect(snippet()).toContain('"model": "gpt-4o-mini"')
  })
})

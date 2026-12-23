import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'

import { createTestQueryClient } from '~/test-utils/renderWithProviders'
import {
  type AllLLMProviders,
  ProviderNames,
} from '~/utils/modelProviders/LLMProvider'
import { REDACTED_SECRET } from '~/utils/modelProviders/providerSecrets'
import { showToast } from '~/utils/toastUtils'
import { CLOSED_SOURCE_PROVIDERS } from '../ai-models.providers'
import { AIModelsProviderCard } from '../AIModelsProviderCard'
import { useAIModelsSettings } from '../useAIModelsSettings'

vi.mock('~/utils/toastUtils', () => ({ showToast: vi.fn() }))

const bedrockConfig = CLOSED_SOURCE_PROVIDERS.find(
  (c) => c.key === ProviderNames.Bedrock,
)!

const REMOVE_ID = 'Remove saved AWS Access Key ID'
const REMOVE_SECRET = 'Remove saved AWS Secret Access Key'

function BedrockCard() {
  const settings = useAIModelsSettings('CS101')
  const provider = settings.llmProviders?.[ProviderNames.Bedrock]
  return provider ? (
    <AIModelsProviderCard
      config={bedrockConfig}
      provider={provider}
      projectName="CS101"
      actions={settings}
    />
  ) : null
}

async function setup({ failSave = false } = {}) {
  let serverState = {
    [ProviderNames.Bedrock]: {
      provider: ProviderNames.Bedrock,
      enabled: true,
      accessKeyId: REDACTED_SECRET,
      secretAccessKey: REDACTED_SECRET,
      region: 'us-east-1',
      models: [],
    },
  } as unknown as AllLLMProviders
  const upserts: AllLLMProviders[] = []

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (String(input).includes('/api/UIUC-api/upsertLLMProviders')) {
      const { llmProviders } = JSON.parse(String(init?.body))
      upserts.push(llmProviders)
      if (failSave) return new Response('{}', { status: 500 })
      serverState = llmProviders
      return new Response('{}')
    }
    return new Response(JSON.stringify(serverState))
  })

  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <BedrockCard />
    </QueryClientProvider>,
  )
  await screen.findByLabelText('AWS Region')
  const confirmRemoval = async (name: string) => {
    await user.click(screen.getByRole('button', { name }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))
  }
  const flushDebounce = () => act(() => vi.advanceTimersByTimeAsync(1000))
  return { user, upserts, confirmRemoval, flushDebounce }
}

describe('removing a saved key', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.mocked(showToast).mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('offers Remove only for saved secrets', async () => {
    await setup()

    expect(
      screen
        .getAllByRole('button', { name: /^Remove/ })
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual([REMOVE_ID, REMOVE_SECRET])
  })

  it('saves nothing when the confirmation is cancelled', async () => {
    const { user, upserts, flushDebounce } = await setup()

    await user.click(screen.getByRole('button', { name: REMOVE_ID }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await flushDebounce()

    expect(upserts).toHaveLength(0)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: REMOVE_ID })).toHaveFocus(),
    )
  })

  it('removes one key and leaves other keys and drafts alone', async () => {
    const { user, upserts, confirmRemoval, flushDebounce } = await setup()
    const region = screen.getByLabelText('AWS Region')
    await user.clear(region)
    await user.type(region, 'eu-west-1')

    await confirmRemoval(REMOVE_ID)
    await flushDebounce()

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'success' }),
      ),
    )
    expect(upserts).toHaveLength(1)
    expect(upserts[0]![ProviderNames.Bedrock]).toMatchObject({
      enabled: true,
      accessKeyId: '',
      secretAccessKey: REDACTED_SECRET,
      region: 'us-east-1',
    })
    const input = screen.getByLabelText('AWS Access Key ID')
    expect(input).toHaveValue('')
    expect(input).not.toHaveAccessibleDescription()
    await waitFor(() => expect(input).toHaveFocus())
    expect(screen.queryByRole('button', { name: REMOVE_ID })).toBeNull()
    expect(screen.getByRole('button', { name: REMOVE_SECRET })).toBeVisible()
    expect(region).toHaveValue('eu-west-1')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('keeps the key shown as saved, and drafts intact, when removal fails', async () => {
    const { user, confirmRemoval, flushDebounce } = await setup({
      failSave: true,
    })
    const region = screen.getByLabelText('AWS Region')
    await user.type(region, '-draft')

    await confirmRemoval(REMOVE_ID)
    await flushDebounce()

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error' }),
      ),
    )
    expect(await screen.findByRole('button', { name: REMOVE_ID })).toBeVisible()
    expect(
      screen.getByLabelText('AWS Access Key ID'),
    ).toHaveAccessibleDescription(
      'A key is saved. Type a new one to replace it.',
    )
    expect(region).toHaveValue('us-east-1-draft')
  })
})

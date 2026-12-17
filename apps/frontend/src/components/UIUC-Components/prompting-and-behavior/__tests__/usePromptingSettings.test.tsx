import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'

import { createTestQueryClient } from '~/test-utils/renderWithProviders'
import { type CourseMetadata } from '~/types/courseMetadata'
import { showToast } from '~/utils/toastUtils'
import { CORE_PROMPT } from '../promptModules'
import { usePromptingSettings } from '../usePromptingSettings'

vi.mock('~/utils/toastUtils', () => ({ showToast: vi.fn() }))

const COURSE = 'CS101'
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  })

function setup(saveOk = () => true) {
  const metadata = {
    system_prompt: `${CORE_PROMPT}\n\nOld`,
    guidedLearning: false,
    vector_search_rewrite_disabled: false,
  } as unknown as CourseMetadata
  const saves: Array<Partial<CourseMetadata>> = []
  const gates: Array<() => void> = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input)
    if (url.includes('getCourseMetadata'))
      return json({ success: true, course_metadata: metadata })
    if (url.includes('/api/models'))
      return json({ OpenAI: { provider: 'OpenAI', enabled: true, models: [] } })
    if (url.includes('upsertCourseMetadata')) {
      saves.push(JSON.parse(String(init?.body)).courseMetadata)
      await new Promise<void>((r) => gates.push(r))
      return json({ success: saveOk() })
    }
    throw new Error(`unexpected ${url}`)
  })
  const client = createTestQueryClient()
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return {
    ...renderHook(() => usePromptingSettings(COURSE), { wrapper }),
    saves,
    gates,
  }
}

describe('usePromptingSettings', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.restoreAllMocks())

  it('shows the new value before the save finishes', async () => {
    const { result, saves, gates } = setup()
    await waitFor(() => expect(result.current.metadata).toBeDefined())
    expect(result.current.customInstructions).toBe('Old')
    let p!: Promise<boolean>
    act(() => {
      p = result.current.setGuidedLearning(true)
    })
    await waitFor(() =>
      expect(result.current.settings.guidedLearning).toBe(true),
    )
    expect(saves[0]).toMatchObject({ guidedLearning: true })
    expect(saves[0]!.system_prompt).toContain('Old')
    await act(async () => {
      gates[0]!()
      await p
    })
    expect(result.current.settings.guidedLearning).toBe(true)
  })

  it('rolls back when the save fails', async () => {
    const { result, gates } = setup(() => false)
    await waitFor(() => expect(result.current.metadata).toBeDefined())
    let p!: Promise<boolean>
    act(() => {
      p = result.current.setGuidedLearning(true)
    })
    await act(async () => {
      gates[0]!()
      await p
    })
    expect(result.current.settings.guidedLearning).toBe(false)
    expect(result.current.metadata?.system_prompt).toBe(`${CORE_PROMPT}\n\nOld`)
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error' }),
    )
  })

  it('sends the right field for each control', async () => {
    const { result, saves, gates } = setup()
    await waitFor(() => expect(result.current.metadata).toBeDefined())
    const fire = async (fn: () => Promise<boolean>) => {
      const before = gates.length
      let p!: Promise<boolean>
      act(() => {
        p = fn()
      })
      await waitFor(() => expect(gates.length).toBe(before + 1))
      await act(async () => {
        gates[before]!()
        await p
      })
    }
    await fire(() => result.current.setSmartDocumentSearch(false))
    expect(saves.at(-1)).toEqual({ vector_search_rewrite_disabled: true })
    await fire(() => result.current.setAgentMode(true))
    expect(saves.at(-1)).toEqual({ agent_mode_enabled: true })
    await fire(() => result.current.setDocumentsOnly(true))
    expect(saves.at(-1)).toMatchObject({ documentsOnly: true })
    await fire(() => result.current.setDisableCitations(true))
    expect(saves.at(-1)).toMatchObject({ disableCitations: true })
    await fire(() => result.current.setBypass(true))
    expect(saves.at(-1)).toMatchObject({
      systemPromptOnly: true,
      system_prompt: 'Old',
    })
    await fire(() => result.current.resetAll())
    expect(saves.at(-1)).toEqual({
      system_prompt: null,
      guidedLearning: false,
      documentsOnly: false,
      disableCitations: false,
      systemPromptOnly: false,
    })
  })
})

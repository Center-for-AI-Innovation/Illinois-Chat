import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'

import { createTestQueryClient } from '~/test-utils/renderWithProviders'
import { type CourseMetadata } from '~/types/courseMetadata'
import { showToast } from '~/utils/toastUtils'
import {
  DOCUMENT_FOCUS_PROMPT,
  GUIDED_LEARNING_PROMPT,
} from '~/utils/app/const'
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
    await waitFor(() => expect(gates).toHaveLength(1))
    await act(async () => {
      gates[0]!()
      await p
    })
    await waitFor(() =>
      expect(result.current.settings.guidedLearning).toBe(false),
    )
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

describe('usePromptingSettings overlapping saves', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.restoreAllMocks())

  it('sends saves one at a time, each built on the latest state', async () => {
    const { result, saves, gates } = setup()
    await waitFor(() => expect(result.current.metadata).toBeDefined())
    let p1!: Promise<boolean>
    let p2!: Promise<boolean>
    act(() => {
      p1 = result.current.setGuidedLearning(true)
      p2 = result.current.setDocumentsOnly(true)
    })
    // The second request waits for the first.
    await waitFor(() => expect(saves).toHaveLength(1))
    await act(async () => {
      gates[0]!()
      await p1
    })
    await waitFor(() => expect(saves).toHaveLength(2))
    await act(async () => {
      gates[1]!()
      await p2
    })
    // The second payload carries both blocks, so it cannot drop the first.
    expect(saves[1]!.system_prompt).toContain(GUIDED_LEARNING_PROMPT)
    expect(saves[1]!.system_prompt).toContain(DOCUMENT_FOCUS_PROMPT)
    expect(result.current.settings).toMatchObject({
      guidedLearning: true,
      documentsOnly: true,
    })
  })

  const settle = async (
    gates: Array<() => void>,
    promises: Array<Promise<boolean>>,
  ) => {
    for (let i = 0; i < promises.length; i++) {
      await waitFor(() => expect(gates.length).toBeGreaterThan(i))
      await act(async () => {
        gates[i]!()
        await promises[i]
      })
    }
  }

  it('carries a failed module toggle into the next save, so prompt and flags agree', async () => {
    let n = 0
    const { result, saves, gates } = setup(() => ++n !== 1)
    await waitFor(() => expect(result.current.metadata).toBeDefined())
    let ps!: Array<Promise<boolean>>
    act(() => {
      ps = [
        result.current.setGuidedLearning(true),
        result.current.setDocumentsOnly(true),
      ]
    })
    await settle(gates, ps)
    // The second request repeats the first one's fields with its own.
    expect(saves[1]).toMatchObject({
      guidedLearning: true,
      documentsOnly: true,
    })
    expect(saves[1]!.system_prompt).toContain(GUIDED_LEARNING_PROMPT)
    expect(saves[1]!.system_prompt).toContain(DOCUMENT_FOCUS_PROMPT)
    await waitFor(() =>
      expect(result.current.settings).toMatchObject({
        guidedLearning: true,
        documentsOnly: true,
      }),
    )
  })

  it('goes back to the last confirmed state when the last save fails', async () => {
    let n = 0
    const { result, gates } = setup(() => ++n !== 2)
    await waitFor(() => expect(result.current.metadata).toBeDefined())
    let ps!: Array<Promise<boolean>>
    act(() => {
      ps = [
        result.current.setGuidedLearning(true),
        result.current.setSmartDocumentSearch(false),
      ]
    })
    await settle(gates, ps)
    await waitFor(() =>
      expect(result.current.settings.guidedLearning).toBe(true),
    )
    expect(result.current.smartDocumentSearch).toBe(true)
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error' }),
    )
  })

  it('saves the unsaved draft with a switch change, and reset clears it', async () => {
    const { result, saves, gates } = setup()
    await waitFor(() => expect(result.current.metadata).toBeDefined())
    act(() => result.current.setDraft('Draft text'))
    expect(result.current.customInstructions).toBe('Draft text')
    let p!: Promise<boolean>
    act(() => {
      p = result.current.setGuidedLearning(true)
    })
    await waitFor(() => expect(gates).toHaveLength(1))
    expect(saves[0]!.system_prompt).toContain('Draft text')
    await act(async () => {
      gates[0]!()
      await p
    })
    await waitFor(() =>
      expect(result.current.customInstructions).toBe('Draft text'),
    )
    act(() => result.current.setDraft('More edits'))
    let r!: Promise<boolean>
    act(() => {
      r = result.current.resetAll()
    })
    await waitFor(() => expect(gates).toHaveLength(2))
    await act(async () => {
      gates[1]!()
      await r
    })
    await waitFor(() => expect(result.current.customInstructions).toBe(''))
  })
})

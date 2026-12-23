import React from 'react'
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import {
  type AllLLMProviders,
  ProviderNames,
} from '~/utils/modelProviders/LLMProvider'
import { getApiModelOptions, getDefaultApiModelId } from '../apiModelOptions'
import { RequestBuilderOptions } from '../RequestBuilderOptions'
import {
  clampTopN,
  parseTopN,
  useRequestBuilderState,
} from '../useRequestBuilderState'

const providers = (withDefault: boolean) =>
  ({
    [ProviderNames.OpenAI]: {
      provider: ProviderNames.OpenAI,
      enabled: true,
      models: [
        {
          id: 'gpt-4o-mini',
          name: 'GPT A',
          enabled: true,
          default: withDefault,
        },
        { id: 'gpt-4o', name: 'GPT Off', enabled: false },
      ],
    },
    [ProviderNames.Anthropic]: {
      provider: ProviderNames.Anthropic,
      enabled: false,
      models: [
        { id: 'claude-sonnet-4-20250514', name: 'Claude A', enabled: true },
      ],
    },
    [ProviderNames.WebLLM]: {
      provider: ProviderNames.WebLLM,
      enabled: true,
      models: [{ id: 'gemma', name: 'Gemma', enabled: true, default: false }],
    },
  }) as unknown as AllLLMProviders

describe('getApiModelOptions', () => {
  it('keeps enabled models of enabled providers and drops WebLLM', () => {
    expect(getApiModelOptions(providers(true))).toEqual([
      {
        value: 'OpenAI',
        items: [{ value: 'gpt-4o-mini', label: 'GPT A (chatbot default)' }],
      },
    ])
  })

  it('drops hosted models the chat API does not support, even as default', () => {
    const llmProviders = {
      [ProviderNames.NCSAHostedVLM]: {
        provider: ProviderNames.NCSAHostedVLM,
        enabled: true,
        models: [
          {
            id: 'org/new-model',
            name: 'Experimental: org/new-model',
            enabled: true,
            default: true,
          },
          { id: 'Qwen/Qwen3.6-27B', name: 'Qwen 3.6', enabled: true },
        ],
      },
    } as unknown as AllLLMProviders
    expect(getApiModelOptions(llmProviders)).toEqual([
      {
        value: 'NCSAHostedVLM',
        items: [{ value: 'Qwen/Qwen3.6-27B', label: 'Qwen 3.6' }],
      },
    ])
    expect(getDefaultApiModelId(llmProviders)).toBe('')
  })

  it('is empty before providers load', () => {
    expect(getApiModelOptions(undefined)).toEqual([])
  })
})

describe('getDefaultApiModelId', () => {
  it('returns the chatbot default, or empty when there is none', () => {
    expect(getDefaultApiModelId(providers(true))).toBe('gpt-4o-mini')
    expect(getDefaultApiModelId(providers(false))).toBe('')
  })
})

describe('top_n parsing', () => {
  it('accepts whole numbers 1 to 200 only', () => {
    expect(parseTopN('100')).toBe(100)
    expect(parseTopN('1')).toBe(1)
    expect(parseTopN('200')).toBe(200)
    expect(parseTopN('0')).toBeNull()
    expect(parseTopN('201')).toBeNull()
    expect(parseTopN('')).toBeNull()
    expect(parseTopN('1.5')).toBeNull()
  })

  it('clamps out-of-range and empty input', () => {
    expect(clampTopN('0')).toBe(1)
    expect(clampTopN('201')).toBe(200)
    expect(clampTopN('')).toBe(100)
  })
})

describe('useRequestBuilderState', () => {
  it('starts on the default model and top_n 100', () => {
    const { result } = renderHook(() =>
      useRequestBuilderState({ llmProviders: providers(true) }),
    )
    expect(result.current.model).toBe('gpt-4o-mini')
    expect(result.current.topN).toBe(100)
    expect(result.current.topNError).toBeNull()
  })

  it('starts empty with no default, never inventing a model', () => {
    const { result } = renderHook(() =>
      useRequestBuilderState({ llmProviders: providers(false) }),
    )
    expect(result.current.model).toBe('')
  })

  it('clears a picked model that is no longer available', () => {
    const withModelB = (enabled: boolean) =>
      ({
        [ProviderNames.OpenAI]: {
          provider: ProviderNames.OpenAI,
          enabled: true,
          models: [
            { id: 'gpt-4o-mini', name: 'GPT A', enabled: true, default: true },
            { id: 'gpt-4.1', name: 'GPT B', enabled },
          ],
        },
      }) as unknown as AllLLMProviders
    const { result, rerender } = renderHook(
      ({ llmProviders }) => useRequestBuilderState({ llmProviders }),
      { initialProps: { llmProviders: withModelB(true) } },
    )
    act(() => result.current.setModel('gpt-4.1'))
    rerender({ llmProviders: withModelB(true) })
    expect(result.current.model).toBe('gpt-4.1')
    rerender({ llmProviders: withModelB(false) })
    expect(result.current.model).toBe('')
  })

  it('flags invalid top_n and clamps on commit', () => {
    const { result } = renderHook(() =>
      useRequestBuilderState({ llmProviders: providers(true) }),
    )
    act(() => result.current.setTopNInput('201'))
    expect(result.current.topNError).not.toBeNull()
    expect(result.current.topN).toBe(200)
    act(() => result.current.commitTopN())
    expect(result.current.topNInput).toBe('200')
    expect(result.current.topNError).toBeNull()
  })
})

function Harness({ withDefault }: { withDefault: boolean }) {
  const llmProviders = providers(withDefault)
  const state = useRequestBuilderState({ llmProviders })
  return (
    <RequestBuilderOptions
      state={state}
      modelGroups={getApiModelOptions(llmProviders)}
    />
  )
}

describe('RequestBuilderOptions', () => {
  it('dims Temperature and Stream but not Model while Retrieval Only is on', async () => {
    render(<Harness withDefault />)
    const isDisabled = (el: HTMLElement) =>
      el.hasAttribute('data-disabled') ||
      el.getAttribute('aria-disabled') === 'true' ||
      (el as HTMLButtonElement).disabled === true
    expect(
      isDisabled(screen.getByRole('switch', { name: /stream response/i })),
    ).toBe(false)
    await userEvent.click(
      screen.getByRole('switch', { name: /retrieval only/i }),
    )
    expect(
      isDisabled(screen.getByRole('switch', { name: /stream response/i })),
    ).toBe(true)
    expect(isDisabled(screen.getByLabelText('Temperature'))).toBe(true)
    expect(isDisabled(screen.getByLabelText('Model'))).toBe(false)
  })

  it('shows the "Select a model" placeholder and message with no default', () => {
    render(<Harness withDefault={false} />)
    expect(screen.getByPlaceholderText('Select a model')).toBeTruthy()
    expect(screen.getByText('Pick a model')).toBeTruthy()
  })

  it('shows the default model and an inline top_n error', async () => {
    render(<Harness withDefault />)
    expect((screen.getByLabelText('Model') as HTMLInputElement).value).toBe(
      'GPT A (chatbot default)',
    )
    const topN = screen.getByLabelText(/chunks to retrieve/i)
    await userEvent.clear(topN)
    await userEvent.type(topN, '0')
    expect(screen.getByText(/whole number from 1 to 200/i)).toBeTruthy()
  })

  it('does not show the Pick a model error while models load or fail', () => {
    const state = {
      model: '',
      topNInput: '100',
      topNError: null,
      systemPrompt: '',
      userQuery: '',
      temperature: 0.1,
      retrievalOnly: false,
      stream: true,
    } as unknown as ReturnType<typeof useRequestBuilderState>
    const { rerender } = render(
      <RequestBuilderOptions
        state={state}
        modelGroups={[]}
        modelsStatus="loading"
      />,
    )
    expect(screen.queryByText('Pick a model')).toBeNull()
    rerender(
      <RequestBuilderOptions
        state={state}
        modelGroups={[]}
        modelsStatus="error"
      />,
    )
    expect(screen.queryByText('Pick a model')).toBeNull()
    expect(screen.getByRole('alert').textContent).toMatch(/could not load/i)
  })

  it('only marks top_n invalid when it is', () => {
    render(<Harness withDefault />)
    expect(
      screen.getByLabelText(/chunks to retrieve/i).hasAttribute('aria-invalid'),
    ).toBe(false)
  })
})

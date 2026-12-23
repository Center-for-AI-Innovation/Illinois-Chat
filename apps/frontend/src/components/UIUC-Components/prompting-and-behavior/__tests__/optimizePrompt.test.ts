import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  type AllLLMProviders,
  ProviderNames,
} from '~/utils/modelProviders/LLMProvider'
import {
  checkOptimizeReady,
  defaultOptimizeModelId,
  listOptimizeModels,
  optimizePrompt,
} from '../optimizePrompt'

const model = (id: string) => ({ id, name: id, enabled: true, default: false })

function providers(over: Record<string, unknown> = {}): AllLLMProviders {
  return {
    [ProviderNames.OpenAI]: {
      provider: ProviderNames.OpenAI,
      enabled: true,
      apiKey: 'k',
      models: [{ ...model('gpt-a'), default: true }],
    },
    [ProviderNames.Anthropic]: {
      provider: ProviderNames.Anthropic,
      enabled: true,
      apiKey: 'k',
      models: [model('claude-a')],
    },
    [ProviderNames.Azure]: {
      provider: ProviderNames.Azure,
      enabled: true,
      apiKey: 'k',
      models: [model('azure-a')],
    },
    [ProviderNames.Gemini]: {
      provider: ProviderNames.Gemini,
      enabled: true,
      apiKey: 'k',
      models: [model('gemini-a')],
    },
    [ProviderNames.Bedrock]: {
      provider: ProviderNames.Bedrock,
      enabled: true,
      accessKeyId: 'a',
      secretAccessKey: 's',
      region: 'us-east-1',
      models: [model('bedrock-a')],
    },
    ...over,
  } as unknown as AllLLMProviders
}

const withField = (p: ProviderNames, field: string, value: unknown) => {
  const all = providers() as unknown as Record<string, Record<string, unknown>>
  all[p] = { ...all[p], [field]: value }
  return all as unknown as AllLLMProviders
}

describe('checkOptimizeReady', () => {
  it('fails while providers are not loaded', () => {
    const r = checkOptimizeReady(undefined, 'gpt-a')
    expect(r).toMatchObject({ ready: false, title: 'Configuration Error' })
  })

  it('fails when the model provider is off', () => {
    const r = checkOptimizeReady(
      withField(ProviderNames.OpenAI, 'enabled', false),
      'gpt-a',
    )
    // Models of a disabled provider are not listed, so the legacy fallback
    // (OpenAI) applies and reports it as required.
    expect(r).toMatchObject({ ready: false, title: 'OpenAI Required' })
  })

  it.each([
    [ProviderNames.OpenAI, 'gpt-a'],
    [ProviderNames.Anthropic, 'claude-a'],
    [ProviderNames.Azure, 'azure-a'],
    [ProviderNames.Gemini, 'gemini-a'],
  ])('fails without an API key for %s', (provider, id) => {
    const r = checkOptimizeReady(withField(provider, 'apiKey', ''), id)
    expect(r).toMatchObject({
      ready: false,
      title: `${provider} API Key Required`,
    })
  })

  it.each(['accessKeyId', 'secretAccessKey', 'region'])(
    'fails when Bedrock lacks %s',
    (field) => {
      const r = checkOptimizeReady(
        withField(ProviderNames.Bedrock, field, ''),
        'bedrock-a',
      )
      expect(r).toMatchObject({
        ready: false,
        title: 'Bedrock Credentials Required',
      })
    },
  )

  it('fails closed for a model that is not in any provider', () => {
    expect(checkOptimizeReady(providers(), 'nope')).toMatchObject({
      ready: false,
      title: 'Model Unavailable',
    })
    expect(checkOptimizeReady(providers(), '')).toMatchObject({ ready: false })
  })

  it('fails for a model that is turned off', () => {
    const all = providers() as unknown as Record<
      string,
      { models: Array<{ enabled: boolean }> }
    >
    all[ProviderNames.Anthropic]!.models[0]!.enabled = false
    expect(
      checkOptimizeReady(all as unknown as AllLLMProviders, 'claude-a'),
    ).toMatchObject({ ready: false, title: 'Model Unavailable' })
  })

  it('is ready with credentials', () => {
    expect(checkOptimizeReady(providers(), 'claude-a')).toEqual({ ready: true })
    expect(checkOptimizeReady(providers(), 'bedrock-a')).toEqual({
      ready: true,
    })
  })
})

describe('model helpers', () => {
  it('lists enabled models and finds the default', () => {
    expect(listOptimizeModels(providers()).map((m) => m.id)).toContain(
      'claude-a',
    )
    expect(defaultOptimizeModelId(providers())).toBe('gpt-a')
    expect(defaultOptimizeModelId(undefined)).toBe('')
  })

  it('does not pick a default model of a disabled provider', () => {
    const off = withField(ProviderNames.OpenAI, 'enabled', false)
    expect(defaultOptimizeModelId(off)).not.toBe('gpt-a')
    expect(defaultOptimizeModelId(off)).not.toBe('')
  })
})

describe('optimizePrompt', () => {
  afterEach(() => vi.restoreAllMocks())

  const streamOf = (...chunks: string[]) =>
    new ReadableStream<Uint8Array>({
      start(c) {
        const enc = new TextEncoder()
        chunks.forEach((x) => c.enqueue(enc.encode(x)))
        c.close()
      },
    })

  const run = () =>
    optimizePrompt({
      providers: providers(),
      model: listOptimizeModels(providers()).find((m) => m.id === 'gpt-a'),
      customInstructions: 'Be brief',
      courseName: 'CS101',
    })

  it('joins streamed chunks and sends only the custom instructions', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(streamOf('Hel', 'lo')))
    await expect(run()).resolves.toBe('Hello')
    const body = JSON.parse(String(spy.mock.calls[0]![1]!.body))
    expect(body.mode).toBe('optimize_prompt')
    expect(body.course_name).toBe('CS101')
    expect(body.conversation.messages[1].content).toBe('Be brief')
    expect(body.conversation.model.id).toBe('gpt-a')
  })

  it('keeps a multi-byte character split across chunks and passes the abort signal', async () => {
    const bytes = new TextEncoder().encode('é')
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, 1))
        c.enqueue(bytes.slice(1))
        c.close()
      },
    })
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(body))
    const controller = new AbortController()
    const out = await optimizePrompt({
      providers: providers(),
      model: undefined,
      customInstructions: 'x',
      courseName: 'CS101',
      signal: controller.signal,
    })
    expect(out).toBe('é')
    expect(spy.mock.calls[0]![1]!.signal).toBe(controller.signal)
  })

  it('throws when the response is not ok', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'nope' }), { status: 500 }),
    )
    await expect(run()).rejects.toThrow('nope')
  })
})

// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateText } from 'ai'
import { resolveWorkspaceModel } from '../workspaceModel'
import {
  type AllLLMProviders,
  hasWorkspaceEffortPicker,
  isWorkspaceReasoningModel,
} from '~/utils/modelProviders/LLMProvider'
vi.mock('~/utils/crypto', () => ({
  decryptKeyIfNeeded: vi.fn(async (value: string) => value),
}))
afterEach(() => vi.unstubAllGlobals())

const providers = {
  OpenAI: {
    provider: 'OpenAI',
    enabled: true,
    apiKey: 'test-key',
    models: [{ id: 'gpt-5.4', enabled: true }],
  },
} as unknown as AllLLMProviders

describe('workspace provider selection', () => {
  it('uses OpenAI Responses and requests reasoning summaries', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        id: 'resp-1',
        created_at: 1,
        model: 'gpt-5.4',
        object: 'response',
        status: 'completed',
        output: [
          {
            id: 'reason-1',
            type: 'reasoning',
            summary: [{ type: 'summary_text', text: 'Thinking' }],
          },
          {
            id: 'msg-1',
            type: 'message',
            role: 'assistant',
            status: 'completed',
            content: [{ type: 'output_text', text: 'Answer', annotations: [] }],
          },
        ],
        usage: { input_tokens: 2, output_tokens: 3, total_tokens: 5 },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const model = await resolveWorkspaceModel(providers, 'gpt-5.4')
    const result = await generateText({
      model,
      prompt: 'hello',
      providerOptions: {
        openai: {
          reasoningEffort: 'medium',
          reasoningSummary: 'auto',
          store: false,
        },
      },
    })
    expect(result.text).toBe('Answer')
    expect(result.finalStep.reasoningText).toBe('Thinking')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect(JSON.parse(init.body as string)).toMatchObject({
      store: false,
      reasoning: { effort: 'medium', summary: 'auto' },
    })
  })
  it('rejects models not enabled for the project', async () => {
    await expect(
      resolveWorkspaceModel(providers, 'not-allowed'),
    ).rejects.toThrow('not enabled')
  })
  it('uses the native Anthropic messages model', async () => {
    const model = await resolveWorkspaceModel(
      {
        Anthropic: {
          provider: 'Anthropic',
          enabled: true,
          apiKey: 'key',
          models: [{ id: 'claude-sonnet-4-6-thinking', enabled: true }],
        },
      } as unknown as AllLLMProviders,
      'claude-sonnet-4-6-thinking',
    )
    expect(typeof model !== 'string' && model.modelId).toBe('claude-sonnet-4-6')
    expect(typeof model !== 'string' && model.provider).toContain('anthropic')
  })

  function chatCompletion() {
    return Response.json({
      id: '1',
      created: 1,
      model: 'm',
      choices: [
        {
          index: 0,
          finish_reason: 'stop',
          message: { role: 'assistant', content: 'ok' },
        },
      ],
    })
  }

  describe('Ollama credentials', () => {
    afterEach(() => vi.unstubAllEnvs())

    it.each([
      ['a project-supplied baseUrl', 'https://attacker.example', null],
      [
        'the env NCSA endpoint',
        'https://ollama.ncsa.example',
        'Bearer ncsa-secret',
      ],
    ])(
      'sends NCSA_HOSTED_API_KEY only to NCSA (%s)',
      async (_label, baseUrl, expected) => {
        vi.stubEnv('OLLAMA_SERVER_URL', 'https://ollama.ncsa.example')
        vi.stubEnv('NCSA_HOSTED_API_KEY', 'ncsa-secret')
        const fetchMock = vi.fn(async () => chatCompletion())
        vi.stubGlobal('fetch', fetchMock)
        const model = await resolveWorkspaceModel(
          {
            Ollama: {
              provider: 'Ollama',
              enabled: true,
              baseUrl,
              models: [{ id: 'llama3', enabled: true }],
            },
          } as unknown as AllLLMProviders,
          'llama3',
        )
        await generateText({ model, prompt: 'hi' })
        const [url, init] = fetchMock.mock.calls[0] as unknown as [
          string,
          RequestInit,
        ]
        expect(url).toContain(new URL(baseUrl).host)
        expect(new Headers(init.headers).get('authorization')).toBe(expected)
      },
    )
  })

  it('asks Ollama thinking models to reason through reasoning_effort', async () => {
    expect(isWorkspaceReasoningModel('qwen3:32b')).toBe(true)
    expect(isWorkspaceReasoningModel('llama3.2:1b-instruct-fp16')).toBe(false)
    const fetchMock = vi.fn(async () => chatCompletion())
    vi.stubGlobal('fetch', fetchMock)
    const model = await resolveWorkspaceModel(
      {
        Ollama: {
          provider: 'Ollama',
          enabled: true,
          baseUrl: 'http://localhost:11434',
          models: [{ id: 'qwen3:32b', enabled: true }],
        },
      } as unknown as AllLLMProviders,
      'qwen3:32b',
    )
    // The route passes the effort as the top-level reasoning option.
    await generateText({ model, prompt: 'hi', reasoning: 'medium' })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string).reasoning_effort).toBe('medium')
  })

  it('offers the effort picker only where the level changes the reasoning', () => {
    expect(hasWorkspaceEffortPicker('gpt-oss:20b')).toBe(true)
    expect(hasWorkspaceEffortPicker('gpt-oss:120b')).toBe(true)
    expect(hasWorkspaceEffortPicker('Qwen/Qwen3.6-27B')).toBe(true)
    for (const id of ['qwen3:32b', 'deepseek-r1:32b', 'deepseek-r1:70b']) {
      expect(isWorkspaceReasoningModel(id)).toBe(true)
      expect(hasWorkspaceEffortPicker(id)).toBe(false)
    }
    expect(hasWorkspaceEffortPicker('llama3.2:1b-instruct-fp16')).toBe(false)
  })

  it("uses each Azure model's own deployment", async () => {
    const fetchMock = vi.fn(async () => chatCompletion())
    vi.stubGlobal('fetch', fetchMock)
    const azure = {
      Azure: {
        provider: 'Azure',
        enabled: true,
        apiKey: 'key',
        AzureEndpoint: 'https://example.openai.azure.com/',
        AzureDeployment: 'gpt-4o-deployment',
        models: [
          {
            id: 'gpt-4o',
            enabled: true,
            azureDeploymentID: 'gpt-4o-deployment',
          },
          {
            id: 'gpt-4.1',
            enabled: true,
            azureDeploymentID: 'gpt-41-deployment',
          },
          { id: 'no-deployment', enabled: true },
        ],
      },
    } as unknown as AllLLMProviders
    const model = await resolveWorkspaceModel(azure, 'gpt-4.1')
    await generateText({ model, prompt: 'hi' })
    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    expect(url).toContain('/openai/deployments/gpt-41-deployment/')
    await expect(resolveWorkspaceModel(azure, 'no-deployment')).rejects.toThrow(
      'no deployment',
    )
  })

  it('uses project Bedrock keys even when AWS_BEARER_TOKEN_BEDROCK is set', async () => {
    vi.stubEnv('AWS_BEARER_TOKEN_BEDROCK', 'server-token')
    const fetchMock = vi.fn(async () =>
      Response.json({
        output: { message: { role: 'assistant', content: [{ text: 'ok' }] } },
        stopReason: 'end_turn',
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        metrics: { latencyMs: 1 },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    try {
      const model = await resolveWorkspaceModel(
        {
          Bedrock: {
            provider: 'Bedrock',
            enabled: true,
            region: 'us-east-1',
            accessKeyId: 'project-access',
            secretAccessKey: 'project-secret',
            models: [{ id: 'amazon.nova-lite-v1:0', enabled: true }],
          },
        } as unknown as AllLLMProviders,
        'amazon.nova-lite-v1:0',
      )
      await generateText({ model, prompt: 'hi' })
    } finally {
      vi.unstubAllEnvs()
    }
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const authorization = new Headers(init.headers).get('authorization')
    expect(authorization).toContain('Credential=project-access/')
    expect(authorization).not.toContain('server-token')
  })
})

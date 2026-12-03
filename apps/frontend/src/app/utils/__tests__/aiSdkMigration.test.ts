// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runOllamaChat } from '../ollama'
import { runOpenAICompatibleChat } from '../openaiCompatible'
import { runBedrockChat } from '../bedrock'
import { type Conversation } from '~/types/chat'
import {
  type OllamaProvider,
  type OpenAICompatibleProvider,
  type BedrockProvider,
} from '~/utils/modelProviders/LLMProvider'
import { OllamaModelIDs } from '~/utils/modelProviders/ollama'

vi.mock('~/utils/crypto', () => ({
  decryptKeyIfNeeded: vi.fn(async (value: string) => value),
}))

const conversation = {
  model: { id: OllamaModelIDs.GPT_OSS_20B, tokenLimit: 8192 },
  temperature: 0.2,
  messages: [
    {
      role: 'user',
      content: 'hello',
      latestSystemMessage: 'Be helpful',
      finalPromtEngineeredMessage: 'engineered',
    },
  ],
} as Conversation

function completion(reasoning = 'Let me think') {
  return Response.json({
    id: 'chatcmpl-1',
    object: 'chat.completion',
    created: 1,
    model: 'test',
    choices: [
      {
        index: 0,
        finish_reason: 'stop',
        message: {
          role: 'assistant',
          content: 'answer',
          reasoning_content: reasoning,
        },
      },
    ],
    usage: { prompt_tokens: 2, completion_tokens: 3, total_tokens: 5 },
  })
}

function completionStream() {
  const chunks = [
    {
      choices: [
        {
          index: 0,
          delta: { role: 'assistant', reasoning_content: 'Thinking' },
          finish_reason: null,
        },
      ],
    },
    {
      choices: [
        {
          index: 0,
          delta: { reasoning_content: ' more' },
          finish_reason: null,
        },
      ],
    },
    {
      choices: [
        { index: 0, delta: { content: 'answer' }, finish_reason: null },
      ],
    },
    { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
  ]
  const data =
    chunks
      .map(
        (chunk) =>
          `data: ${JSON.stringify({ id: 'chatcmpl-1', object: 'chat.completion.chunk', created: 1, model: 'test', ...chunk })}\n\n`,
      )
      .join('') + 'data: [DONE]\n\n'
  return new Response(data, {
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('AI SDK 7 provider transport regression', () => {
  function ollamaStream(lines: object[]) {
    // Split mid-line to cover chunks that end inside a JSON object.
    const text = lines.map((line) => JSON.stringify(line)).join('\n') + '\n'
    const middle = Math.floor(text.length / 2)
    const encoder = new TextEncoder()
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(text.slice(0, middle)))
          controller.enqueue(encoder.encode(text.slice(middle)))
          controller.close()
        },
      }),
      { headers: { 'Content-Type': 'application/x-ndjson' } },
    )
  }

  it.each([
    'http://localhost:11434',
    'http://localhost:11434/',
    'http://localhost:11434/api',
    'http://localhost:11434/v1/',
  ])('uses the native Ollama chat API for %s', async (baseUrl) => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        message: {
          role: 'assistant',
          content: 'answer',
          thinking: 'Let me think',
        },
        done: true,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const response = await runOllamaChat(
      conversation,
      { baseUrl } as OllamaProvider,
      false,
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      choices: [
        { message: { content: '<think>Let me think</think>\nanswer' } },
      ],
    })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('http://localhost:11434/api/chat')
    expect(JSON.parse(init.body as string)).toEqual({
      model: conversation.model.id,
      stream: false,
      think: 'medium',
      options: { temperature: 0.2, num_predict: 4096, num_ctx: 8192 },
      messages: [
        { role: 'system', content: 'Be helpful' },
        { role: 'user', content: 'engineered' },
      ],
    })
  })

  it('sends think: true to non-GPT-OSS Ollama reasoning models', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ message: { content: 'answer' }, done: true }),
    )
    vi.stubGlobal('fetch', fetchMock)
    await runOllamaChat(
      {
        ...conversation,
        model: { ...conversation.model, id: OllamaModelIDs.QWEN3_32B },
      },
      { baseUrl: 'http://localhost:11434' } as OllamaProvider,
      false,
    )
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toMatchObject({ think: true })
  })

  it('streams Ollama reasoning and text as think-tagged text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ollamaStream([
          { message: { thinking: 'Thinking' }, done: false },
          { message: { thinking: ' more' }, done: false },
          { message: { content: 'answer' }, done: false },
          { message: { content: '' }, done: true },
        ]),
      ),
    )
    const response = await runOllamaChat(
      conversation,
      { baseUrl: 'http://localhost:11434' } as OllamaProvider,
      true,
    )
    expect(response.headers.get('content-type')).toBe(
      'text/plain; charset=utf-8',
    )
    expect(await response.text()).toBe('<think>Thinking more</think>\nanswer')
  })

  it('streams plain text without thinking tags for a non-reasoning Ollama response', async () => {
    const fetchMock = vi.fn(async () =>
      ollamaStream([
        { message: { content: 'hel' }, done: false },
        { message: { content: 'lo' }, done: true },
      ]),
    )
    vi.stubGlobal('fetch', fetchMock)
    const response = await runOllamaChat(
      {
        ...conversation,
        model: { ...conversation.model, id: OllamaModelIDs.LLAMA32_1b_fp16 },
      },
      { baseUrl: 'http://localhost:11434' } as OllamaProvider,
      true,
    )
    expect(await response.text()).toBe('hello')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string)).not.toHaveProperty('think')
  })

  it('fails the Ollama stream when the server sends an error line', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ollamaStream([
          { message: { content: 'partial' }, done: false },
          { error: 'model crashed' },
        ]),
      ),
    )
    const response = await runOllamaChat(
      conversation,
      { baseUrl: 'http://localhost:11434' } as OllamaProvider,
      true,
    )
    await expect(response.text()).rejects.toThrow('model crashed')
  })

  it('sends SDK image parts as OpenAI image_url content when streaming', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          'data: {"id":"1","choices":[{"index":0,"delta":{"content":"hello"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
          { headers: { 'Content-Type': 'text/event-stream' } },
        ),
    )
    vi.stubGlobal('fetch', fetchMock)
    const imageConversation = {
      ...conversation,
      model: { ...conversation.model, id: 'vision-model' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'describe' },
            {
              type: 'image_url',
              image_url: { url: 'data:image/png;base64,aGVsbG8=' },
            },
          ],
        },
      ],
    } as Conversation
    const response = await runOpenAICompatibleChat(
      imageConversation,
      {
        apiKey: 'test',
        baseUrl: 'https://example.com/v1',
      } as OpenAICompatibleProvider,
      true,
    )
    expect(await response.text()).toBe('hello')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toMatchObject({
      max_tokens: 16384,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'describe' },
            {
              type: 'image_url',
              image_url: { url: 'data:image/png;base64,aGVsbG8=' },
            },
          ],
        },
      ],
    })
  })

  it('uses project Bedrock keys even when AWS_BEARER_TOKEN_BEDROCK is set', async () => {
    vi.stubEnv('AWS_BEARER_TOKEN_BEDROCK', 'server-token')
    const fetchMock = vi.fn(async () =>
      Response.json({
        output: {
          message: { role: 'assistant', content: [{ text: 'answer' }] },
        },
        stopReason: 'end_turn',
        usage: { inputTokens: 2, outputTokens: 1, totalTokens: 3 },
        metrics: { latencyMs: 1 },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    try {
      await runBedrockChat(
        {
          ...conversation,
          model: { ...conversation.model, id: 'amazon.nova-lite-v1:0' },
        },
        {
          accessKeyId: 'test-access',
          secretAccessKey: 'test-secret',
          region: 'us-east-1',
        } as BedrockProvider,
        false,
      )
    } finally {
      vi.unstubAllEnvs()
    }
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const authorization = new Headers(init.headers).get('authorization')
    expect(authorization).toContain('Credential=test-access/')
    expect(authorization).not.toContain('server-token')
  })

  it('authenticates Bedrock with the migrated credential settings', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        output: {
          message: { role: 'assistant', content: [{ text: 'answer' }] },
        },
        stopReason: 'end_turn',
        usage: { inputTokens: 2, outputTokens: 1, totalTokens: 3 },
        metrics: { latencyMs: 1 },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const response = await runBedrockChat(
      {
        ...conversation,
        model: { ...conversation.model, id: 'amazon.nova-lite-v1:0' },
      },
      {
        accessKeyId: 'test-access',
        secretAccessKey: 'test-secret',
        region: 'us-east-1',
      } as BedrockProvider,
      false,
    )
    expect(await response.json()).toEqual({
      choices: [{ message: { content: 'answer' } }],
    })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toContain('bedrock-runtime.us-east-1.amazonaws.com')
    expect(new Headers(init.headers).get('authorization')).toContain(
      'Credential=test-access/',
    )
    expect(JSON.parse(init.body as string)).toMatchObject({
      inferenceConfig: { maxTokens: 4096 },
      system: [{ text: 'Be helpful' }],
    })
  })
})

import { delay, http, HttpResponse } from 'msw'
import { STREAM_DELAY_MS } from '../fixtures/chat'
import {
  WORKSPACE_REASONING,
  WORKSPACE_REPLY,
  WORKSPACE_SOURCES,
  WORKSPACE_STREAM_ERROR,
} from '../fixtures/workspace'

type Chunk = Record<string, unknown>

const HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'x-vercel-ai-ui-message-stream': 'v1',
}

const words = (text: string) => text.split(/(?<=\s)/)

/** Sends AI SDK UI message chunks as server-sent events, like the real route. */
function uiMessageStream(chunks: () => AsyncGenerator<Chunk>) {
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for await (const chunk of chunks())
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`))
      controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      controller.close()
    },
  })
}

function lastUserText(body: unknown): string {
  const messages = (body as { messages?: { role: string; parts?: Chunk[] }[] })
    ?.messages
  const last = messages?.filter((m) => m.role === 'user').at(-1)
  return (last?.parts ?? [])
    .flatMap((p) => (p.type === 'text' ? [String(p.text)] : []))
    .join('\n')
}

async function* workspaceReply(query: string, modelId?: string) {
  yield {
    type: 'start',
    messageId: crypto.randomUUID(),
    messageMetadata: { modelId },
  }

  yield { type: 'start-step' }
  const toolCallId = crypto.randomUUID()
  yield {
    type: 'tool-input-available',
    toolCallId,
    toolName: 'searchDocuments',
    input: { query },
  }
  await delay(600)
  yield {
    type: 'tool-output-available',
    toolCallId,
    output: { sources: WORKSPACE_SOURCES },
  }
  yield { type: 'finish-step' }

  yield { type: 'start-step' }
  yield { type: 'reasoning-start', id: 'r1' }
  for (const word of words(WORKSPACE_REASONING)) {
    yield { type: 'reasoning-delta', id: 'r1', delta: word }
    await delay(STREAM_DELAY_MS)
  }
  yield { type: 'reasoning-end', id: 'r1' }

  yield { type: 'text-start', id: 't1' }
  for (const word of words(WORKSPACE_REPLY)) {
    yield { type: 'text-delta', id: 't1', delta: word }
    await delay(STREAM_DELAY_MS)
  }
  yield { type: 'text-end', id: 't1' }
  yield { type: 'message-metadata', messageMetadata: { contextTokens: 1830 } }
  yield { type: 'finish-step' }
  yield {
    type: 'finish',
    finishReason: 'stop',
    messageMetadata: {
      usage: { inputTokens: 1420, outputTokens: 410 },
    },
  }
}

export const workspaceHandlers = [
  http.post('*/api/chat/workspace', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      modelId?: string
    }
    await delay(300)
    return new HttpResponse(
      uiMessageStream(() =>
        workspaceReply(lastUserText(body) || 'recursion', body.modelId),
      ),
      { headers: HEADERS },
    )
  }),
]

/** The model fails after the document search, the way a provider outage looks. */
export const workspaceModelErrorHandler = http.post(
  '*/api/chat/workspace',
  () =>
    new HttpResponse(
      uiMessageStream(async function* () {
        yield { type: 'start', messageId: crypto.randomUUID() }
        yield { type: 'error', errorText: WORKSPACE_STREAM_ERROR }
      }),
      { headers: HEADERS },
    ),
)

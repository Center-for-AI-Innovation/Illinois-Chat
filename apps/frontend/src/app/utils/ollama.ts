import { type ModelMessage } from 'ai'
import { type Conversation } from '~/types/chat'
import {
  type NCSAHostedProvider,
  type OllamaProvider,
} from '~/utils/modelProviders/LLMProvider'
import { OllamaModelIDs } from '~/utils/modelProviders/ollama'
import { decryptKeyIfNeeded } from '~/utils/crypto'
import { ncsaHostedAuthHeaders } from '~/utils/ncsaHostedAuth'
import { NextResponse } from 'next/server'
import { getLogger } from '~/utils/server/log'
import { logStreamFailure } from '~/utils/server/streamErrors'

const log = getLogger('llm.ollama')

// Models that reason when the native API is sent `think`.
const OllamaReasoningModels = new Set<string>([
  OllamaModelIDs.GPT_OSS_120B,
  OllamaModelIDs.GPT_OSS_20B,
  OllamaModelIDs.DEEPSEEK_R1_70B,
  OllamaModelIDs.DEEPSEEK_R1_32B,
  OllamaModelIDs.DEEPSEEK_R1_14b_qwen_fp16,
  OllamaModelIDs.QWEN3_32B,
])

// GPT-OSS takes 'low'/'medium'/'high' instead of true.
const GPT_OSS_MODELS = new Set<string>([
  OllamaModelIDs.GPT_OSS_120B,
  OllamaModelIDs.GPT_OSS_20B,
])

interface OllamaChatChunk {
  message?: { content?: string; thinking?: string }
  error?: string
}

// The native /api/chat is used, not the OpenAI-compatible /v1: only the native
// API takes num_ctx, and without it Ollama truncates prompts to its default
// context (4096 tokens) without an error.
function ollamaChatRequest(conversation: Conversation, stream: boolean) {
  const modelId = conversation.model.id
  return {
    model: modelId,
    messages: convertConversatonToVercelAISDKv3(conversation),
    stream,
    ...(OllamaReasoningModels.has(modelId) && {
      think: GPT_OSS_MODELS.has(modelId) ? 'medium' : true,
    }),
    options: {
      temperature: conversation.temperature,
      num_predict: 4096,
      ...(conversation.model.tokenLimit && {
        num_ctx: conversation.model.tokenLimit,
      }),
    },
  }
}

function withThinking(content: string, thinking: string | undefined) {
  return thinking ? `<think>${thinking}</think>\n${content}` : content
}

// Turns Ollama's NDJSON stream into the plain-text format of the chat, with
// reasoning in <think> tags.
function toThinkingText(body: ReadableStream<Uint8Array>): Response {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let buffer = ''
  let thinking = false

  const render = (line: string) => {
    if (!line.trim()) return ''
    const chunk = JSON.parse(line) as OllamaChatChunk
    if (chunk.error) throw new Error(`Ollama stream error: ${chunk.error}`)
    let output = ''
    if (chunk.message?.thinking) {
      if (!thinking) output += '<think>'
      thinking = true
      output += chunk.message.thinking
    }
    if (chunk.message?.content) {
      if (thinking) output += '</think>\n'
      thinking = false
      output += chunk.message.content
    }
    return output
  }

  return new Response(
    new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) {
              let output = render(buffer + decoder.decode())
              if (thinking) output += '</think>\n'
              if (output) controller.enqueue(encoder.encode(output))
              controller.close()
              return
            }
            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop() ?? ''
            const output = lines.map(render).join('')
            if (output) {
              controller.enqueue(encoder.encode(output))
              return
            }
          }
        } catch (error) {
          controller.error(error)
        }
      },
      async cancel(reason) {
        await reader.cancel(reason)
      },
    }),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}

export async function runOllamaChat(
  conversation: Conversation,
  ollamaProvider: OllamaProvider | NCSAHostedProvider,
  stream: boolean,
) {
  try {
    if (!ollamaProvider.baseUrl || ollamaProvider.baseUrl === '') {
      ollamaProvider.baseUrl = process.env.OLLAMA_SERVER_URL
    }

    // Check if provider is properly configured
    if (!ollamaProvider.baseUrl) {
      throw new Error(
        'Ollama server URL is not configured. Set it up in the Admin Dashboard, or use a different LLM.',
      )
    }

    const baseUrl = (await decryptKeyIfNeeded(
      ollamaProvider.baseUrl!,
    )) as string
    try {
      if (conversation.messages.length === 0) {
        throw new Error('Conversation messages array is empty')
      }

      const response = await fetch(
        `${baseUrl.replace(/\/(?:api|v1)\/?$/, '').replace(/\/$/, '')}/api/chat`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            // Only NCSA's own endpoint gets NCSA_HOSTED_API_KEY; a
            // project-supplied baseUrl must never receive server credentials.
            ...ncsaHostedAuthHeaders(baseUrl),
          },
          body: JSON.stringify(ollamaChatRequest(conversation, stream)),
        },
      )
      if (!response.ok || !response.body) {
        const errorText = await response.text().catch(() => '')
        throw Object.assign(
          new Error(`Ollama API error: ${response.status} - ${errorText}`),
          { statusCode: response.status },
        )
      }

      if (stream) {
        return logStreamFailure(toThinkingText(response.body), log, {
          model: conversation.model.id,
        })
      }
      const data = (await response.json()) as OllamaChatChunk
      if (data.error) throw new Error(`Ollama API error: ${data.error}`)
      return NextResponse.json({
        choices: [
          {
            message: {
              content: withThinking(
                data.message?.content ?? '',
                data.message?.thinking,
              ),
            },
          },
        ],
      })
    } catch (apiError) {
      log.warn('Ollama API error', {
        provider: ollamaProvider?.provider,
        model: conversation?.model?.id,
        status: (apiError as { statusCode?: number })?.statusCode,
      })

      // Handle specific API errors
      if (apiError instanceof Error) {
        if (
          apiError.message.includes('timeout') ||
          apiError.message.includes('ECONNREFUSED') ||
          apiError.message.includes('ECONNRESET')
        ) {
          throw new Error(
            `Ollama server connection failed: ${apiError.message}. Please check if the Ollama server is running.`,
          )
        } else if (
          apiError.message.includes('not found') ||
          apiError.message.includes('404')
        ) {
          throw new Error(
            `Ollama model '${conversation.model.id}' not found on server. Please check if the model is installed.`,
          )
        } else {
          throw apiError // rethrow with original context
        }
      } else {
        throw new Error('Unknown error when connecting to Ollama')
      }
    }
  } catch (error) {
    log.error(
      'Ollama chat request failed',
      {
        provider: ollamaProvider?.provider,
        model: conversation?.model?.id,
        status: (error as { statusCode?: number })?.statusCode,
      },
      error,
    )
    // return error
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error occurred when running Ollama',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  }
}

function convertConversatonToVercelAISDKv3(
  conversation: Conversation,
): ModelMessage[] {
  const coreMessages: ModelMessage[] = []

  // Add system message as the first message
  const systemMessage = conversation.messages.findLast(
    (msg) => msg.latestSystemMessage !== undefined,
  )
  if (systemMessage) {
    // console.log(
    //     'Found system message, latestSystemMessage: ',
    //     systemMessage.latestSystemMessage,
    // )
    coreMessages.push({
      role: 'system',
      content: systemMessage.latestSystemMessage || '',
    })
  }

  // Convert other messages
  conversation.messages.forEach((message, index) => {
    if (message.role === 'system') return // Skip system message as it's already added

    let content: string
    if (
      index === conversation.messages.length - 1 &&
      message.role === 'user' &&
      message.finalPromtEngineeredMessage
    ) {
      content = message.finalPromtEngineeredMessage
    } else if (Array.isArray(message.content)) {
      content = message.content
        .filter((c) => c.type === 'text')
        .map((c) => c.text)
        .join('\n')
    } else {
      content = message.content as string
    }

    coreMessages.push({
      role: message.role as 'user' | 'assistant',
      content: content,
    })
  })

  return coreMessages
}

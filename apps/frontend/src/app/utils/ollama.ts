import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { type ModelMessage, generateText, streamText } from 'ai'
import { toThinkingTextResponse } from '~/utils/aiStream'
import { type Conversation } from '~/types/chat'
import {
  type NCSAHostedProvider,
  type OllamaProvider,
} from '~/utils/modelProviders/LLMProvider'
import { OllamaReasoningModels } from '~/utils/modelProviders/ollama'
import { decryptKeyIfNeeded } from '~/utils/crypto'
import { ncsaHostedAuthHeaders } from '~/utils/ncsaHostedAuth'
import { NextResponse } from 'next/server'
import { getLogger } from '~/utils/server/log'
import { logStreamFailure } from '~/utils/server/streamErrors'

const log = getLogger('llm.ollama')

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
      const ollama = createOpenAICompatible({
        name: 'ollama',
        baseURL: `${baseUrl.replace(/\/(?:api|v1)\/?$/, '').replace(/\/$/, '')}/v1`,
        // Only NCSA's own endpoint gets NCSA_HOSTED_API_KEY; a project-supplied
        // baseUrl must never receive server credentials.
        headers: ncsaHostedAuthHeaders(baseUrl),
      })

      if (conversation.messages.length === 0) {
        throw new Error('Conversation messages array is empty')
      }

      const commonParams = {
        model: ollama(conversation.model.id),
        allowSystemInMessages: true,
        messages: convertConversatonToVercelAISDKv3(conversation),
        temperature: conversation.temperature,
        maxOutputTokens: 4096,
        // Ollama's /v1 turns reasoning_effort into its think flag; without it
        // DeepSeek-R1 and Qwen3 may answer without reasoning.
        ...(OllamaReasoningModels.has(conversation.model.id) && {
          providerOptions: { ollama: { reasoningEffort: 'medium' } },
        }),
      }

      // The OpenAI endpoint uses the server/model context size (num_ctx).
      if (stream) {
        const result = streamText({
          ...commonParams,
          // streamText does not throw when the provider fails: the error comes
          // as a part of the stream, and the reply is an empty 200. onError is
          // the one place that sees it.
          onError: ({ error }) =>
            log.error(
              'LLM stream failed',
              { model: conversation.model.id },
              error,
            ),
        })
        return logStreamFailure(toThinkingTextResponse(result), log, {
          model: conversation.model.id,
        })
      } else {
        const result = await generateText(commonParams)
        const content = result.finalStep.reasoningText
          ? `<think>${result.finalStep.reasoningText}</think>\n${result.text}`
          : result.text
        return NextResponse.json({ choices: [{ message: { content } }] })
      }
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

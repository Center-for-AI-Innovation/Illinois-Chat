import {
  createTextStreamResponse,
  toTextStream,
  type ModelMessage,
  generateText,
  streamText,
} from 'ai'
import type { Conversation } from '~/types/chat'
import type { SambaNovaProvider } from '~/utils/modelProviders/LLMProvider'
import { createOpenAI } from '@ai-sdk/openai'
import { decrypt } from '~/utils/crypto'
import { SambaNovaModels } from '~/utils/modelProviders/types/SambaNova'
import { getLogger } from '~/utils/server/log'
import { logStreamFailure } from '~/utils/server/streamErrors'

const log = getLogger('llm.sambanova')

export async function runSambaNovaChat(
  conversation: Conversation,
  sambaNovaProvider: SambaNovaProvider,
  stream: boolean,
) {
  if (!conversation) {
    throw new Error('Conversation is missing')
  }

  if (!sambaNovaProvider.apiKey) {
    throw new Error('SambaNova API key is missing')
  }

  try {
    const openai = createOpenAI({
      baseURL: 'https://api.sambanova.ai/v1',
      apiKey: await decrypt(
        sambaNovaProvider.apiKey,
        process.env.NEXT_PUBLIC_SIGNING_KEY as string,
      ),
    })

    if (conversation.messages.length === 0) {
      throw new Error('Conversation messages array is empty')
    }

    // Validate model ID
    if (
      !Object.values(SambaNovaModels).some(
        (model) => model.id === conversation.model.id,
      )
    ) {
      throw new Error(`Invalid SambaNova model ID: ${conversation.model.id}`)
    }

    const model = openai.chat(conversation.model.id)
    const messages = convertConversationToVercelAISDKv3(conversation)

    // Get model's token limit
    const modelConfig = Object.values(SambaNovaModels).find(
      (m) => m.id === conversation.model.id,
    )
    if (!modelConfig) {
      throw new Error(
        `Model configuration not found for ${conversation.model.id}`,
      )
    }

    const commonParams = {
      model: model,
      allowSystemInMessages: true,
      messages: messages,
      temperature: conversation.temperature || 0.7,
      maxOutputTokens: 4096,
    }

    log.debug('SambaNova request', {
      model: conversation.model.id,
      temperature: commonParams.temperature,
      maxOutputTokens: commonParams.maxOutputTokens,
      messages: messages.length,
    })

    if (stream) {
      try {
        const result = await streamText({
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
        return logStreamFailure(
          createTextStreamResponse({
            stream: toTextStream({ stream: result.stream }),
          }),
          log,
          {
            model: conversation.model.id,
          },
        )
      } catch (error) {
        // Logged once by the outer catch.
        throw error
      }
    } else {
      try {
        const result = await generateText(commonParams)
        const choices = [{ message: { content: result.text } }]
        return { choices }
      } catch (error) {
        // Logged once by the outer catch.
        throw error
      }
    }
  } catch (error) {
    log.error(
      'SambaNova chat request failed',
      {
        provider: 'SambaNova',
        model: conversation?.model?.id,
        stream,
        status: (error as { statusCode?: number })?.statusCode,
      },
      error,
    )
    throw error
  }
}

function convertConversationToVercelAISDKv3(
  conversation: Conversation,
): ModelMessage[] {
  const coreMessages: ModelMessage[] = []

  const systemMessage = conversation.messages.findLast(
    (msg) => msg.latestSystemMessage !== undefined,
  )
  if (systemMessage) {
    coreMessages.push({
      role: 'system',
      content: systemMessage.latestSystemMessage || '',
    })
  }

  conversation.messages.forEach((message, index) => {
    if (message.role === 'system') return

    let content: string
    if (index === conversation.messages.length - 1 && message.role === 'user') {
      content = message.finalPromtEngineeredMessage || ''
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

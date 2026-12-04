import {
  createTextStreamResponse,
  toTextStream,
  type ModelMessage,
  generateText,
  streamText,
} from 'ai'
import type { Conversation } from '~/types/chat'
import type { BedrockProvider } from '~/utils/modelProviders/LLMProvider'
import { createAmazonBedrock } from '@ai-sdk/amazon-bedrock'
import { decryptKeyIfNeeded } from '~/utils/crypto'
import { NextResponse } from 'next/server'
import { getLogger } from '~/utils/server/log'
import { logStreamFailure } from '~/utils/server/streamErrors'

const log = getLogger('llm.bedrock')

export async function runBedrockChat(
  conversation: Conversation,
  bedrockProvider: BedrockProvider,
  stream: boolean,
) {
  try {
    if (!conversation) {
      throw new Error('Conversation is missing - please refresh the page')
    }

    if (
      !bedrockProvider.accessKeyId ||
      !bedrockProvider.secretAccessKey ||
      !bedrockProvider.region
    ) {
      throw new Error(
        'AWS credentials are missing - please refresh the page, or add credentials in the Admin Dashboard',
      )
    }

    const bedrock = createAmazonBedrock({
      // An empty apiKey keeps the SDK from using AWS_BEARER_TOKEN_BEDROCK from
      // the server's environment in place of this project's credentials.
      apiKey: '',
      region: bedrockProvider.region,
      accessKeyId: await decryptKeyIfNeeded(bedrockProvider.accessKeyId),
      secretAccessKey: await decryptKeyIfNeeded(
        bedrockProvider.secretAccessKey,
      ),
    })

    if (conversation.messages.length === 0) {
      throw new Error('Conversation messages array is empty')
    }
    const commonParams = {
      model: bedrock(conversation.model.id),
      allowSystemInMessages: true,
      messages: convertConversationToBedrockFormat(conversation),
      temperature: conversation.temperature,
      maxOutputTokens: 4096,
      type: 'text-delta' as const,
      tools: {},
      toolChoice: undefined,
    }

    if (stream) {
      const result = await streamText({
        ...commonParams,
        messages: commonParams.messages.map((msg) => ({
          role: msg.role === 'tool' ? 'tool' : msg.role,
          content: msg.content,
        })) as ModelMessage[],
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
    } else {
      const result = await generateText(commonParams)
      const choices = [{ message: { content: result.text } }]
      return NextResponse.json({ choices })
    }
  } catch (error) {
    log.error(
      'Bedrock chat request failed',
      {
        provider: 'Bedrock',
        model: conversation?.model?.id,
        status: (error as { statusCode?: number })?.statusCode,
      },
      error,
    )
    throw error
  }
}

function convertConversationToBedrockFormat(
  conversation: Conversation,
): ModelMessage[] {
  const messages = []
  const systemMessage = conversation.messages.findLast(
    (msg) => msg.latestSystemMessage !== undefined,
  )
  if (systemMessage) {
    messages.push({
      role: 'system',
      content: systemMessage.latestSystemMessage || '',
    })
  }

  conversation.messages.forEach((message, index) => {
    if (message.role === 'system') {
      return
    }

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

    messages.push({
      role: message.role === 'user' ? 'user' : 'assistant',
      content: content,
    })
  })
  return messages as ModelMessage[]
}

import {
  createTextStreamResponse,
  toTextStream,
  generateText,
  streamText,
} from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { NextResponse } from 'next/server'
import { convertConversationToCoreMessagesWithoutSystem } from '~/utils/apiUtils'
import { type AuthenticatedRequest } from '~/utils/appRouterAuth'
import { withCourseAccessFromRequest } from '~/app/api/authorization'
import { getLogger } from '~/utils/server/log'
import { logStreamFailure } from '~/utils/server/streamErrors'

const log = getLogger('api.chat.vlm')

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const revalidate = 0

async function handler(req: AuthenticatedRequest): Promise<NextResponse> {
  try {
    const { conversation, stream } = await req.json()

    const openai = createOpenAI({
      baseURL: process.env.NCSA_HOSTED_VLM_BASE_URL,
      apiKey: 'non-empty',
    })

    const messages =
      convertConversationToCoreMessagesWithoutSystem(conversation)
    // const messages = convertToModelMessages(conversation)

    if (stream) {
      const result = await streamText({
        model: openai.chat(conversation.model.id),
        temperature: conversation.temperature,
        messages,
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
      const response = logStreamFailure(
        createTextStreamResponse({
          stream: toTextStream({ stream: result.stream }),
        }),
        log,
        { model: conversation.model.id },
      )
      return new NextResponse(response.body, {
        status: response.status,
        headers: response.headers,
      })
    } else {
      const result = await generateText({
        model: openai.chat(conversation.model.id),
        temperature: conversation.temperature,
        messages,
      })
      const choices = [{ message: { content: result.text } }]
      return NextResponse.json({ choices })
    }
  } catch (error) {
    log.error('NCSA hosted VLM chat request failed', undefined, error)

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    } else {
      return NextResponse.json(
        { error: 'An unknown error occurred' },
        { status: 500 },
      )
    }
  }
}

export const POST = withCourseAccessFromRequest('any')(handler)

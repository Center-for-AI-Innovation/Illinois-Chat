import { delay, http, HttpResponse } from 'msw'
import {
  ASSISTANT_REPLY,
  CONTEXTS,
  makeConversations,
  STREAM_DELAY_MS,
} from '../fixtures/chat'
import { makeLLMProviders } from '../fixtures/models'
import { courseNameFrom, currentEmail } from './helpers'

/** Streams text word by word, the way /api/allNewRoutingChat does. */
function streamText(text: string) {
  const encoder = new TextEncoder()
  const words = text.split(/(?<=\s)/)
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const word of words) {
        controller.enqueue(encoder.encode(word))
        await delay(STREAM_DELAY_MS)
      }
      controller.close()
    },
  })
}

export const chatHandlers = [
  http.post('*/api/models', () => HttpResponse.json(makeLLMProviders())),
  http.post('*/api/UIUC-api/upsertLLMProviders', () =>
    HttpResponse.json({ success: true }),
  ),

  // Conversation history (sidebar)
  http.get('*/api/conversation', ({ request }) => {
    const params = new URL(request.url).searchParams
    const course = params.get('courseName') ?? 'CS101'
    const search = (params.get('searchTerm') ?? '').toLowerCase()
    const conversations = makeConversations(course, currentEmail()).filter(
      (c) => c.name.toLowerCase().includes(search),
    )
    return HttpResponse.json({ conversations, nextCursor: null })
  }),
  http.post('*/api/conversation', () =>
    HttpResponse.json({ message: 'Conversation saved successfully (delta)' }),
  ),
  http.delete('*/api/conversation', () =>
    HttpResponse.json({ message: 'Deleted' }),
  ),
  http.post('*/api/messages/upsert', () =>
    HttpResponse.json({ success: true }),
  ),
  http.post('*/api/deleteMessages', () => HttpResponse.json({ success: true })),
  http.get('*/api/folder', () => HttpResponse.json([])),
  http.post('*/api/folder', () =>
    HttpResponse.json({ message: 'Folder saved successfully' }),
  ),
  http.delete('*/api/folder', () =>
    HttpResponse.json({ message: 'Folder deleted successfully' }),
  ),
  http.post('*/api/UIUC-api/logConversation', () =>
    HttpResponse.json({ success: true }),
  ),
  http.get('*/api/UIUC-api/getUserLastAccess', () =>
    HttpResponse.json({ last_accessed_at: '2026-12-03T17:00:00Z' }),
  ),

  // Sending a message
  http.post('*/api/queryRewrite', () =>
    HttpResponse.json({
      choices: [{ message: { content: 'NO_REWRITE_REQUIRED' } }],
    }),
  ),
  http.post('*/api/getContexts', () => HttpResponse.json(CONTEXTS)),
  http.post('*/api/getContextsMQR', () => HttpResponse.json(CONTEXTS)),
  http.post('*/api/allNewRoutingChat', async () => {
    await delay(400)
    return new HttpResponse(streamText(ASSISTANT_REPLY), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }),
  http.post('*/api/chat-api/chat', async () => {
    await delay(400)
    return new HttpResponse(streamText(ASSISTANT_REPLY), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }),
  http.post('*/api/getDefaultPostPrompt', () =>
    HttpResponse.json({ prompt: 'You are a helpful teaching assistant.' }),
  ),
  http.get('*/api/getDefaultPostPrompt', () =>
    HttpResponse.json({ prompt: 'You are a helpful teaching assistant.' }),
  ),

  // Citation links and file downloads
  http.post('*/api/download', () =>
    HttpResponse.json({
      url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    }),
  ),
  http.post('*/api/UIUC-api/getPresignedUrl', () =>
    HttpResponse.json({
      url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    }),
  ),

  // API keys page
  http.get('*/api/chat-api/keys/fetch', () =>
    HttpResponse.json({ apiKey: 'uc_design_mode_1234567890abcdef' }),
  ),
  http.all('*/api/chat-api/keys/*', () =>
    HttpResponse.json({
      apiKey: 'uc_design_mode_1234567890abcdef',
      success: true,
    }),
  ),

  // Unused course_name lookups some components make
  http.get('*/api/UIUC-api/getDocumentSummary', ({ request }) => {
    void courseNameFrom(request)
    return HttpResponse.json({
      total_file_count: 42,
      total_size_bytes: 187_000_000,
      by_type: [
        { type: 'pdf', file_count: 30, total_size_bytes: 150_000_000 },
        { type: 'docx', file_count: 8, total_size_bytes: 27_000_000 },
        { type: 'web', file_count: 4, total_size_bytes: 10_000_000 },
      ],
    })
  }),
]

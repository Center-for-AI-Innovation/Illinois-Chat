import type { ContextWithMetadata, Conversation } from '~/types/chat'
import {
  OpenAIModelID,
  OpenAIModels,
} from '~/utils/modelProviders/types/openai'

/**
 * The reply every chat message gets in design mode. It streams in word by
 * word, like a real model. `<cite>N</cite>` points at CONTEXTS[N-1] below and
 * renders as a source link.
 */
export const ASSISTANT_REPLY = `Great question! Here's a quick overview.

**Recursion** is when a function calls itself to solve a smaller version of the same problem <cite>1</cite>. Every recursive function needs:

1. A **base case** that stops the recursion
2. A **recursive case** that moves toward the base case

\`\`\`python
def factorial(n):
    if n <= 1:          # base case
        return 1
    return n * factorial(n - 1)  # recursive case
\`\`\`

The midterm covers recursion, lists and dictionaries <cite>2</cite>. Let me know if you'd like a practice problem!`

/** Delay between streamed words, in milliseconds. */
export const STREAM_DELAY_MS = 25

export const CONTEXTS: ContextWithMetadata[] = [
  {
    id: 1,
    text: 'Recursion is a technique in which a function calls itself...',
    readable_filename: 'Lecture 07 - Recursion.pdf',
    course_name: 'CS101',
    'course_name ': 'CS101',
    s3_path: 'courses/CS101/lecture07.pdf',
    pagenumber: '4',
    url: '',
    base_url: '',
  },
  {
    id: 2,
    text: 'Midterm 1 covers weeks 1-6: variables, control flow, lists, dictionaries and recursion.',
    readable_filename: 'Syllabus Fall 2026.pdf',
    course_name: 'CS101',
    'course_name ': 'CS101',
    s3_path: 'courses/CS101/syllabus.pdf',
    pagenumber: '2',
    url: '',
    base_url: '',
  },
]

const model = OpenAIModels[OpenAIModelID.GPT_4o_mini]

/** Past conversations shown in the sidebar. */
export function makeConversations(
  courseName: string,
  email: string | null,
): Conversation[] {
  const base = {
    model,
    prompt: 'You are a helpful teaching assistant.',
    temperature: 0.3,
    folderId: null,
    userEmail: email ?? undefined,
    projectName: courseName,
  }
  return [
    {
      ...base,
      id: 'design-conv-1',
      name: 'When is the midterm?',
      createdAt: '2026-12-03T16:00:00Z',
      updatedAt: '2026-12-03T16:01:00Z',
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: 'When is the midterm and what does it cover?',
        },
        {
          id: 'm2',
          role: 'assistant',
          content:
            'Midterm 1 is on **October 14** in the evening exam slot. It covers weeks 1-6: variables, control flow, lists, dictionaries and recursion <cite>2</cite>.',
          contexts: CONTEXTS,
        },
      ],
    },
    {
      ...base,
      id: 'design-conv-2',
      name: 'Explain recursion simply',
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:05:00Z',
      messages: [
        {
          id: 'm3',
          role: 'user',
          content: 'Explain recursion with a simple example',
        },
        {
          id: 'm4',
          role: 'assistant',
          content: ASSISTANT_REPLY,
          contexts: CONTEXTS,
        },
      ],
    },
    {
      ...base,
      id: 'design-conv-3',
      name: 'MP2 submission steps and a deliberately long conversation title',
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-11-20T10:05:00Z',
      messages: [
        { id: 'm5', role: 'user', content: 'How do I submit MP2?' },
        {
          id: 'm6',
          role: 'assistant',
          content:
            'Push your code to your GitHub repo and run `submit mp2` in the terminal.',
        },
      ],
    },
  ]
}

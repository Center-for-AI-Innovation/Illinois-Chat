import { useQuery } from '@tanstack/react-query'

import { toRequestError } from './requestError'

// The key belongs to the account, so every chatbot's entry holds the same value.
// Invalidate or update the ['apiKey'] prefix, not one course.
export const API_KEY_QUERY_PREFIX = ['apiKey'] as const
export const apiKeyQueryKey = (courseName: string) =>
  ['apiKey', courseName] as const

// The key belongs to the user's account; the course name only scopes access.
export async function fetchApiKey(courseName: string): Promise<string | null> {
  const response = await fetch(
    `/api/chat-api/keys/fetch?course_name=${encodeURIComponent(courseName)}`,
  )
  const data = (await response.json().catch(() => ({}))) as {
    apiKey?: string | null
    error?: unknown
  }
  if (!response.ok) {
    throw toRequestError(data.error, 'Failed to fetch API key.')
  }
  return data.apiKey ?? null
}

export function useFetchApiKey({
  courseName,
  enabled = true,
}: {
  courseName: string
  enabled?: boolean
}) {
  return useQuery({
    queryKey: apiKeyQueryKey(courseName),
    queryFn: () => fetchApiKey(courseName),
    enabled: enabled && Boolean(courseName),
  })
}

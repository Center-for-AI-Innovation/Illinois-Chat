import { useMutation, useQueryClient } from '@tanstack/react-query'

import { API_KEY_QUERY_PREFIX } from './useFetchApiKey'
import { toRequestError } from './requestError'

export async function generateApiKey(courseName: string): Promise<string> {
  const response = await fetch(
    `/api/chat-api/keys/generate?course_name=${encodeURIComponent(courseName)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
  )
  const data = (await response.json().catch(() => ({}))) as {
    apiKey?: string
    error?: unknown
  }
  if (!response.ok || !data.apiKey) {
    throw toRequestError(data.error, 'Failed to generate API key.')
  }
  return data.apiKey
}

export function useGenerateApiKey(courseName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => generateApiKey(courseName),
    onSuccess: async (apiKey) => {
      await queryClient.cancelQueries({ queryKey: API_KEY_QUERY_PREFIX })
      // Same key for every chatbot: update all cached entries.
      queryClient.setQueriesData({ queryKey: API_KEY_QUERY_PREFIX }, apiKey)
    },
    // e.g. 409 when another tab already created the key: show the real state.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: API_KEY_QUERY_PREFIX })
    },
  })
}

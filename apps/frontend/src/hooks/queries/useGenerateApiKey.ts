import { useMutation, useQueryClient } from '@tanstack/react-query'

import { apiKeyQueryKey } from './useFetchApiKey'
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
    onSuccess: (apiKey) => {
      queryClient.setQueryData(apiKeyQueryKey(courseName), apiKey)
    },
  })
}

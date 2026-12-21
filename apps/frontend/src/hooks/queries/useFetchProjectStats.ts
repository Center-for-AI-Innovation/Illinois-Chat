import { useQuery } from '@tanstack/react-query'
import { usageRangeKey } from '~/components/UIUC-Components/usage-analysis/usage-range'
import type { StatsRange } from './useFetchConversationStats'

export interface ProjectStats {
  total_conversations: number
  total_messages: number
  unique_users: number
  avg_conversations_per_user: number
  avg_messages_per_user: number
  avg_messages_per_conversation: number
}

export async function fetchProjectStats(
  courseName: string,
  range?: StatsRange,
): Promise<ProjectStats> {
  const response = await fetch('/api/UIUC-api/getProjectStats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project_name: courseName,
      from_date: range?.from,
      to_date: range?.to,
    }),
  })
  if (!response.ok) {
    throw new Error(
      `Failed to fetch project stats: ${response.statusText || response.status}`,
    )
  }
  return (await response.json()) as ProjectStats
}

export function useFetchProjectStats(
  courseName: string,
  range?: StatsRange,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ['projectStats', courseName, ...usageRangeKey(range)],
    queryFn: () => fetchProjectStats(courseName, range),
    enabled: enabled && Boolean(courseName),
  })
}

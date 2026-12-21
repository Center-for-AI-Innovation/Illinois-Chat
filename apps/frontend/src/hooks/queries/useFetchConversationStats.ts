import { useQuery } from '@tanstack/react-query'
import { usageRangeKey } from '~/components/UIUC-Components/usage-analysis/usage-range'

export interface ConversationStats {
  per_day: Record<string, number>
  per_hour: Record<string, number>
  per_weekday: Record<string, number>
  heatmap: Record<string, Record<string, number>>
  total_count: number
}

export interface StatsRange {
  from?: string
  to?: string
}

// The proxy reads its params from a POST body (the exported GET helper in
// getConversationStats.ts is ignored by the handler).
export async function fetchConversationStats(
  courseName: string,
  range?: StatsRange,
): Promise<ConversationStats> {
  const response = await fetch('/api/UIUC-api/getConversationStats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      course_name: courseName,
      from_date: range?.from,
      to_date: range?.to,
    }),
  })
  if (!response.ok) {
    throw new Error(
      `Failed to fetch conversation stats: ${response.statusText || response.status}`,
    )
  }
  return (await response.json()) as ConversationStats
}

export function useFetchConversationStats(
  courseName: string,
  range?: StatsRange,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ['conversationStats', courseName, ...usageRangeKey(range)],
    queryFn: () => fetchConversationStats(courseName, range),
    enabled: enabled && Boolean(courseName),
  })
}

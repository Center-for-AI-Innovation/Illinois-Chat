import { useQuery } from '@tanstack/react-query'
import { usageRangeKey } from '~/components/UIUC-Components/usage-analysis/usage-range'
import type { StatsRange } from './useFetchConversationStats'

export interface ModelUsage {
  model_name: string
  count: number
  percentage: number
}

export async function fetchModelUsage(
  courseName: string,
  range?: StatsRange,
): Promise<ModelUsage[]> {
  const response = await fetch('/api/UIUC-api/getModelUsageCounts', {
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
      `Failed to fetch model usage: ${response.statusText || response.status}`,
    )
  }
  return (await response.json()) as ModelUsage[]
}

export function useFetchModelUsage(
  courseName: string,
  range?: StatsRange,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ['modelUsage', courseName, ...usageRangeKey(range)],
    queryFn: () => fetchModelUsage(courseName, range),
    enabled: enabled && Boolean(courseName),
  })
}

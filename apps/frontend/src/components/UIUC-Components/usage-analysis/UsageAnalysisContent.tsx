import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { CircleAlert } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/shadcn/ui/alert'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { useFetchConversationStats } from '~/hooks/queries/useFetchConversationStats'
import { useFetchModelUsage } from '~/hooks/queries/useFetchModelUsage'
import { useFetchProjectStats } from '~/hooks/queries/useFetchProjectStats'
import { ChatTimesHeatmap } from './ChatTimesHeatmap'
import { ConversationsHistogram } from './ConversationsHistogram'
import { EngagementCard } from './EngagementCard'
import { buildHistogramSlots } from './histogram-slots'
import { ModelsUsedCard } from './ModelsUsedCard'
import { TotalsRow } from './TotalsRow'
import { UsageAnalysisHeader } from './UsageAnalysisHeader'
import { UsageEmptyState } from './UsageEmptyState'
import {
  getUsageRange,
  todayInUsageTimezone,
  type UsageRangeSelection,
} from './usage-range'

export function UsageAnalysisContent({ courseName }: { courseName: string }) {
  const [selection, setSelection] = useState<UsageRangeSelection>({
    preset: 'last30',
  })
  const range = useMemo(() => getUsageRange(selection), [selection])
  const isAllTime = range.preset === 'all'

  const statsRange = { from: range.from, to: range.to }
  const conversations = useFetchConversationStats(courseName, statsRange)
  const previousConversations = useFetchConversationStats(
    courseName,
    range.previous ?? undefined,
    { enabled: range.previous != null },
  )
  // All time: the "since" date, and the start of the All time histogram.
  const allTimeConversations = useFetchConversationStats(courseName)

  const projectStats = useFetchProjectStats(courseName, statsRange)
  const previousProject = useFetchProjectStats(
    courseName,
    range.previous ?? undefined,
    { enabled: range.previous != null },
  )
  const allTimeProject = useFetchProjectStats(courseName)
  const modelUsage = useFetchModelUsage(courseName, statsRange)

  const earliestDay = useMemo(() => {
    const keys = Object.keys(allTimeConversations.data?.per_day ?? {})
    return keys.length > 0 ? keys.sort()[0] : undefined
  }, [allTimeConversations.data])

  const slots = useMemo(() => {
    const perDay = conversations.data?.per_day ?? {}
    const startDay = isAllTime ? earliestDay : range.startDay
    const endDay = isAllTime ? todayInUsageTimezone() : range.endDay
    if (!startDay || !endDay) return []
    return buildHistogramSlots(perDay, startDay, endDay, range.bucket)
  }, [conversations.data, isAllTime, earliestDay, range])

  const isLoading = conversations.isLoading || projectStats.isLoading
  const total = conversations.data?.total_count ?? 0
  // The cards hidden by the empty state read project stats (conversations and
  // messages tables), while the histogram and heatmap read the conversation
  // monitor. Show the data when either source has any, so the page never
  // shows the empty state next to non-zero People or Messages. Export uses the
  // same check.
  const rangeConversations = projectStats.data?.total_conversations ?? 0
  const hasConversations = total > 0 || rangeConversations > 0
  const period = isAllTime ? null : range.label

  const totals = (
    <TotalsRow
      conversations={total}
      people={projectStats.data?.unique_users ?? 0}
      messages={projectStats.data?.total_messages ?? 0}
      previous={
        range.previous
          ? {
              conversations: previousConversations.data?.total_count,
              people: previousProject.data?.unique_users,
              messages: previousProject.data?.total_messages,
            }
          : null
      }
      period={period}
      allTime={{
        conversations: allTimeProject.data?.total_conversations ?? 0,
        people: allTimeProject.data?.unique_users ?? 0,
        messages: allTimeProject.data?.total_messages ?? 0,
      }}
      since={earliestDay ? dayjs(earliestDay).format('MMM D, YYYY') : null}
    />
  )

  return (
    <div className="flex flex-col gap-6 px-10 pt-10 pb-8">
      <UsageAnalysisHeader
        courseName={courseName}
        selection={selection}
        onSelectionChange={setSelection}
        conversationCount={Math.max(total, rangeConversations)}
        exportRange={statsRange}
      />

      {conversations.isError && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            We couldn&apos;t load usage data. Please refresh or try again later.
          </AlertDescription>
        </Alert>
      )}

      {conversations.isError ? null : isLoading ? (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : (
        <>
          {totals}
          {hasConversations ? (
            <>
              <EngagementCard stats={projectStats.data} />
              <ConversationsHistogram slots={slots} bucket={range.bucket} />
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
                <ChatTimesHeatmap heatmap={conversations.data?.heatmap} />
                <ModelsUsedCard models={modelUsage.data} />
              </div>
            </>
          ) : (
            <UsageEmptyState
              courseName={courseName}
              rangeTitle={range.title}
              isAllTime={isAllTime}
              onShowAllTime={() => setSelection({ preset: 'all' })}
            />
          )}
        </>
      )}
    </div>
  )
}

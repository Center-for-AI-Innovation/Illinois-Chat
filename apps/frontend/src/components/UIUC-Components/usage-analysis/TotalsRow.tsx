import { MessageSquare, MessagesSquare, Users } from 'lucide-react'

import { formatDelta } from './formatDelta'
import { RANGE_TOTALS_ENABLED } from './range-totals'
import { StatCard } from './StatCard'

export interface TotalsCounts {
  conversations: number
  people: number
  messages: number
}

export interface TotalsRowProps {
  /** Conversations in the selected range (from getConversationStats). */
  conversations: number
  /** People and Messages: all time until RANGE_TOTALS_ENABLED. */
  people: number
  messages: number
  /** Previous period of equal length; null for All time. */
  previous: Partial<TotalsCounts> | null
  /** "30 days", "7 days", ...; null for All time. */
  period: string | null
  allTime: TotalsCounts
  /** Formatted date of the first conversation, e.g. "Aug 26, 2026". */
  since?: string | null
}

const fmt = (n: number) => n.toLocaleString('en-US')

export function TotalsRow({
  conversations,
  people,
  messages,
  previous,
  period,
  allTime,
  since,
}: TotalsRowProps) {
  const showRangeDeltas = RANGE_TOTALS_ENABLED && previous != null
  const allTimeLine =
    allTime.conversations === 0 &&
    allTime.people === 0 &&
    allTime.messages === 0
      ? 'All time: 0. Totals start counting from the first conversation.'
      : `All time: ${fmt(allTime.conversations)} conversations · ${fmt(allTime.people)} people · ${fmt(allTime.messages)} messages${since ? ` since ${since}` : ''}`

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          label="Conversations"
          value={conversations}
          icon={<MessageSquare className="size-4" />}
          delta={formatDelta(conversations, previous?.conversations, period)}
        />
        <StatCard
          label="People"
          value={people}
          icon={<Users className="size-4" />}
          delta={
            showRangeDeltas
              ? formatDelta(people, previous?.people, period)
              : null
          }
        />
        <StatCard
          label="Messages"
          value={messages}
          icon={<MessagesSquare className="size-4" />}
          delta={
            showRangeDeltas
              ? formatDelta(messages, previous?.messages, period)
              : null
          }
        />
      </div>
      <p className="text-sm leading-5 text-(--foreground-subtle)">
        {allTimeLine}
      </p>
    </div>
  )
}

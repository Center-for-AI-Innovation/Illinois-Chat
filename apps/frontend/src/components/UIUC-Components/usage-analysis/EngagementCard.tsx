import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'

export interface EngagementAverages {
  avg_conversations_per_user: number
  avg_messages_per_user: number
  avg_messages_per_conversation: number
}

const formatAverage = (value: number | undefined) =>
  (Number.isFinite(value) ? (value as number) : 0).toLocaleString('en-US', {
    maximumFractionDigits: 1,
  })

export function EngagementCard({
  stats,
}: {
  stats: EngagementAverages | undefined
}) {
  const tiles = [
    {
      label: 'conversations per person',
      value: stats?.avg_conversations_per_user,
    },
    { label: 'messages per person', value: stats?.avg_messages_per_user },
    {
      label: 'messages per conversation',
      value: stats?.avg_messages_per_conversation,
    },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Engagement</CardTitle>
        <CardDescription>Averages for the selected range.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="bg-muted flex flex-col gap-1 rounded-lg p-4"
          >
            <span className="text-2xl leading-8 font-bold">
              {formatAverage(tile.value)}
            </span>
            <span className="text-sm leading-5 text-(--foreground-subtle)">
              {tile.label}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

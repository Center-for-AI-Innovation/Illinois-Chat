import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'
import {
  HEAT_OPACITY,
  WEEKDAYS,
  heatmapMax,
  quantizeHeat,
  type HeatLevel,
} from './heatmap-quantize'

const HOURS = Array.from({ length: 24 }, (_, h) => h)

function hourLabel(hour: number): string {
  if (hour === 0) return '12a'
  if (hour === 12) return '12p'
  return hour < 12 ? `${hour}a` : `${hour - 12}p`
}

function HeatCell({
  level,
  title,
  testId,
}: {
  level: HeatLevel
  title?: string
  testId?: string
}) {
  return (
    <div
      title={title}
      data-testid={testId}
      data-level={level}
      className="bg-muted h-6 rounded-[3px]"
    >
      {level > 0 && (
        <div
          className="h-full w-full rounded-[3px]"
          style={{
            backgroundColor: 'var(--chart-1)',
            opacity: HEAT_OPACITY[level],
          }}
        />
      )}
    </div>
  )
}

export function ChatTimesHeatmap({
  heatmap,
}: {
  heatmap: Record<string, Record<string, number>> | undefined
}) {
  const data = heatmap ?? {}
  const max = heatmapMax(data)

  return (
    <Card>
      <CardHeader>
        <CardTitle>When people chat</CardTitle>
        <CardDescription>
          Conversations by weekday and hour (Central time).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div
          className="grid gap-x-[3px] gap-y-[3px]"
          style={{ gridTemplateColumns: 'auto repeat(24, minmax(0, 1fr))' }}
        >
          {WEEKDAYS.map((day) => (
            <div key={day} className="contents">
              <span className="pr-2 text-xs leading-6 text-(--foreground-subtle)">
                {day.slice(0, 3)}
              </span>
              {HOURS.map((hour) => {
                const count = data[day]?.[String(hour)] ?? 0
                return (
                  <HeatCell
                    key={hour}
                    level={quantizeHeat(count, max)}
                    testId={`heat-${day}-${hour}`}
                    title={`${day} ${hourLabel(hour)}: ${count} ${count === 1 ? 'conversation' : 'conversations'}`}
                  />
                )
              })}
            </div>
          ))}
          <span aria-hidden="true" />
          {HOURS.map((hour) => (
            <span
              key={hour}
              className="text-center text-[10px] leading-4 text-(--foreground-subtle)"
            >
              {hour % 6 === 0 ? hourLabel(hour) : ''}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2 text-xs text-(--foreground-subtle)">
          <span>Fewer</span>
          <div className="flex w-24 gap-[3px]">
            {([0, 1, 2, 3, 4] as HeatLevel[]).map((level) => (
              <div key={level} className="flex-1">
                <HeatCell level={level} />
              </div>
            ))}
          </div>
          <span>More</span>
        </div>
      </CardContent>
    </Card>
  )
}

import dayjs from 'dayjs'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'
import { histogramYMax, type HistogramSlot } from './histogram-slots'

const formatDay = (day: string) => dayjs(day).format('MMM D')
const formatFullDay = (day: string) => dayjs(day).format('MMM D, YYYY')

export function slotLabel(slot: HistogramSlot): string {
  return slot.start === slot.end
    ? formatFullDay(slot.start)
    : `${formatFullDay(slot.start)} – ${formatFullDay(slot.end)}`
}

function SlotTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: { payload: HistogramSlot }[]
}) {
  const slot = payload?.[0]?.payload
  if (!active || !slot) return null
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-3 py-2 text-xs shadow-md">
      <div className="font-medium">{slotLabel(slot)}</div>
      <div>
        {slot.count.toLocaleString('en-US')}{' '}
        {slot.count === 1 ? 'conversation' : 'conversations'}
      </div>
    </div>
  )
}

export function ConversationsHistogram({
  slots,
  bucket,
}: {
  slots: HistogramSlot[]
  bucket: 'day' | 'week'
}) {
  const first = slots[0]
  const last = slots[slots.length - 1]
  const subtitle =
    first && last
      ? `Conversations started per ${bucket}, ${formatDay(first.start)} – ${formatDay(last.end)}.`
      : `Conversations started per ${bucket}.`
  const yMax = histogramYMax(slots)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Conversations over time</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className="h-64 w-full"
          role="img"
          aria-label={`Histogram of conversations per ${bucket}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={slots}
              barCategoryGap={0}
              margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="start"
                tickFormatter={formatDay}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
                tick={{ fontSize: 12, fill: 'var(--foreground-subtle)' }}
              />
              <YAxis
                domain={[0, yMax]}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={36}
                tick={{ fontSize: 12, fill: 'var(--foreground-subtle)' }}
              />
              <Tooltip
                content={<SlotTooltip />}
                cursor={{ fill: 'var(--muted)' }}
              />
              <Bar
                dataKey="count"
                fill="var(--chart-1)"
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

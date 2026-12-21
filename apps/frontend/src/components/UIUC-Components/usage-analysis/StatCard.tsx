import { type ReactNode } from 'react'

import { Card, CardContent } from '@/components/shadcn/ui/card'
import { cn } from '@/components/shadcn/lib/utils'
import { type Delta } from './formatDelta'

const TONE_CLASS: Record<Delta['tone'], string> = {
  up: 'text-emerald-600 dark:text-emerald-400',
  down: 'text-red-600 dark:text-red-400',
  same: 'text-(--foreground-subtle)',
}

export function StatCard({
  label,
  value,
  icon,
  delta,
}: {
  label: string
  value: number
  icon: ReactNode
  delta: Delta | null
}) {
  return (
    <Card data-testid={`stat-card-${label.toLowerCase()}`}>
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm leading-5 font-medium">{label}</span>
          <span aria-hidden="true" className="text-(--foreground-subtle)">
            {icon}
          </span>
        </div>
        <div className="text-3xl leading-9 font-semibold">
          {value.toLocaleString('en-US')}
        </div>
        {delta && (
          <p className={cn('text-xs leading-4', TONE_CLASS[delta.tone])}>
            {delta.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

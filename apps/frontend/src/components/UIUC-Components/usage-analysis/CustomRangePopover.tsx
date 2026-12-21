import { useState } from 'react'
import { format } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { type DateRange } from 'react-day-picker'

import { Button } from '@/components/shadcn/ui/button'
import { Calendar } from '@/components/shadcn/ui/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/shadcn/ui/popover'

const DAY_FORMAT = 'yyyy-MM-dd'

function parseDay(day?: string): Date | undefined {
  if (!day) return undefined
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

export function CustomRangePopover({
  open,
  onOpenChange,
  from,
  to,
  onApply,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  from?: string
  to?: string
  onApply: (from: string, to: string) => void
}) {
  const [draft, setDraft] = useState<DateRange | undefined>(() => ({
    from: parseDay(from),
    to: parseDay(to),
  }))

  const label =
    from && to
      ? `${format(parseDay(from)!, 'MMM d, yyyy')} – ${format(parseDay(to)!, 'MMM d, yyyy')}`
      : 'Pick dates'

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft({ from: parseDay(from), to: parseDay(to) })
        onOpenChange(next)
      }}
    >
      <PopoverTrigger
        render={
          <Button variant="outline" aria-label="Custom date range">
            <CalendarIcon aria-hidden="true" />
            {label}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="range"
          numberOfMonths={2}
          selected={draft}
          onSelect={setDraft}
          disabled={{ after: new Date() }}
        />
        <div className="flex justify-end gap-2 border-t p-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={!draft?.from || !draft?.to}
            onClick={() => {
              if (!draft?.from || !draft?.to) return
              onApply(
                format(draft.from, DAY_FORMAT),
                format(draft.to, DAY_FORMAT),
              )
              onOpenChange(false)
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

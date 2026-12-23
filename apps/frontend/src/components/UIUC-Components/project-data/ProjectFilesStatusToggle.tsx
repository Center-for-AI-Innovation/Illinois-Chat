import { cva } from 'class-variance-authority'

import { Badge } from '@/components/shadcn/ui/badge'

const toggleVariants = cva(
  'inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dashboard-button)',
  {
    variants: {
      active: {
        true: 'bg-secondary text-secondary-foreground ring-1 ring-border',
        false: 'text-foreground hover:bg-muted',
      },
    },
  },
)

/** Success / Failed switch for the Project Files table; only Failed shows a count. */
export function ProjectFilesStatusToggle({
  value,
  onChange,
  failedCount = 0,
}: {
  value: string
  onChange: (value: 'success' | 'failed') => void
  failedCount?: number
}) {
  return (
    <div
      role="group"
      aria-label="Project files status"
      className="flex items-center gap-1"
    >
      {(['success', 'failed'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={toggleVariants({ active: value === option })}
        >
          {option === 'success' ? 'Success' : 'Failed'}
          {option === 'failed' && failedCount > 0 && (
            <Badge
              variant="destructive"
              className="h-4 min-w-4 justify-center rounded-full px-1 text-[10px]"
            >
              {failedCount}
            </Badge>
          )}
        </button>
      ))}
    </div>
  )
}

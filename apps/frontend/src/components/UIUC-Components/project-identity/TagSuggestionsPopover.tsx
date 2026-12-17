import { Check, Plus } from 'lucide-react'

import { cn } from '@/components/shadcn/lib/utils'

export interface SuggestionOption {
  value: string
  usageCount?: number
  added: boolean
  /** True for the "Create new tag" row. */
  isNew?: boolean
  /** Typed text differs from this existing tag only by letter case. */
  caseNote?: boolean
}

export function TagSuggestionsPopover({
  heading,
  options,
  onPick,
}: {
  heading: string
  options: SuggestionOption[]
  onPick: (value: string) => void
}) {
  return (
    <div
      role="listbox"
      aria-label="Tag suggestions"
      className="bg-popover text-popover-foreground border-border absolute top-full z-20 mt-1 w-full rounded-md border p-1 shadow-lg"
    >
      <div className="text-muted-foreground px-2 py-1 text-xs">{heading}</div>
      {options.length === 0 && (
        <div className="text-muted-foreground px-2 py-2 text-sm">
          No matching tags
        </div>
      )}
      {options.map((o) => (
        <button
          key={(o.isNew ? 'new:' : 'tag:') + o.value}
          type="button"
          role="option"
          aria-selected={false}
          aria-disabled={o.added}
          disabled={o.added}
          // mousedown so the pick lands before the input loses focus
          onMouseDown={(e) => {
            e.preventDefault()
            if (!o.added) onPick(o.value)
          }}
          className={cn(
            'flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-sm',
            o.added ? 'opacity-60' : 'hover:bg-accent cursor-pointer',
          )}
        >
          <span className="flex items-center gap-2">
            {o.isNew && <Plus className="size-4" aria-hidden="true" />}
            {o.isNew ? `Create new tag “${o.value}”` : o.value}
            {o.caseNote && (
              <span className="text-muted-foreground text-xs">
                matches existing tag
              </span>
            )}
          </span>
          {o.added ? (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <Check className="size-3" aria-hidden="true" /> Added
            </span>
          ) : (
            o.usageCount !== undefined && (
              <span className="text-muted-foreground text-xs">
                {o.usageCount}
              </span>
            )
          )}
        </button>
      ))}
    </div>
  )
}

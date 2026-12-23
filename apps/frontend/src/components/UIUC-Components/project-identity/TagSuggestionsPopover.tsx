import { cva } from 'class-variance-authority'
import { Check, Plus } from 'lucide-react'

export interface SuggestionOption {
  value: string
  usageCount?: number
  added: boolean
  /** True for the "Create new tag" row. */
  isNew?: boolean
  /** Typed text differs from this existing tag only by letter case. */
  caseNote?: boolean
}

export const optionKey = (o: SuggestionOption) =>
  (o.isNew ? 'new:' : 'tag:') + o.value

/**
 * DOM id for an option. Tags may contain spaces, which are not valid in an id
 * (and split aria-activedescendant), so every other character is encoded.
 */
export const optionDomId = (listboxId: string, o: SuggestionOption) =>
  `${listboxId}-${optionKey(o).replace(
    /[^A-Za-z0-9_-]/g,
    (c) => `_${c.charCodeAt(0).toString(16)}_`,
  )}`

const optionVariants = cva(
  'flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-sm',
  {
    variants: {
      state: {
        idle: 'cursor-pointer',
        active: 'bg-accent cursor-pointer',
        added: 'opacity-60',
      },
    },
    defaultVariants: { state: 'idle' },
  },
)

export function TagSuggestionsPopover({
  id,
  heading,
  options,
  activeKey,
  onPick,
  onHover,
}: {
  id: string
  heading: string
  options: SuggestionOption[]
  /** The row Enter will pick. */
  activeKey: string | null
  onPick: (value: string) => void
  onHover: (key: string) => void
}) {
  return (
    <div
      id={id}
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
      {options.map((o) => {
        const key = optionKey(o)
        const isActive = key === activeKey
        return (
          <button
            key={key}
            id={optionDomId(id, o)}
            tabIndex={-1}
            type="button"
            role="option"
            aria-selected={isActive}
            aria-disabled={o.added}
            disabled={o.added}
            // mousedown so the pick lands before the input loses focus
            onMouseDown={(e) => {
              e.preventDefault()
              if (!o.added) onPick(o.value)
            }}
            onMouseEnter={() => !o.added && onHover(key)}
            className={optionVariants({
              state: o.added ? 'added' : isActive ? 'active' : 'idle',
            })}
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
        )
      })}
    </div>
  )
}

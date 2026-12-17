import { cva } from 'class-variance-authority'
import { Lock, X } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/shadcn/ui/badge'
import { useDebounce } from '~/hooks/useDebounce'
import { useSearchTags } from '~/hooks/queries/useSearchTags'
import {
  GENERAL_TAG_VALUE_REGEX,
  MAX_CHATBOT_TAGS,
  MAX_GENERAL_TAG_LENGTH,
} from '~/types/chatbotTags'
import {
  TagSuggestionsPopover,
  type SuggestionOption,
} from './TagSuggestionsPopover'

const fieldVariants = cva(
  'bg-background flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border px-2 py-1.5',
  {
    variants: {
      state: {
        default:
          'border-input focus-within:ring-ring/50 focus-within:ring-[3px]',
        error: 'border-destructive ring-destructive/30 ring-[3px]',
        disabled: 'border-input opacity-60',
      },
    },
    defaultVariants: { state: 'default' },
  },
)

export function validateTagText(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  if (!GENERAL_TAG_VALUE_REGEX.test(trimmed)) {
    return 'Use only letters, numbers, spaces, hyphens and underscores.'
  }
  if (trimmed.length > MAX_GENERAL_TAG_LENGTH) {
    return `Tags can be up to ${MAX_GENERAL_TAG_LENGTH} characters (this one is ${trimmed.length}).`
  }
  return null
}

export function TagInput({
  tags,
  lockedCount,
  onAdd,
  onRemove,
}: {
  tags: string[]
  /** Tags that count toward the limit but are not editable here. */
  lockedCount: number
  onAdd: (value: string) => void
  onRemove: (value: string) => void
}) {
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const total = tags.length + lockedCount
  const limitReached = total >= MAX_CHATBOT_TAGS
  const error = validateTagText(text)
  const trimmed = text.trim()
  const debounced = useDebounce(trimmed, 200)

  const { data: rawSuggestions = [], isPlaceholderData } = useSearchTags(
    debounced,
    {
      enabled: focused && !limitReached && !error,
    },
  )

  // Results lag the typed text (debounce + placeholderData keep the previous
  // list); only trust them once they belong to the current text.
  const fresh = debounced === trimmed && !isPlaceholderData
  const options = useMemo<SuggestionOption[]>(() => {
    // The server searches by prefix, so anything else is leftover.
    const suggestions = fresh
      ? rawSuggestions.filter((s) =>
          s.value.toLowerCase().startsWith(trimmed.toLowerCase()),
        )
      : []
    const has = (v: string) =>
      tags.some((t) => t.toLowerCase() === v.toLowerCase())
    const ranked = [...suggestions]
      .sort((a, b) => b.usage_count - a.usage_count)
      .map<SuggestionOption>((s) => ({
        value: s.value,
        usageCount: s.usage_count,
        added: has(s.value),
        caseNote:
          !!trimmed &&
          s.value.toLowerCase() === trimmed.toLowerCase() &&
          s.value !== trimmed,
      }))
    const exact = suggestions.some(
      (s) => s.value.toLowerCase() === trimmed.toLowerCase(),
    )
    if (trimmed && !exact && !has(trimmed)) {
      ranked.push({ value: trimmed, added: false, isNew: true })
    }
    return ranked
  }, [rawSuggestions, fresh, tags, trimmed])

  const pick = (value: string) => {
    onAdd(value)
    setText('')
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (error || !trimmed) return
      const first = options.find((o) => !o.added)
      if (first) pick(first.value)
    } else if (e.key === 'Backspace' && !text && tags.length) {
      onRemove(tags[tags.length - 1]!)
    }
  }

  const state = error ? 'error' : limitReached ? 'disabled' : 'default'
  const heading = trimmed ? 'Matching tags' : 'Popular tags'

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <div className={fieldVariants({ state })}>
          {tags.map((t) => (
            <Badge key={t} variant="secondary" className="gap-1">
              {t}
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() => onRemove(t)}
                className="cursor-pointer"
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
          <input
            aria-label="Add a tag"
            aria-invalid={!!error}
            className="min-w-24 flex-1 bg-transparent text-sm outline-none"
            value={text}
            disabled={limitReached}
            placeholder={
              limitReached ? 'Tag limit reached' : 'Add a tag and press Enter'
            }
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
          />
          {text && (
            <button
              type="button"
              aria-label="Clear input"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setText('')}
              className="cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
          <span className="text-muted-foreground ml-auto text-xs">
            {total}/{MAX_CHATBOT_TAGS}
          </span>
        </div>
        {focused && !limitReached && !error && (
          <TagSuggestionsPopover
            heading={heading}
            options={options}
            onPick={pick}
          />
        )}
      </div>
      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : (
        <p className="text-muted-foreground text-sm">
          Letters, numbers, spaces, hyphens and underscores · up to{' '}
          {MAX_GENERAL_TAG_LENGTH} characters each
        </p>
      )}
    </div>
  )
}

export function LockedTagChip({ label }: { label: string }) {
  return (
    <Badge variant="outline" className="gap-1">
      <Lock className="size-3" aria-hidden="true" />
      {label}
    </Badge>
  )
}

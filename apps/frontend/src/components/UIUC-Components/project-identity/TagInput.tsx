import { cva } from 'class-variance-authority'
import { Lock, X } from 'lucide-react'
import { useId, useMemo, useState } from 'react'

import { Badge } from '@/components/shadcn/ui/badge'
import { useDebounce } from '~/hooks/useDebounce'
import { useSearchTags } from '~/hooks/queries/useSearchTags'
import {
  GENERAL_TAG_VALUE_REGEX,
  MAX_CHATBOT_TAGS,
  MAX_GENERAL_TAG_LENGTH,
} from '~/types/chatbotTags'
import {
  optionDomId,
  optionKey,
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
  onAdd,
  onRemove,
}: {
  tags: string[]
  onAdd: (value: string) => void
  onRemove: (value: string) => void
}) {
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  // Null means the default: the top selectable row.
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const listboxId = useId()
  const limitReached = tags.length >= MAX_CHATBOT_TAGS
  if (limitReached && focused) setFocused(false)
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
    const isExact = (v: string) => v.toLowerCase() === trimmed.toLowerCase()
    // Exact match first so Enter can't swap "AI" for a more popular "AI Tutor".
    const ranked = [...suggestions]
      .sort(
        (a, b) =>
          Number(isExact(b.value)) - Number(isExact(a.value)) ||
          b.usage_count - a.usage_count,
      )
      .map<SuggestionOption>((s) => ({
        value: s.value,
        usageCount: s.usage_count,
        added: has(s.value),
        caseNote: !!trimmed && isExact(s.value) && s.value !== trimmed,
      }))
    const exact = suggestions.some((s) => isExact(s.value))
    if (trimmed && !exact && !has(trimmed)) {
      ranked.push({ value: trimmed, added: false, isNew: true })
    }
    return ranked
  }, [rawSuggestions, fresh, tags, trimmed])

  const selectable = options.filter((o) => !o.added)
  const active =
    selectable.find((o) => optionKey(o) === activeKey) ?? selectable[0]
  const showPopover = focused && !limitReached && !error

  const changeText = (value: string) => {
    setText(value)
    setActiveKey(null)
  }

  const pick = (value: string) => {
    onAdd(value)
    changeText('')
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!active) return
      const step = e.key === 'ArrowDown' ? 1 : -1
      const i = selectable.indexOf(active)
      const next =
        selectable[(i + step + selectable.length) % selectable.length]!
      setActiveKey(optionKey(next))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      // With an empty input, only a row chosen with the arrow keys is added.
      if (error || (!trimmed && activeKey === null)) return
      if (active) pick(active.value)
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
            <Badge key={t} variant="outline" className="bg-background gap-1">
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
            role="combobox"
            aria-label="Add a tag"
            aria-invalid={!!error}
            aria-expanded={showPopover}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              showPopover && active ? optionDomId(listboxId, active) : undefined
            }
            className="min-w-24 flex-1 border-0 bg-transparent text-sm shadow-none ring-0! outline-none! focus:ring-0! focus-visible:ring-0! focus-visible:outline-none!"
            value={text}
            disabled={limitReached}
            placeholder={
              limitReached ? 'Tag limit reached' : 'Add a tag and press Enter'
            }
            onChange={(e) => changeText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false)
              setActiveKey(null)
            }}
            onKeyDown={onKeyDown}
          />
          {text && (
            <button
              type="button"
              aria-label="Clear input"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => changeText('')}
              className="cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        {showPopover && (
          <TagSuggestionsPopover
            id={listboxId}
            heading={heading}
            options={options}
            activeKey={active ? optionKey(active) : null}
            onPick={pick}
            onHover={setActiveKey}
          />
        )}
      </div>
      <div className="flex items-start justify-between gap-4 text-xs">
        {error ? (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        ) : (
          <p className="text-muted-foreground">
            Letters, numbers, spaces, hyphens and underscores · up to{' '}
            {MAX_GENERAL_TAG_LENGTH} characters each
          </p>
        )}
        <span className="text-muted-foreground shrink-0">
          {tags.length}/{MAX_CHATBOT_TAGS}
        </span>
      </div>
    </div>
  )
}

export function LockedTagChip({ label }: { label: string }) {
  return (
    <Badge variant="outline" className="bg-background gap-1">
      <Lock className="size-3" aria-hidden="true" />
      {label}
    </Badge>
  )
}

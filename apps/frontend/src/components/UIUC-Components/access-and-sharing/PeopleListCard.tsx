import { useEffect, useRef, useState } from 'react'
import { AtSign, Undo2, X } from 'lucide-react'

import { cn } from '@/components/shadcn/lib/utils'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/shadcn/ui/alert'
import { Avatar, AvatarFallback } from '@/components/shadcn/ui/avatar'
import { Badge } from '@/components/shadcn/ui/badge'
import { Button } from '@/components/shadcn/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'
import { Input } from '@/components/shadcn/ui/input'
import {
  type AddFailure,
  type AddResult,
  type ListKind,
  type PersonRow,
} from './access-and-sharing.types'

function initials(name: string) {
  const parts = name.split(/[\s@.]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase()
}

export function failureMessage(f: AddFailure) {
  switch (f.reason) {
    case 'invalid':
      return `“${f.input}” isn’t a valid email address.`
    case 'already-member':
      return `${f.email} is already a member.`
    case 'already-admin':
      return `${f.email} is already an admin.`
  }
}

interface Props {
  kind: ListKind
  title: string
  description: string
  rows: PersonRow[]
  /** email → Keycloak display name, when known. */
  names: ReadonlyMap<string, string>
  changeCount: number
  /** This list is being saved. */
  saving: boolean
  /** Update must wait: this list is saving, or a save would clash. */
  busy: boolean
  saveFailed: boolean
  /** Row to flash because the person was typed again. */
  highlight?: string
  onAdd: (text: string) => AddResult
  onRemove: (email: string) => void
  onUndo: (email: string) => void
  onUpdate: () => void
  /** Admins only: confirms "Make admin" for a member. */
  onPromote?: (email: string) => void
  /** The people lists are not loaded (page load failed). */
  unavailable?: boolean
}

export function PeopleListCard({
  kind,
  title,
  description,
  rows,
  names,
  changeCount,
  saving,
  busy,
  saveFailed,
  highlight,
  onAdd,
  onRemove,
  onUndo,
  onUpdate,
  onPromote,
  unavailable,
}: Props) {
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [promptFor, setPromptFor] = useState<string[]>([])
  const rowRefs = useRef(new Map<string, HTMLLIElement>())

  useEffect(() => {
    if (highlight)
      rowRefs.current.get(highlight)?.scrollIntoView?.({
        block: 'nearest',
      })
  }, [highlight])

  const submit = () => {
    if (!text.trim()) return
    const result = onAdd(text)
    // Whatever was not added stays in the input, with the reason below it.
    setText(result.rejected.map((f) => f.input).join(' '))
    setErrors(result.rejected.map((f) => failureMessage(f)))
    setPromptFor(result.promotable)
  }

  const label = kind === 'admins' ? 'admin' : 'member'
  // Edits during a save would be wiped by the reset that follows it.
  const locked = unavailable || saving

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <AtSign
              className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4"
              aria-hidden
            />
            <Input
              value={text}
              className="pl-9"
              placeholder="Add people by email"
              aria-label={`Add ${label}s by email`}
              aria-invalid={errors.length > 0 || undefined}
              disabled={locked}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  submit()
                }
              }}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={locked || !text.trim()}
            onClick={submit}
          >
            Add
          </Button>
        </div>
        {errors.length > 0 && (
          <ul className="text-destructive text-sm" role="alert">
            {errors.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
        {onPromote &&
          promptFor.map((email) => (
            <Alert key={email}>
              <AlertTitle>{email} is already a member</AlertTitle>
              <AlertDescription>
                Make them an admin? They will move from Members to Admins when
                you update.
                <span className="mt-2 flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={locked}
                    onClick={() => {
                      onPromote(email)
                      setPromptFor((p) => p.filter((e) => e !== email))
                      setText('')
                    }}
                  >
                    Make admin
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setPromptFor((p) => p.filter((e) => e !== email))
                    }
                  >
                    Cancel
                  </Button>
                </span>
              </AlertDescription>
            </Alert>
          ))}
        {unavailable ? (
          <p className="text-muted-foreground text-sm">
            The list can’t be shown until the page loads.
          </p>
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">No {label}s yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((r) => {
              const name = names.get(r.email)
              return (
                <li
                  key={r.email}
                  ref={(el) => {
                    if (el) rowRefs.current.set(r.email, el)
                    else rowRefs.current.delete(r.email)
                  }}
                  data-highlighted={highlight === r.email || undefined}
                  className={cn(
                    'border-border flex items-center justify-between gap-3 rounded-lg border p-3',
                    highlight === r.email && 'ring-ring ring-2',
                    r.isRemoved && 'opacity-60',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar>
                      <AvatarFallback>
                        {initials(name || r.email)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-col">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            'truncate text-sm font-medium',
                            r.isRemoved && 'line-through',
                          )}
                        >
                          {name || r.email}
                        </span>
                        {r.isOwner && <Badge>Owner</Badge>}
                        {r.isNew && <Badge variant="secondary">New</Badge>}
                      </span>
                      {name && (
                        <span className="text-muted-foreground truncate text-xs">
                          {r.email}
                        </span>
                      )}
                    </div>
                  </div>
                  {r.isOwner ? null : r.isRemoved ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Undo remove ${r.email}`}
                      disabled={locked}
                      onClick={() => onUndo(r.email)}
                    >
                      <Undo2 /> Undo
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${r.email}`}
                      disabled={locked}
                      onClick={() => onRemove(r.email)}
                    >
                      <X />
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {saveFailed && (
          <Alert variant="destructive">
            <AlertTitle>Update failed</AlertTitle>
            <AlertDescription>
              Your changes are still here and nothing was saved.
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={busy}
                onClick={onUpdate}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
      <CardFooter className="justify-between gap-2">
        <span className="text-muted-foreground text-sm" aria-live="polite">
          {changeCount > 0
            ? `${changeCount} unsaved ${changeCount === 1 ? 'change' : 'changes'}`
            : ''}
        </span>
        <Button
          type="button"
          disabled={changeCount === 0 || busy}
          onClick={onUpdate}
        >
          {saving ? 'Updating…' : 'Update'}
        </Button>
      </CardFooter>
    </Card>
  )
}

import { useId, useRef, useState } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/shadcn/ui/alert-dialog'
import { Button } from '@/components/shadcn/ui/button'
import { Input } from '@/components/shadcn/ui/input'
import { Label } from '@/components/shadcn/ui/label'

// Shown as dots in place of a saved secret the server never sends us.
const SAVED_MASK = '••••••••••••'

interface ProviderFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  /** Deletes the saved value; offered only while `saved`. */
  onRemove: () => void
  placeholder?: string
  secret?: boolean
  /** A value is saved on the server; show it masked and clear it on focus. */
  saved?: boolean
  error?: string
  disabled?: boolean
}

export function ProviderField({
  label,
  value,
  onChange,
  onRemove,
  placeholder,
  secret,
  saved,
  error,
  disabled,
}: ProviderFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const savedId = `${id}-saved`
  const [focused, setFocused] = useState(false)
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const removeRef = useRef<HTMLButtonElement>(null)

  const showMask = saved && !focused && value === ''
  const describedBy =
    [saved ? savedId : null, error ? errorId : null]
      .filter(Boolean)
      .join(' ') || undefined

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="leading-5">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          ref={inputRef}
          id={id}
          type={secret ? 'password' : 'text'}
          autoComplete={secret ? 'off' : undefined}
          placeholder={
            saved ? 'Enter a new key to replace the saved one' : placeholder
          }
          value={showMask ? SAVED_MASK : value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onChange(e.target.value)}
        />
        {saved && (
          <Button
            ref={removeRef}
            type="button"
            variant="outline"
            aria-label={`Remove saved ${label}`}
            disabled={disabled}
            onClick={() => setConfirmingRemove(true)}
          >
            Remove
          </Button>
        )}
      </div>
      {saved && (
        <p id={savedId} className="sr-only">
          A key is saved. Type a new one to replace it.
        </p>
      )}
      {error && (
        <p id={errorId} className="text-destructive text-sm">
          {error}
        </p>
      )}
      <AlertDialog open={confirmingRemove} onOpenChange={setConfirmingRemove}>
        {/* Remove disappears once the value is gone, so focus the input. */}
        <AlertDialogContent
          finalFocus={() => removeRef.current ?? inputRef.current}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Remove saved {label}?</AlertDialogTitle>
            <AlertDialogDescription>
              This can’t be undone. This provider’s models will be unavailable
              until you save a new one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmingRemove(false)
                onRemove()
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

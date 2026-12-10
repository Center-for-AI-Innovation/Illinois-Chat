import { useId, useState } from 'react'

import { Input } from '@/components/shadcn/ui/input'
import { Label } from '@/components/shadcn/ui/label'

// Shown as dots in place of a saved secret the server never sends us.
const SAVED_MASK = '••••••••••••'

interface ProviderFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  secret?: boolean
  /** A value is saved on the server; show it masked and clear it on focus. */
  saved?: boolean
  error?: string
  disabled?: boolean
}

// Figma "Provider Card / Field": label above input, 6px apart.
export function ProviderField({
  label,
  value,
  onChange,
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
      <Input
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
        <p id={savedId} className="sr-only">
          A key is saved. Type a new one to replace it.
        </p>
      )}
      {error && (
        <p id={errorId} className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  )
}

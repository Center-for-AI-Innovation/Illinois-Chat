import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

import { Button } from '@/components/shadcn/ui/button'
import { showErrorToast } from '~/utils/toastUtils'

export function CopyButton({
  text,
  label = 'Copy',
  ariaLabel,
  disabled,
  variant = 'outline',
  size = 'default',
}: {
  text: string
  label?: string
  ariaLabel?: string
  disabled?: boolean
  variant?: 'outline' | 'ghost' | 'secondary'
  size?: 'default' | 'sm' | 'icon-sm'
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      showErrorToast('Could not copy to the clipboard.', 'Error')
    }
  }

  const Icon = copied ? Check : Copy
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        onClick={handleCopy}
        className="bg-background"
      >
        <Icon aria-hidden="true" />
        {size !== 'icon-sm' && (copied ? 'Copied' : label)}
      </Button>
      {/* The button's aria-label hides its visible text, so announce here. */}
      <span role="status" className="sr-only">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </>
  )
}

import { CopyButton } from './CopyButton'

// A read-only code area. Its only action is Copy to clipboard.
export function CodeBlock({
  code,
  disabled,
  label = 'Code snippet',
}: {
  code: string
  disabled?: boolean
  label?: string
}) {
  return (
    <div className="bg-muted/50 relative rounded-lg border">
      <div className="absolute top-2 right-2">
        <CopyButton
          text={code}
          label="Copy to clipboard"
          ariaLabel="Copy to clipboard"
          variant="outline"
          size="sm"
          disabled={disabled}
        />
      </div>
      <pre
        aria-label={label}
        tabIndex={0}
        className="overflow-x-auto p-4 pt-12 font-mono text-sm leading-6"
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}

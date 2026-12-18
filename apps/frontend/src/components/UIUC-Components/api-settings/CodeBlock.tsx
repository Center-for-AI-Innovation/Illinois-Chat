import { CopyButton } from './CopyButton'

// A read-only code area with a header bar. Its only action is Copy to clipboard.
export function CodeBlock({
  code,
  language,
  disabled,
}: {
  code: string
  language: string
  disabled?: boolean
}) {
  return (
    <div className="bg-muted/50 overflow-hidden rounded-[14px] border">
      <div className="bg-muted flex items-center justify-between border-b px-3 py-1.5">
        <span className="text-muted-foreground text-xs font-medium">
          {language}
        </span>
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
        role="region"
        aria-label="Code snippet"
        tabIndex={0}
        className="overflow-x-auto p-4 font-mono text-xs leading-4"
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}

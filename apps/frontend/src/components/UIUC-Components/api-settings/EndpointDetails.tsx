import { CopyButton } from './CopyButton'

export const CHAT_API_PATH = '/api/chat-api/chat'

function DetailRow({
  label,
  value,
  display = value,
  copyLabel,
}: {
  label: string
  value: string
  /** What is shown, when it differs from what is copied. */
  display?: string
  copyLabel: string
}) {
  return (
    <div className="flex items-center gap-4">
      <span className="w-48 shrink-0 text-sm leading-5 font-semibold">
        {label}
      </span>
      <code className="text-muted-foreground min-w-0 flex-1 text-sm break-all">
        {display}
      </code>
      <CopyButton text={value} ariaLabel={copyLabel} size="sm" />
    </div>
  )
}

// This chatbot's endpoint and ID; requests name the chatbot via `course_name`.
export function EndpointDetails({
  courseName,
  baseUrl,
}: {
  courseName: string
  baseUrl: string
}) {
  return (
    <div className="flex flex-col gap-3">
      <DetailRow
        label="Endpoint"
        value={`${baseUrl}${CHAT_API_PATH}`}
        display={`POST ${baseUrl}${CHAT_API_PATH}`}
        copyLabel="Copy endpoint"
      />
      <DetailRow
        label="Chatbot ID (course_name)"
        value={courseName}
        copyLabel="Copy chatbot ID"
      />
    </div>
  )
}

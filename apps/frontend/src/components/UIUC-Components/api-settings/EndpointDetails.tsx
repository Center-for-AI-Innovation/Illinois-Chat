import { Input } from '@/components/shadcn/ui/input'
import { Label } from '@/components/shadcn/ui/label'
import { CopyButton } from './CopyButton'

export const CHAT_API_PATH = '/api/chat-api/chat'

function DetailRow({
  id,
  label,
  value,
  copyLabel,
}: {
  id: string
  label: string
  value: string
  copyLabel: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input id={id} readOnly value={value} className="font-mono" />
        <CopyButton text={value} ariaLabel={copyLabel} />
      </div>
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
    <div className="grid gap-4 md:grid-cols-2">
      <DetailRow
        id="api-endpoint"
        label="Endpoint"
        value={`${baseUrl}${CHAT_API_PATH}`}
        copyLabel="Copy endpoint"
      />
      <DetailRow
        id="api-chatbot-id"
        label="Chatbot ID"
        value={courseName}
        copyLabel="Copy chatbot ID"
      />
    </div>
  )
}

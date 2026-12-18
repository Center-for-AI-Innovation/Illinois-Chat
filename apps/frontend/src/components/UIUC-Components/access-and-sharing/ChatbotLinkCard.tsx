import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

import { Button } from '@/components/shadcn/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'
import { Input } from '@/components/shadcn/ui/input'

export function ChatbotLinkCard({ courseName }: { courseName: string }) {
  const [origin, setOrigin] = useState('')
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // window is not there on the server render.
  useEffect(() => {
    setOrigin(window.location.origin)
    return () => clearTimeout(timer.current)
  }, [])

  const url = `${origin}/${courseName}`

  const copy = async () => {
    await navigator.clipboard.writeText(url)
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chatbot Link</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center gap-2">
        <Input readOnly value={url} aria-label="Chatbot link" />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={copied ? 'Link copied' : 'Copy link'}
          onClick={() => void copy()}
        >
          {copied ? <Check /> : <Copy />}
        </Button>
      </CardContent>
    </Card>
  )
}

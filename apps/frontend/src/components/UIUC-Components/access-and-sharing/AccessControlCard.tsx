import { useState } from 'react'
import { Lock, LockOpen, Users } from 'lucide-react'

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/shadcn/ui/alert'
import { Button } from '@/components/shadcn/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/shadcn/ui/select'

export type AccessLevel = 'private' | 'logged_in' | 'public'

export const ACCESS_OPTIONS: {
  level: AccessLevel
  label: string
  description: string
  icon: typeof Lock
  /** The two metadata fields this level stands for. */
  fields: { is_private: boolean; allow_logged_in_users: boolean }
}[] = [
  {
    level: 'private',
    label: 'Private (only invited members)',
    description: 'Only explicitly invited collaborators can access',
    icon: Lock,
    fields: { is_private: true, allow_logged_in_users: false },
  },
  {
    level: 'logged_in',
    label: 'All logged-in users',
    description: 'Any authenticated user can access',
    icon: Users,
    fields: { is_private: true, allow_logged_in_users: true },
  },
  {
    level: 'public',
    label: 'Public (anyone with the link)',
    description: 'No login required to access',
    icon: LockOpen,
    fields: { is_private: false, allow_logged_in_users: false },
  },
]

export function accessLevelOf(m: {
  is_private?: boolean
  allow_logged_in_users?: boolean
}): AccessLevel {
  if (!m.is_private) return 'public'
  return m.allow_logged_in_users ? 'logged_in' : 'private'
}

/**
 * Shows the saved level; a change saves at once. The select is controlled by
 * the saved value, so when the save fails the old level simply stays.
 */
export function AccessControlCard({
  level,
  onChange,
  busy = false,
}: {
  level: AccessLevel
  /** A save is running on the page. */
  busy?: boolean
  /** Resolves false when the save failed. */
  onChange: (level: AccessLevel) => Promise<boolean>
}) {
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState<AccessLevel | null>(null)
  const current = ACCESS_OPTIONS.find((o) => o.level === level)!
  const Icon = current.icon

  const change = async (next: AccessLevel) => {
    if (next === level && failed === null) return
    setSaving(true)
    setFailed(null)
    const ok = await onChange(next)
    setSaving(false)
    if (!ok) setFailed(next)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Access Control</CardTitle>
        <CardDescription>
          Choose who can find and open this chatbot.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="border-border flex items-center justify-between gap-4 rounded-lg border p-4">
          <div className="flex items-center gap-4">
            <div className="bg-muted rounded-md p-2.5">
              <Icon className="size-4" aria-hidden />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{current.label}</span>
              <span className="text-muted-foreground text-xs">
                {current.description}
              </span>
            </div>
          </div>
          <Select
            value={level}
            onValueChange={(v) => void change(v as AccessLevel)}
            disabled={saving || busy}
          >
            <SelectTrigger aria-label="Change access" className="w-[160px]">
              <SelectValue>Change access</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {ACCESS_OPTIONS.map((o) => (
                <SelectItem key={o.level} value={o.level}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {failed && (
          <Alert variant="destructive">
            <AlertTitle>Access change failed</AlertTitle>
            <AlertDescription>
              The access level is still “{current.label}”.
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={saving || busy}
                onClick={() => void change(failed)}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}

import { type ReactNode } from 'react'

import { Button } from '@/components/shadcn/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'

export function IdentitySettingCard({
  title,
  label = title,
  description,
  children,
  isDirty,
  isSaving,
  onUpdate,
  hideUpdate = false,
  className,
}: {
  title: string
  /** Short name for the Update button's accessible name. */
  label?: string
  description: string
  children: ReactNode
  isDirty?: boolean
  isSaving?: boolean
  onUpdate?: () => void
  hideUpdate?: boolean
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
      {!hideUpdate && (
        <CardFooter className="justify-end">
          <Button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={onUpdate}
            aria-label={`Update ${label}`}
          >
            {isSaving ? 'Saving…' : 'Update'}
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}

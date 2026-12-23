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
import { FieldSet } from '@/components/shadcn/ui/field'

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
      <CardContent>
        {/* Undoing an edit mid-save would be lost when the save lands. */}
        <FieldSet disabled={isSaving} className="min-w-0 gap-3">
          {children}
        </FieldSet>
      </CardContent>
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

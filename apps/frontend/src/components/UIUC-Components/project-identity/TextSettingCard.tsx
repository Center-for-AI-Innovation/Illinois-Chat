import { useState } from 'react'

import { Textarea } from '@/components/shadcn/ui/textarea'
import { type CourseMetadata } from '~/types/courseMetadata'
import { IdentitySettingCard } from './IdentitySettingCard'
import { type ReportDraft } from './project-identity.types'
import { useCardSave } from './useCardSave'

type TextField = 'project_description' | 'course_intro_message'

// A textarea card that saves one string field on Update. Backs both the
// project description and the greeting.
export function TextSettingCard({
  courseName,
  courseMetadata,
  field,
  title,
  label,
  description,
  placeholder,
  onDraftChange,
}: {
  courseName: string
  courseMetadata: CourseMetadata
  field: TextField
  title: string
  /** Short name used in toasts and the leave dialog. */
  label: string
  description: string
  placeholder: string
  onDraftChange: ReportDraft
}) {
  const saved = courseMetadata[field] ?? ''
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? saved
  const isDirty = value !== saved
  const { save, isSaving } = useCardSave({
    courseName,
    title: label,
    isDirty,
    changeCount: isDirty ? 1 : 0,
    onDraftChange,
  })

  const onUpdate = async () => {
    // Keep anything typed while the save was running.
    if (await save({ [field]: value }))
      setDraft((d) => (d === value ? null : d))
  }

  return (
    <IdentitySettingCard
      title={title}
      label={label}
      description={description}
      isDirty={isDirty}
      isSaving={isSaving}
      onUpdate={() => void onUpdate()}
    >
      <Textarea
        aria-label={title}
        value={value}
        placeholder={placeholder}
        onChange={(e) =>
          setDraft(e.target.value === saved ? null : e.target.value)
        }
        className="min-h-24"
      />
    </IdentitySettingCard>
  )
}

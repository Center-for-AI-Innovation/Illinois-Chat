import { useState } from 'react'

import { sanitizeChatbotTags, type ChatbotTag } from '~/types/chatbotTags'
import { type CourseMetadata } from '~/types/courseMetadata'
import { IdentitySettingCard } from './IdentitySettingCard'
import { type ReportDraft } from './project-identity.types'
import { LockedTagChip, TagInput } from './TagInput'
import { useCardSave } from './useCardSave'

const TITLE = 'Tags'

const LOCKED_LABEL: Partial<Record<ChatbotTag['category'], string>> = {
  projectType: 'Project type: ',
  organization: 'Organization: ',
}

export function TagsCard({
  courseName,
  courseMetadata,
  onDraftChange,
}: {
  courseName: string
  courseMetadata: CourseMetadata
  onDraftChange: ReportDraft
}) {
  const savedTags: ChatbotTag[] = sanitizeChatbotTags(courseMetadata.tags)
  const locked = savedTags.filter((t) => t.category !== 'general')
  const savedGeneral = savedTags
    .filter((t) => t.category === 'general')
    .map((t) => t.value)
  const [draft, setDraft] = useState<string[] | null>(null)
  const tags = draft ?? savedGeneral

  const added = tags.filter((t) => !savedGeneral.includes(t)).length
  const removed = savedGeneral.filter((t) => !tags.includes(t)).length
  const changeCount = added + removed
  const isDirty = changeCount > 0
  const { save, isSaving } = useCardSave({
    courseName,
    title: TITLE,
    isDirty,
    changeCount,
    onDraftChange,
  })

  const edit = (change: (tags: string[]) => string[]) =>
    setDraft((d) => {
      const next = change(d ?? savedGeneral)
      const unchanged =
        next.length === savedGeneral.length &&
        next.every((t) => savedGeneral.includes(t))
      return unchanged ? null : next
    })

  const onUpdate = async () => {
    const ok = await save({
      tags: [
        ...locked,
        ...tags.map<ChatbotTag>((value) => ({ category: 'general', value })),
      ],
    })
    if (ok) setDraft((d) => (d === draft ? null : d))
  }

  return (
    <IdentitySettingCard
      title={TITLE}
      className="overflow-visible"
      description="Help people discover your chatbot in the Chatbot Hub. Add up to 5 tags."
      isDirty={isDirty}
      isSaving={isSaving}
      onUpdate={() => void onUpdate()}
    >
      {locked.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-foreground text-sm font-semibold">
            Set when the chatbot was created
          </span>
          <div className="flex flex-wrap gap-2">
            {locked.map((t) => (
              <LockedTagChip
                key={`${t.category}:${t.value}`}
                label={`${LOCKED_LABEL[t.category] ?? ''}${t.value}`}
              />
            ))}
          </div>
        </div>
      )}
      <span className="text-foreground text-sm font-semibold">Your tags</span>
      <TagInput
        tags={tags}
        onAdd={(v) =>
          edit((d) =>
            d.some((x) => x.toLowerCase() === v.toLowerCase()) ? d : [...d, v],
          )
        }
        onRemove={(v) => edit((d) => d.filter((x) => x !== v))}
      />
    </IdentitySettingCard>
  )
}

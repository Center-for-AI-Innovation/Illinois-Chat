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
  const [draft, setDraft] = useState<string[]>(savedGeneral)

  const added = draft.filter((t) => !savedGeneral.includes(t)).length
  const removed = savedGeneral.filter((t) => !draft.includes(t)).length
  const changeCount = added + removed
  const isDirty = changeCount > 0
  const { save, isSaving } = useCardSave({
    courseName,
    title: TITLE,
    isDirty,
    changeCount,
    onDraftChange,
  })

  const onUpdate = () =>
    void save({
      tags: [
        ...locked,
        ...draft.map<ChatbotTag>((value) => ({ category: 'general', value })),
      ],
    })

  return (
    <IdentitySettingCard
      title={TITLE}
      // Card clips overflow by default, which would crop the suggestions list.
      className="overflow-visible"
      description="Help people discover your chatbot in the Chatbot Hub. Add up to 5 tags."
      isDirty={isDirty}
      isSaving={isSaving}
      onUpdate={onUpdate}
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
        tags={draft}
        onAdd={(v) =>
          setDraft((d) =>
            d.some((x) => x.toLowerCase() === v.toLowerCase()) ? d : [...d, v],
          )
        }
        onRemove={(v) => setDraft((d) => d.filter((x) => x !== v))}
      />
    </IdentitySettingCard>
  )
}

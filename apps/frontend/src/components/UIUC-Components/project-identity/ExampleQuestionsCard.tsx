import { Plus, X } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/shadcn/ui/button'
import { Input } from '@/components/shadcn/ui/input'
import { type CourseMetadata } from '~/types/courseMetadata'
import { IdentitySettingCard } from './IdentitySettingCard'
import { type ReportDraft } from './project-identity.types'
import { useCardSave } from './useCardSave'

const TITLE = 'Example Questions'

const clean = (rows: string[]) => rows.map((q) => q.trim()).filter(Boolean)

export function ExampleQuestionsCard({
  courseName,
  courseMetadata,
  onDraftChange,
}: {
  courseName: string
  courseMetadata: CourseMetadata
  onDraftChange: ReportDraft
}) {
  const saved = courseMetadata.example_questions ?? []
  const [rows, setRows] = useState<string[]>(saved)
  const savedClean = clean(saved)
  const draftClean = clean(rows)
  const isDirty =
    draftClean.length !== savedClean.length ||
    draftClean.some((q, i) => q !== savedClean[i])
  const { save, isSaving } = useCardSave({
    courseName,
    title: TITLE,
    isDirty,
    changeCount: isDirty ? 1 : 0,
    onDraftChange,
  })

  return (
    <IdentitySettingCard
      title={TITLE}
      description="Suggested prompts shown to people on the chat page."
      isDirty={isDirty}
      isSaving={isSaving}
      onUpdate={() => void save({ example_questions: draftClean })}
    >
      {rows.map((q, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            aria-label={`Example question ${i + 1}`}
            value={q}
            onChange={(e) =>
              setRows(rows.map((r, j) => (j === i ? e.target.value : r)))
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove question ${i + 1}`}
            onClick={() => setRows(rows.filter((_, j) => j !== i))}
          >
            <X />
          </Button>
        </div>
      ))}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows([...rows, ''])}
        >
          <Plus /> Add question
        </Button>
      </div>
    </IdentitySettingCard>
  )
}

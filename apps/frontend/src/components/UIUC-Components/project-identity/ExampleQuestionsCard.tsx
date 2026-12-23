import { Plus, X } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/shadcn/ui/button'
import { Input } from '@/components/shadcn/ui/input'
import { type CourseMetadata } from '~/types/courseMetadata'
import { IdentitySettingCard } from './IdentitySettingCard'
import { type ReportDraft } from './project-identity.types'
import { useCardSave } from './useCardSave'

const LABEL = 'Example Questions'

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
  // `base` is what the saved list was when the draft started. A draft with
  // only blank rows added (no real edit) is dropped once the saved list moves
  // on, so the card follows newer saves again.
  const [draft, setDraft] = useState<{ rows: string[]; base: string[] } | null>(
    null,
  )
  const savedClean = clean(saved)
  const sameList = (a: string[], b: string[]) =>
    a.length === b.length && a.every((q, i) => q === b[i])
  const hasEdits = !!draft && !sameList(clean(draft.rows), draft.base)
  const activeDraft =
    draft && (hasEdits || sameList(draft.base, savedClean)) ? draft : null
  const rows = activeDraft?.rows ?? (saved.length ? saved : [''])
  const draftClean = clean(rows)
  const isDirty =
    draftClean.length !== savedClean.length ||
    draftClean.some((q, i) => q !== savedClean[i])
  const { save, isSaving } = useCardSave({
    courseName,
    title: LABEL,
    isDirty,
    changeCount: isDirty ? 1 : 0,
    onDraftChange,
  })

  const setRows = (next: string[]) => {
    const unchanged = sameList(next, saved)
    setDraft(
      unchanged ? null : { rows: next, base: activeDraft?.base ?? savedClean },
    )
  }

  const onUpdate = async () => {
    // Keep anything typed while the save was running.
    if (await save({ example_questions: draftClean }))
      setDraft((d) => (d === activeDraft ? null : d))
  }

  return (
    <IdentitySettingCard
      title="Set example questions"
      label={LABEL}
      description="Users will likely try these first to get a feel for your bot."
      isDirty={isDirty}
      isSaving={isSaving}
      onUpdate={() => void onUpdate()}
    >
      {rows.map((q, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            aria-label={`Example question ${i + 1}`}
            value={q}
            placeholder="Add a sample query to illustrate usage of your AI."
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

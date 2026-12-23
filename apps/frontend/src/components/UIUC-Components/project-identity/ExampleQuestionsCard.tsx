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
  const [draft, setDraft] = useState<string[] | null>(null)
  const rows = draft ?? (saved.length ? saved : [''])
  const savedClean = clean(saved)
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
    const unchanged =
      next.length === saved.length && next.every((q, i) => q === saved[i])
    setDraft(unchanged ? null : next)
  }

  const onUpdate = async () => {
    // Keep anything typed while the save was running.
    if (await save({ example_questions: draftClean }))
      setDraft((d) => (d === draft ? null : d))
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

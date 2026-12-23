import { useEffect } from 'react'

import { useUpdateCourseMetadataFields } from '~/hooks/queries/useUpdateCourseMetadataFields'
import { showErrorToast, showSuccessToast } from '~/utils/toastUtils'
import { type ReportDraft } from './project-identity.types'

/** Shared save + dirty reporting for the cards that save on Update. */
export function useCardSave({
  courseName,
  title,
  isDirty,
  changeCount,
  onDraftChange,
}: {
  courseName: string
  title: string
  isDirty: boolean
  changeCount: number
  onDraftChange: ReportDraft
}) {
  const mutation = useUpdateCourseMetadataFields(courseName)

  useEffect(() => {
    onDraftChange(title, { isDirty, changeCount })
  }, [title, isDirty, changeCount, onDraftChange])
  // Clear on unmount so a removed card can't keep the page dirty.
  useEffect(
    () => () => onDraftChange(title, { isDirty: false, changeCount: 0 }),
    [title, onDraftChange],
  )

  const save = async (changes: Parameters<typeof mutation.mutateAsync>[0]) => {
    try {
      await mutation.mutateAsync(changes)
      showSuccessToast(`${title} updated`)
      return true
    } catch {
      showErrorToast(`Could not update ${title.toLowerCase()}`)
      return false
    }
  }
  return { save, isSaving: mutation.isPending, mutation }
}

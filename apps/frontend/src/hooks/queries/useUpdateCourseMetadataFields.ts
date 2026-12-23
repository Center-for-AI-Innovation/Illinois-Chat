import { useMutation, useQueryClient } from '@tanstack/react-query'
import { sanitizeChatbotTags } from '~/types/chatbotTags'
import { type CourseMetadata } from '~/types/courseMetadata'
import { callSetCourseMetadata } from '~/utils/apiUtils'

export type CourseMetadataChanges = Partial<CourseMetadata>

interface CachedCourseMetadata {
  courseMetadata: CourseMetadata
  lastAccessedAt: string | null
}

/**
 * Saves only the changed fields (the server merges them over the stored
 * metadata). Throws when the save is rejected.
 */
export async function updateCourseMetadataFields(
  courseName: string,
  changes: CourseMetadataChanges,
): Promise<void> {
  const ok = await callSetCourseMetadata(courseName, changes)
  if (!ok) throw new Error('Failed to save changes.')
}

export function useUpdateCourseMetadataFields(courseName: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (changes: CourseMetadataChanges) =>
      updateCourseMetadataFields(courseName, changes),
    onSuccess: (_data, rawChanges) => {
      // The server sanitizes tags on write; mirror it so the cache matches.
      const changes = rawChanges.tags
        ? { ...rawChanges, tags: sanitizeChatbotTags(rawChanges.tags) }
        : rawChanges
      // Same key useFetchCourseMetadata reads, so AdminLayout sees the save.
      queryClient.setQueryData<CachedCourseMetadata>(
        ['courseMetadataWithAccess', courseName],
        (old) =>
          old
            ? { ...old, courseMetadata: { ...old.courseMetadata, ...changes } }
            : old,
      )
      // Hub cards cache their own copy of these fields.
      void queryClient.invalidateQueries({ queryKey: ['pagedChatbots'] })
      void queryClient.invalidateQueries({ queryKey: ['featuredChatbots'] })
      void queryClient.invalidateQueries({ queryKey: ['allCourseMetadata'] })
    },
  })
}

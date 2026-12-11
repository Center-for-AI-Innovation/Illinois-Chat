import { type QueryClient } from '@tanstack/react-query'

import { callSetCourseMetadata } from '~/utils/apiUtils'
import { type CourseMetadataOptionalForUpsert } from '~/types/courseMetadata'

type Fields = Partial<
  Pick<
    CourseMetadataOptionalForUpsert,
    | 'approved_emails_list'
    | 'course_admins'
    | 'is_private'
    | 'allow_logged_in_users'
  >
>

/**
 * Saves only the given fields (the API merges them into the stored metadata),
 * then refreshes the page and the lists that show this chatbot. The page is
 * refreshed with the metadata hook's own `refetch`, not a hard-coded query key.
 * Returns false when the save failed.
 */
export async function saveCourseFields({
  courseName,
  fields,
  refetch,
  queryClient,
}: {
  courseName: string
  fields: Fields
  refetch: () => Promise<unknown>
  queryClient: QueryClient
}): Promise<boolean> {
  if (Object.keys(fields).length === 0) return true
  const ok = await callSetCourseMetadata(
    courseName,
    fields as CourseMetadataOptionalForUpsert,
  )
  if (!ok) return false
  await Promise.all([
    refetch(),
    queryClient.invalidateQueries({ queryKey: ['allCourseMetadata'] }),
    queryClient.invalidateQueries({ queryKey: ['pagedChatbots'] }),
    queryClient.invalidateQueries({
      queryKey: ['maintainerProfiles', courseName],
    }),
    queryClient.invalidateQueries({ queryKey: ['memberProfiles', courseName] }),
  ])
  return true
}

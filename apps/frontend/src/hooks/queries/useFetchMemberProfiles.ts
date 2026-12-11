import { useQuery } from '@tanstack/react-query'
import type { MaintainerProfile } from '~/components/UIUC-Components/chatbots-hub/chatbots.types'

async function fetchMemberProfiles({
  queryKey,
}: {
  queryKey: string[]
}): Promise<MaintainerProfile[]> {
  const [, course_name = ''] = queryKey || []

  const response = await fetch(
    `/api/UIUC-api/getMemberProfiles?course_name=${encodeURIComponent(course_name)}`,
  )

  if (!response.ok) {
    throw new Error(`Error fetching member profiles: ${response.status}`)
  }

  const data: {
    success: boolean
    error?: string | Error
    profiles: MaintainerProfile[]
  } = await response.json()

  if (!data.success) {
    throw new Error(`Error fetching member profiles: ${data.error}`)
  }

  return data.profiles || []
}

/** Names of the people on the invite list. Owner, admins and super admins only. */
export function useFetchMemberProfiles(
  course_name: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ['memberProfiles', course_name],
    queryFn: fetchMemberProfiles,
    retry: 1,
    enabled: enabled && !!course_name,
  })
}

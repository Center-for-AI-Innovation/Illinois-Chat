import { useQuery } from '@tanstack/react-query'
import {
  buildProjectFilesUrl,
  compactFilters,
  PROJECT_FILES_REFRESH_INTERVAL_MS,
  type ProjectFilesParams,
  type ProjectFilesResponse,
} from './projectFilesQuery'

export async function fetchFailedDocuments(
  params: ProjectFilesParams,
): Promise<ProjectFilesResponse> {
  const response = await fetch(
    buildProjectFilesUrl('/api/materialsTable/fetchFailedDocuments', params),
  )
  if (!response.ok) {
    throw new Error('Failed to fetch failed documents')
  }
  return response.json()
}

export function useFetchFailedDocuments(params: ProjectFilesParams) {
  const filters = compactFilters(params.filters)
  return useQuery({
    refetchInterval: PROJECT_FILES_REFRESH_INTERVAL_MS,
    queryKey: [
      'failedDocuments',
      params.course_name,
      params.page,
      filters,
      params.sortColumn,
      params.sortDirection,
    ],
    queryFn: () => fetchFailedDocuments(params),
  })
}

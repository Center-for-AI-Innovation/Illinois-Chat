import { useQuery } from '@tanstack/react-query'
import {
  buildProjectFilesUrl,
  compactFilters,
  PROJECT_FILES_REFRESH_INTERVAL_MS,
  type ProjectFilesParams,
  type ProjectFilesResponse,
} from './projectFilesQuery'

export async function fetchProjectMaterials(
  params: ProjectFilesParams,
): Promise<ProjectFilesResponse> {
  const response = await fetch(
    buildProjectFilesUrl('/api/materialsTable/fetchProjectMaterials', params),
  )
  if (!response.ok) {
    throw new Error('Failed to fetch project materials')
  }
  return response.json()
}

export function useFetchProjectMaterials(params: ProjectFilesParams) {
  const filters = compactFilters(params.filters)
  return useQuery({
    refetchInterval: PROJECT_FILES_REFRESH_INTERVAL_MS,
    queryKey: [
      'documents',
      params.course_name,
      params.page,
      filters,
      params.sortColumn,
      params.sortDirection,
    ],
    queryFn: () => fetchProjectMaterials(params),
  })
}

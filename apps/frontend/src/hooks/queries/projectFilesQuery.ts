import { type CourseDocument } from '~/types/courseMaterials'

export const PROJECT_FILES_PAGE_SIZE = 100

// The table refreshes on a slow interval (plus window-focus refetch and the
// event-driven invalidations fired by the upload pollers).
export const PROJECT_FILES_REFRESH_INTERVAL_MS = 5 * 60_000

export type ProjectFilesFilterKey = 'readable_filename' | 'url' | 'base_url'
export type ProjectFilesFilters = Partial<Record<ProjectFilesFilterKey, string>>

export interface ProjectFilesParams {
  course_name: string
  page: number
  filters: ProjectFilesFilters
  sortColumn: string
  sortDirection: 'asc' | 'desc'
}

export interface ProjectFilesResponse {
  final_docs: CourseDocument[]
  total_count: number
  recent_fail_count?: number
}

/** Drops empty filter values so they neither reach the API nor the cache key. */
export function compactFilters(
  filters: ProjectFilesFilters,
): ProjectFilesFilters {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value && value !== ''),
  ) as ProjectFilesFilters
}

export function buildProjectFilesUrl(
  endpoint: string,
  { course_name, page, filters, sortColumn, sortDirection }: ProjectFilesParams,
): string {
  const from = (page - 1) * PROJECT_FILES_PAGE_SIZE
  const to = from + PROJECT_FILES_PAGE_SIZE - 1
  const params = new URLSearchParams({
    from: String(from),
    to: String(to),
    course_name,
    sort_column: sortColumn,
    sort_direction: sortDirection,
  })
  const active = compactFilters(filters)
  if (Object.keys(active).length > 0) {
    params.set('filters', JSON.stringify(active))
  }
  return `${endpoint}?${params.toString()}`
}

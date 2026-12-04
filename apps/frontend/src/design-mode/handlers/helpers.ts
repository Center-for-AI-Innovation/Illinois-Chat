import { getActivePersona } from '../personas'
import { getProject, PROJECTS, toCard } from '../fixtures/projects'

export const courseNameFrom = (request: Request) =>
  new URL(request.url).searchParams.get('course_name') ??
  new URL(request.url).searchParams.get('courseName') ??
  new URL(request.url).searchParams.get('project_name')

/** Reads course_name from the query string or a JSON body. */
export async function courseNameFromAny(
  request: Request,
): Promise<string | null> {
  const fromQuery = courseNameFrom(request)
  if (fromQuery) return fromQuery
  try {
    const body = (await request.clone().json()) as Record<string, unknown>
    const value = body.course_name ?? body.courseName ?? body.projectName
    return typeof value === 'string' ? value : null
  } catch {
    return null
  }
}

export const currentEmail = () => getActivePersona().email

export function cardsWhere(
  keep: (name: string, email: string | null) => boolean,
) {
  const email = currentEmail()
  return Object.entries(PROJECTS)
    .filter(([name]) => keep(name, email))
    .map(([name, project]) => toCard(name, project, email))
}

export function paged<T>(request: Request, items: T[]) {
  const params = new URL(request.url).searchParams
  const offset = Number(params.get('offset') ?? 0)
  const limit = Number(params.get('limit') ?? items.length)
  return { results: items.slice(offset, offset + limit), total: items.length }
}

export { getProject }

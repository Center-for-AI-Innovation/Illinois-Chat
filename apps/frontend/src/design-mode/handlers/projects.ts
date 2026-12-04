import { http, HttpResponse } from 'msw'
import { PROJECTS } from '../fixtures/projects'
import { getActivePersona } from '../personas'
import { cardsWhere, courseNameFrom, getProject, paged } from './helpers'

const isMine = (name: string, email: string | null) => {
  const m = PROJECTS[name]!.metadata
  return (
    !!email && (m.course_owner === email || m.course_admins.includes(email))
  )
}
const typeIs = (type: string) => (name: string) =>
  PROJECTS[name]!.card.projectType === type &&
  !PROJECTS[name]!.metadata.is_private

export const projectHandlers = [
  http.get('*/api/UIUC-api/getCourseMetadata', ({ request }) => {
    const project = getProject(courseNameFrom(request))
    if (!project) {
      return HttpResponse.json(
        { success: false, error: 'Project not found' },
        { status: 404 },
      )
    }
    // Mirror the real access check so private projects show the permission gate.
    const persona = getActivePersona()
    const m = project.metadata
    const canSee =
      !m.is_private ||
      persona.isSuperAdmin ||
      (!!persona.email &&
        [
          m.course_owner,
          ...m.course_admins,
          ...m.approved_emails_list,
        ].includes(persona.email))
    if (!canSee) {
      return HttpResponse.json(
        { success: false, error: persona.email ? 'Forbidden' : 'Unauthorized' },
        { status: persona.email ? 403 : 401 },
      )
    }
    return HttpResponse.json({
      course_metadata: project.metadata,
      last_accessed_at: '2026-12-03T17:00:00Z',
    })
  }),
  http.get('*/api/UIUC-api/getCourseExists', ({ request }) =>
    HttpResponse.json(Boolean(getProject(courseNameFrom(request)))),
  ),
  http.get('*/api/materialsTable/fetchIfDocumentExists', ({ request }) =>
    HttpResponse.json({
      total_count: getProject(courseNameFrom(request))?.documentCount ?? 0,
    }),
  ),
  http.get('*/api/UIUC-api/getAllCourseNames', () =>
    HttpResponse.json({ all_course_names: Object.keys(PROJECTS) }),
  ),

  // Chatbots hub
  http.get('*/api/UIUC-api/getYourChatbots', ({ request }) =>
    HttpResponse.json(paged(request, cardsWhere(isMine))),
  ),
  http.get('*/api/UIUC-api/getCourseAssistantChatbots', ({ request }) =>
    HttpResponse.json(paged(request, cardsWhere(typeIs('Course')))),
  ),
  http.get('*/api/UIUC-api/getDepartmentChatbots', ({ request }) =>
    HttpResponse.json(paged(request, cardsWhere(typeIs('Department')))),
  ),
  http.get('*/api/UIUC-api/getSharedChatbots', ({ request }) =>
    HttpResponse.json(
      paged(
        request,
        cardsWhere(
          (name, email) =>
            !!email &&
            PROJECTS[name]!.metadata.approved_emails_list.includes(email),
        ),
      ),
    ),
  ),
  http.get('*/api/UIUC-api/getFeaturedChatbots', () =>
    HttpResponse.json(
      paged(
        new Request('http://x'),
        cardsWhere((name) => !PROJECTS[name]!.metadata.is_private),
      ),
    ),
  ),
  http.get('*/api/UIUC-api/searchChatbots', ({ request }) => {
    const params = new URL(request.url).searchParams
    const q = (params.get('q') ?? '').toLowerCase()
    const category = params.get('category')
    const myBots = params.get('my_bots') === 'true'
    const results = cardsWhere((name, email) => {
      const p = PROJECTS[name]!
      if (myBots && !isMine(name, email)) return false
      if (category && p.card.projectType !== category) return false
      return `${name} ${p.card.title} ${p.card.description}`
        .toLowerCase()
        .includes(q)
    })
    return HttpResponse.json({ results, total: results.length })
  }),
  http.get('*/api/UIUC-api/searchTags', () =>
    HttpResponse.json({
      results: ['Python', 'Engineering', 'Housing', 'Research'].map(
        (value, i) => ({ value, usage_count: 10 - i }),
      ),
    }),
  ),
]

import { http, HttpResponse } from 'msw'
import {
  makeDocumentGroups,
  makeDocuments,
  makeFailedDocuments,
} from '../fixtures/documents'
import { courseNameFrom, courseNameFromAny, getProject } from './helpers'

export const dashboardHandlers = [
  http.get('*/api/materialsTable/fetchProjectMaterials', ({ request }) => {
    const params = new URL(request.url).searchParams
    const course = courseNameFrom(request) ?? 'CS101'
    const total = Math.min(getProject(course)?.documentCount ?? 0, 200)
    const from = Number(params.get('from') ?? 0)
    const to = Number(params.get('to') ?? 99)
    const search = (params.get('filter_value') ?? '').toLowerCase()
    const docs = makeDocuments(course, total).filter((d) =>
      d.readable_filename.toLowerCase().includes(search),
    )
    return HttpResponse.json({
      final_docs: docs.slice(from, to + 1),
      total_count: docs.length,
    })
  }),
  http.get('*/api/materialsTable/fetchFailedDocuments', ({ request }) => {
    const course = courseNameFrom(request) ?? 'CS101'
    const failed = getProject(course)?.documentCount
      ? makeFailedDocuments(course)
      : []
    return HttpResponse.json({
      final_docs: failed,
      total_count: failed.length,
      recent_fail_count: failed.length,
    })
  }),
  http.all('*/api/materialsTable/*', () =>
    HttpResponse.json({ success: true }),
  ),
  http.post('*/api/documentGroups', async ({ request }) => {
    const body = (await request.clone().json()) as { action?: string }
    const course = (await courseNameFromAny(request)) ?? 'CS101'
    if (
      body.action === 'getDocumentGroups' ||
      body.action === 'fetchEnabledDocGroups'
    ) {
      const groups = makeDocumentGroups(course)
      return HttpResponse.json({
        success: true,
        documents:
          body.action === 'fetchEnabledDocGroups'
            ? groups.filter((g) => g.enabled)
            : groups,
      })
    }
    return HttpResponse.json({ success: true })
  }),
  // Uploads pretend to succeed so the upload UI can be clicked through.
  http.post('*/api/UIUC-api/uploadToS3', () =>
    HttpResponse.json({
      message: 'ok',
      post: { url: '/api/design-mode/upload', fields: {} },
    }),
  ),
  http.post(
    '*/api/design-mode/upload',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.post('*/api/UIUC-api/ingest', () =>
    HttpResponse.json({ task_id: 'design-mode-task' }),
  ),
  http.post('*/api/UIUC-api/deleteDocument', () =>
    HttpResponse.json({ success: true }),
  ),
  http.all('*/api/UIUC-api/setCourseMetadata', () =>
    HttpResponse.json({ success: true }),
  ),
  http.all('*/api/UIUC-api/upsertCourseMetadata', () =>
    HttpResponse.json({ success: true }),
  ),
  http.post('*/api/UIUC-api/createProject', () =>
    HttpResponse.json({ success: true }),
  ),
]

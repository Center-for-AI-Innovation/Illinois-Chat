import { http, HttpResponse } from 'msw'
import type { SimWorkflow } from '~/types/sim'
import { courseNameFrom, courseNameFromAny } from './helpers'

const cs101Workflows: SimWorkflow[] = [
  {
    id: 'cs101-lecture-search',
    name: 'Search Lecture Notes',
    description: 'Find lecture notes and examples by topic.',
    inputFields: [{ name: 'topic', type: 'string' }],
  },
  {
    id: 'cs101-deadlines',
    name: 'Check Assignment Deadlines',
    description: 'Look up due dates for upcoming assignments.',
    inputFields: [],
  },
  {
    id: 'cs101-office-hours',
    name: 'Find Office Hours',
    description: 'Show instructor and TA availability for a given day.',
    inputFields: [{ name: 'day', type: 'string' }],
  },
]

const workflowResponse = (course: string | null) =>
  HttpResponse.json({
    workflows: course === 'CS101' ? cs101Workflows : [],
    failed: [],
  })

export const toolsHandlers = [
  http.get('*/api/UIUC-api/getAllCourseData', () =>
    HttpResponse.json({
      distinct_files: ['Lecture 07 - Recursion.pdf', 'Syllabus Fall 2026.pdf'],
    }),
  ),
  http.get('*/api/UIUC-api/getSimWorkflows', ({ request }) =>
    workflowResponse(courseNameFrom(request)),
  ),
  http.get('*/api/UIUC-api/tools/getSimConfig', ({ request }) => {
    const configured = courseNameFrom(request) === 'CS101'
    return HttpResponse.json({
      has_api_key: configured,
      sim_api_key_masked: configured ? 'sk-sim-****1010' : null,
      sim_base_url: null,
    })
  }),
  http.post('*/api/UIUC-api/tools/upsertSimConfig', async ({ request }) =>
    workflowResponse(await courseNameFromAny(request)),
  ),
]

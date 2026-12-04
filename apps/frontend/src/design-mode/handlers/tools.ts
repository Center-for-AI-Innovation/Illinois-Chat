import { http, HttpResponse } from 'msw'

export const toolsHandlers = [
  http.get('*/api/UIUC-api/getAllCourseData', () =>
    HttpResponse.json({
      distinct_files: ['Lecture 07 - Recursion.pdf', 'Syllabus Fall 2026.pdf'],
    }),
  ),
  http.get('*/api/UIUC-api/getSimWorkflows', () =>
    HttpResponse.json({ workflows: [], failed: [] }),
  ),
  http.get('*/api/UIUC-api/tools/getSimConfig', () =>
    HttpResponse.json({
      has_api_key: false,
      sim_api_key_masked: null,
      sim_base_url: null,
    }),
  ),
  http.post('*/api/UIUC-api/tools/upsertSimConfig', () =>
    HttpResponse.json({ workflows: [], failed: [] }),
  ),
]

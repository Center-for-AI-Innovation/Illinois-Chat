import { http, HttpResponse } from 'msw'
import { platformHandlers } from './platform'
import { projectHandlers } from './projects'
import { chatHandlers } from './chat'
import { dashboardHandlers } from './dashboard'
import { analyticsHandlers } from './analytics'
import { toolsHandlers } from './tools'
import { adminHandlers } from './admin'
import { workspaceHandlers } from './workspace'

export const handlers = [
  ...platformHandlers,
  ...projectHandlers,
  ...chatHandlers,
  ...workspaceHandlers,
  ...dashboardHandlers,
  ...analyticsHandlers,
  ...toolsHandlers,
  ...adminHandlers,
  // Anything without a fixture yet. The console warning names the endpoint to add.
  http.all('*/api/*', ({ request }) => {
    console.warn('[design mode] no fixture for', request.method, request.url)
    return HttpResponse.json({})
  }),
]

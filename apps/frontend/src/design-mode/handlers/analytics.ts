import { http, HttpResponse } from 'msw'
import {
  makeConversationStats,
  MODEL_USAGE,
  PROJECT_STATS,
  WEEKLY_TRENDS,
} from '../fixtures/analytics'

export const analyticsHandlers = [
  http.all('*/api/UIUC-api/getConversationStats', () =>
    HttpResponse.json(makeConversationStats()),
  ),
  http.all('*/api/UIUC-api/getProjectStats', () =>
    HttpResponse.json(PROJECT_STATS),
  ),
  http.all('*/api/UIUC-api/getWeeklyTrends', () =>
    HttpResponse.json(WEEKLY_TRENDS),
  ),
  http.all('*/api/UIUC-api/getModelUsageCounts', () =>
    HttpResponse.json(MODEL_USAGE),
  ),
]

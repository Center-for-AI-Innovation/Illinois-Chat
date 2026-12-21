import { type NextApiResponse } from 'next'
import { withAuth, type AuthenticatedRequest } from '~/utils/authMiddleware'
// src/pages/api/UIUC-api/getProjectStats.ts
import { getBackendUrl } from '~/utils/apiUtils'
import { withCourseOwnerOrAdminAccess } from '~/server/authorization'
import { getLogger } from '~/utils/server/log'
import { isValidDateParam } from '~/utils/server/dateParam'
import { backendFetch, statusForBrowser } from '~/utils/server/backendFetch'

const log = getLogger('api.getProjectStats')

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  const { project_name, from_date, to_date } = req.body

  if (!project_name) {
    return res
      .status(400)
      .json({ error: 'Missing required project_name parameter' })
  }

  if (!isValidDateParam(from_date) || !isValidDateParam(to_date)) {
    return res.status(400).json({
      error: 'from_date and to_date must be ISO 8601 dates or datetimes',
    })
  }

  try {
    const url = new URL(`${getBackendUrl()}/getProjectStats`)
    url.searchParams.append('project_name', project_name)
    if (from_date) url.searchParams.append('from_date', from_date)
    if (to_date) url.searchParams.append('to_date', to_date)

    const response = await backendFetch(url.toString())

    if (!response.ok) {
      log.error('backend project stats request failed', {
        status: response.status,
      })
      return res.status(statusForBrowser(response.status)).json({
        error: `Failed to fetch data: ${response.statusText}`,
      })
    }

    const data = await response.json()
    return res.status(200).json(data)
  } catch (error) {
    log.error('error fetching project stats', undefined, error)
    return res.status(500).json({
      error: 'Failed to fetch project stats',
      details: (error as Error).message,
    })
  }
}

export default withCourseOwnerOrAdminAccess()(handler)

export async function getProjectStats(project_name: string) {
  try {
    const response = await fetch(
      `/api/UIUC-api/getProjectStats?project_name=${project_name}`,
    )

    if (!response.ok) {
      return {
        status: response.status,
        data: {
          total_conversations: 0,
          total_messages: 0,
          unique_users: 0,
          avg_conversations_per_user: 0,
          avg_messages_per_user: 0,
          avg_messages_per_conversation: 0,
        },
      }
    }

    const data = await response.json()
    const total_conversations = data.total_conversations || 0
    const total_messages = data.total_messages || 0
    const unique_users = data.unique_users || 0

    return {
      status: 200,
      data: {
        total_conversations,
        total_messages,
        unique_users,
        avg_conversations_per_user: unique_users
          ? +(total_conversations / unique_users).toFixed(1)
          : 0,
        avg_messages_per_user: unique_users
          ? +(total_messages / unique_users).toFixed(1)
          : 0,
        avg_messages_per_conversation: total_conversations
          ? +(total_messages / total_conversations).toFixed(1)
          : 0,
      },
    }
  } catch (error) {
    log.error('error in getProjectStats', undefined, error)
    return {
      status: 500,
      data: {
        total_conversations: 0,
        total_messages: 0,
        unique_users: 0,
        avg_conversations_per_user: 0,
        avg_messages_per_user: 0,
        avg_messages_per_conversation: 0,
      },
    }
  }
}

import { type NextApiResponse } from 'next'
import { withCourseOwnerOrAdminAccess } from '~/server/authorization'
import { type AuthenticatedRequest } from '~/utils/authMiddleware'
import { readCourseMetadata } from './getCourseMetadata'
import { getKeycloakBaseUrl } from '~/utils/authHelpers'
import { initializeKeycloakAdmin } from '~/utils/keycloakClient'
import type { MaintainerProfile } from '~/components/UIUC-Components/chatbots-hub/chatbots.types'
import { getLogger } from '~/utils/server/log'

const log = getLogger('api.getMemberProfiles')

const LOOKUP_BATCH_SIZE = 10

// Owner, course admins and super admins only. `withCourseAccessFromRequest`
// would let anyone through on a public chatbot, and this route returns the
// names of the people on the invite list.
export default withCourseOwnerOrAdminAccess()(handler)

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res
      .status(405)
      .json({ success: false, error: `Method ${req.method} Not Allowed` })
  }

  const course_name = req.query.course_name as string
  if (!course_name) {
    return res
      .status(400)
      .json({ success: false, error: 'course_name is required' })
  }

  // Throws on a failed read: the route wrapper answers 503, not 404.
  const course_metadata = await readCourseMetadata(course_name)
  if (course_metadata == null) {
    return res.status(404).json({ success: false, error: 'Project not found' })
  }

  const emails = Array.from(
    new Set(course_metadata.approved_emails_list ?? []),
  ).sort()

  try {
    const adminClient = await initializeKeycloakAdmin(getKeycloakBaseUrl())

    const lookup = async (email: string): Promise<MaintainerProfile> => {
      try {
        const [user] = await adminClient.users.find({ email })
        if (!user) return { email }
        return {
          email,
          display_name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
          avatar_url: '',
        }
      } catch (err) {
        log.warn(
          'could not load a member profile from Keycloak',
          { email },
          err,
        )
        return { email }
      }
    }

    const profiles: MaintainerProfile[] = []
    for (let i = 0; i < emails.length; i += LOOKUP_BATCH_SIZE) {
      profiles.push(
        ...(await Promise.all(
          emails.slice(i, i + LOOKUP_BATCH_SIZE).map(lookup),
        )),
      )
    }
    res.status(200).json({ success: true, profiles })
  } catch (error) {
    log.error('error fetching member profiles', undefined, error)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
}

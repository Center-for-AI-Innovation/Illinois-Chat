import { type NextApiResponse } from 'next'
import { withAuth, type AuthenticatedRequest } from '~/utils/authMiddleware'
import type { CourseMetadata } from '~/types/courseMetadata'
import type { ChatbotCardData } from '~/components/UIUC-Components/chatbots-hub/chatbots.types'
import { db, courseMetadata } from '~/db/dbClient'
import { sql } from 'drizzle-orm'
import { sanitizeChatbotTags } from '~/types/chatbotTags'
import { compareChatbotTagPrecedence } from '~/utils/chatbotTagSort'
import { toChatbotCardData, chatbotUserTier } from '~/utils/chatbotCard'
import { accessiblePredicate } from '~/utils/getChatbots'
import { isSuperAdminAsync } from '~/utils/superAdmins.server'
import { getLogger } from '~/utils/server/log'

const log = getLogger('api.searchChatbots')

const MAX_QUERY_LENGTH = 200
const MAX_RESULTS = 500

const VALID_PRIVACY_VALUES = new Set(['public', 'private', 'logged_in'])

type PrivacyFilter = 'public' | 'private' | 'logged_in'

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const userEmail = req.user?.email
  if (!userEmail) {
    return res.status(400).json({ error: 'No email found in token' })
  }

  const q =
    typeof req.query.q === 'string'
      ? req.query.q.trim().slice(0, MAX_QUERY_LENGTH)
      : ''

  const category =
    typeof req.query.category === 'string' ? req.query.category : undefined

  const rawPrivacy =
    typeof req.query.privacy === 'string' ? req.query.privacy : undefined
  if (rawPrivacy && !VALID_PRIVACY_VALUES.has(rawPrivacy)) {
    return res
      .status(400)
      .json({ error: `Invalid privacy value: ${rawPrivacy}` })
  }
  const privacy = rawPrivacy as PrivacyFilter | undefined

  const myBots = req.query.my_bots === 'true'

  // Tags filter: comma-separated list of tag values (e.g., "Course,Grainger Engineering").
  // Matches any row whose tags jsonb array contains at least one of the given values.
  const rawTags = typeof req.query.tags === 'string' ? req.query.tags : ''
  const tagValues = rawTags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10)

  try {
    // Super admins see every project. Previously that fell out of them being
    // seeded into every `course_admins` array; with seeding stopped, search
    // has to grant it explicitly or their results would shrink to what they
    // personally own.
    const isPlatformSuperAdmin = await isSuperAdminAsync(userEmail)

    // Access predicate: user can see bots where
    //   is_frozen = false AND (
    //     is_private = false OR allow_logged_in_users = true
    //     OR course_owner = :email OR :email = ANY(course_admins)
    //     OR :email = ANY(approved_emails_list)
    //   )
    //
    // `is_frozen = false` sits outside the role check and is not bypassed.
    const roleVisibility = isPlatformSuperAdmin
      ? sql`true`
      : accessiblePredicate(userEmail)
    const accessPredicate = sql`
      ${courseMetadata.is_frozen} = false
      AND (${roleVisibility})
    `

    const textPredicate = q
      ? sql`AND (
          ${courseMetadata.course_name} ILIKE ${'%' + q + '%'}
          OR (${courseMetadata.raw_metadata}->>'display_name') ILIKE ${'%' + q + '%'}
          OR ${courseMetadata.project_description} ILIKE ${'%' + q + '%'}
          OR ${courseMetadata.course_owner} ILIKE ${'%' + q + '%'}
          OR EXISTS (
            SELECT 1 FROM jsonb_array_elements(${courseMetadata.tags}) t
            WHERE (t->>'value') ILIKE ${'%' + q + '%'}
          )
        )`
      : sql``

    const privacyPredicate = privacy
      ? sql`AND (
          (${privacy} = 'public' AND ${courseMetadata.is_private} = false)
          OR (${privacy} = 'logged_in' AND ${courseMetadata.is_private} = true AND ${courseMetadata.allow_logged_in_users} = true)
          OR (${privacy} = 'private' AND ${courseMetadata.is_private} = true AND ${courseMetadata.allow_logged_in_users} = false)
        )`
      : sql``

    // A super admin's "my bots" stays unnarrowed, matching what they see
    // today by virtue of being in every `course_admins` array.
    const myBotsPredicate =
      !myBots || isPlatformSuperAdmin
        ? sql``
        : sql`AND (
          ${courseMetadata.course_owner} = ${userEmail}
          OR ${userEmail} = ANY(${courseMetadata.course_admins})
        )`

    // Tag predicate: ANY of the provided values matches ANY tag in the array.
    // Uses jsonb_array_elements to flatten tags, then checks t->>'value'.
    const tagsPredicate =
      tagValues.length > 0
        ? sql`AND EXISTS (
            SELECT 1 FROM jsonb_array_elements(${courseMetadata.tags}) t
            WHERE (t->>'value') = ANY(${tagValues}::text[])
          )`
        : sql``

    // Category maps to tags with category='projectType' when #598 is merged.
    // Until then, treat it as a no-op so callers don't break.
    const categoryPredicate = category
      ? sql`AND EXISTS (
          SELECT 1 FROM jsonb_array_elements(${courseMetadata.tags}) t
          WHERE (t->>'category') = 'projectType' AND (t->>'value') = ${category}
        )`
      : sql``

    // Ranked ordering: user's own bots first (owner=0, admin=1), then
    // alphabetical by the name people see (display name, else project name).
    const rankOrder = sql`
      CASE
        WHEN ${courseMetadata.course_owner} = ${userEmail} THEN 0
        WHEN ${userEmail} = ANY(${courseMetadata.course_admins}) THEN 1
        ELSE 2
      END,
      LOWER(COALESCE(NULLIF(${courseMetadata.raw_metadata}->>'display_name', ''), ${courseMetadata.course_name}))
    `

    const rows = await db
      .select({
        course_name: courseMetadata.course_name,
        raw_metadata: courseMetadata.raw_metadata,
      })
      .from(courseMetadata)
      .where(
        sql`${accessPredicate} ${textPredicate} ${privacyPredicate} ${myBotsPredicate} ${tagsPredicate} ${categoryPredicate}`,
      )
      .orderBy(rankOrder)
      .limit(MAX_RESULTS)

    // Build cards, then re-sort: keep user-tier (owner > admin > other) as the
    // primary key, but within each tier order by chatbot tag precedence
    // (organization-tagged ahead of projectType-tagged, untagged last;
    // alphabetical display name as a final tiebreaker).
    const cards = rows.map((row) => {
      const metadata = row.raw_metadata as CourseMetadata
      return {
        tier: chatbotUserTier(metadata, userEmail),
        card: toChatbotCardData(
          row.course_name,
          metadata,
          userEmail,
          isPlatformSuperAdmin,
        ),
        tags: sanitizeChatbotTags(metadata.tags),
      }
    })

    cards.sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier
      const byTag = compareChatbotTagPrecedence(a.tags, b.tags)
      if (byTag !== 0) return byTag
      return a.card.title.localeCompare(b.card.title)
    })

    const results: ChatbotCardData[] = cards.map((c) => c.card)

    return res.status(200).json({ results, total: results.length })
  } catch (error) {
    log.error('error searching chatbots', undefined, error)
    return res.status(500).json({ error: 'Failed to search chatbots' })
  }
}

export default withAuth(handler)

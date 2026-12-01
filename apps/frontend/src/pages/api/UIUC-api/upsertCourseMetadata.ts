// upsertCourseMetadata.ts
import {
  type CourseMetadata,
  type CourseMetadataOptionalForUpsert,
} from '~/types/courseMetadata'
import { chatbotTagKey, sanitizeChatbotTags } from '~/types/chatbotTags'
import { type NextApiResponse } from 'next'
import { withAuth, type AuthenticatedRequest } from '~/utils/authMiddleware'
import { encrypt, isEncrypted } from '~/utils/crypto'
import { readCourseMetadata } from './getCourseMetadata'
import { writeCourseMetadata } from '~/utils/courseMetadataStore'
import { upsertChatbotTags } from '~/utils/chatbotTagsRegistry'
import { superAdmins } from '~/utils/superAdmins'
import { withCourseOwnerOrAdminAccess } from '~/server/authorization'
import {
  getDisplayNameError,
  normalizeDisplayName,
} from '~/utils/chatbotDisplayName'
import { getLogger } from '~/utils/server/log'

const log = getLogger('api.upsertCourseMetadata')

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  const { courseName, courseMetadata } = req.body as {
    courseName: string
    courseMetadata: CourseMetadataOptionalForUpsert
  }

  // Check if courseName is not null or undefined
  if (!courseName) {
    log.warn('missing courseName')
    return res.status(400).json({ success: false, error: 'Missing courseName' })
  }

  // Display name: free text, capped; an empty value clears it.
  if (courseMetadata && 'display_name' in courseMetadata) {
    const raw = courseMetadata.display_name
    if (raw != null && typeof raw !== 'string') {
      return res
        .status(400)
        .json({ success: false, error: 'display_name must be a string' })
    }
    const displayNameError = getDisplayNameError(raw ?? '')
    if (displayNameError) {
      return res.status(400).json({ success: false, error: displayNameError })
    }
    courseMetadata.display_name = normalizeDisplayName(raw)
  }

  // Read outside the try: a failed read must stop the request with a 503 from
  // the route wrapper. If it was merged as "no metadata", the save below would
  // replace the stored settings with only the fields of this request.
  const existing_metadata = await readCourseMetadata(courseName)

  try {
    // Combine the existing metadata with the new metadata, prioritizing the new values (order matters!)
    const combined_metadata = { ...existing_metadata, ...courseMetadata }

    // Normalize tags: cap length, drop malformed entries, one per category.
    // Track which tags are newly added (vs the previous save) so the registry
    // only counts each distinct (chatbot, tag) pair once.
    let newlyAddedTags: ReturnType<typeof sanitizeChatbotTags> = []
    if (combined_metadata.tags !== undefined) {
      const sanitized = sanitizeChatbotTags(combined_metadata.tags)
      combined_metadata.tags = sanitized

      const previousTagKeys = new Set(
        sanitizeChatbotTags(existing_metadata?.tags).map(chatbotTagKey),
      )
      newlyAddedTags = sanitized.filter(
        (tag) => !previousTagKeys.has(chatbotTagKey(tag)),
      )
    }

    // An empty admin list stays empty. It used to be seeded with the
    // super-admin allowlist, but persisting platform admins into per-project
    // metadata makes their access unrevocable: the stored array is a snapshot,
    // so every project seeded while someone was listed keeps granting them
    // admin rights after the grant is removed. Super admins now get project
    // access from the live check in `~/pages/api/authorization.ts` instead.
    if (!combined_metadata.course_admins) {
      combined_metadata.course_admins = []
    }

    // Check if combined_metadata doesn't have anything in the field is_private
    if (!combined_metadata.is_private) {
      combined_metadata.is_private = false
      log.debug('is_private field was empty, set to false')
    }

    // Check if openai_api_key is present and if it is a plain string
    if (
      combined_metadata.openai_api_key &&
      !isEncrypted(combined_metadata.openai_api_key)
    ) {
      // Encrypt the openai_api_key
      log.debug('encrypting api key')
      combined_metadata.openai_api_key = await encrypt(
        combined_metadata.openai_api_key,
        process.env.NEXT_PUBLIC_SIGNING_KEY as string,
      )
      // console.log('Signed api key: ', combined_metadata.openai_api_key)
    }

    // Save the combined metadata (Postgres + Redis, atomic)
    await writeCourseMetadata(courseName, combined_metadata as CourseMetadata)

    // Register newly-added tags into the autocomplete registry. Best-effort:
    // failures are logged inside the helper and never bubble up.
    if (newlyAddedTags.length > 0) {
      void upsertChatbotTags(newlyAddedTags)
    }

    return res.status(200).json({ success: true })
  } catch (error) {
    log.error('error setting course metadata', undefined, error)
    return res
      .status(500)
      .json({ success: false, error: 'Internal server error' })
  }
}

export default withCourseOwnerOrAdminAccess()(handler)

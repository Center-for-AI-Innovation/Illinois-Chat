// src/pages/api/documentGroups.ts
import { type NextApiResponse } from 'next'
import { type AuthenticatedRequest } from '~/utils/authMiddleware'
import posthog from 'posthog-js'
import { type CourseDocument } from '~/types/courseMaterials'
import {
  addDocumentsToDocGroup,
  createDocGroup,
  DuplicateDocGroupError,
  fetchDocumentGroups,
  fetchEnabledDocGroups,
  removeDocGroup,
  updateDocGroupStatus,
} from '~/db/dbHelpers'

import { updateDocGroupsInVectorStore } from '~/utils/vectorUtils'
import {
  getCourseMetadata,
  isCourseAdmin,
  isCourseOwner,
  withCourseAccessFromRequest,
} from '~/server/authorization'
import { withAuth } from '~/utils/authMiddleware'
import { getLogger } from '~/utils/server/log'
import { isSuperAdminAsync } from '~/utils/superAdmins.server'

const log = getLogger('api.documentGroups')

interface RequestBody {
  action:
    | 'addDocumentsToDocGroup'
    | 'appendDocGroup'
    | 'removeDocGroup'
    | 'getDocumentGroups'
    | 'updateDocGroupStatus'
    | 'fetchEnabledDocGroups'
    | 'createDocGroup'
  courseName: string
  doc?: CourseDocument
  docGroup?: string
  enabled?: boolean
  userId?: string
}

async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const { action, userId, courseName, doc, docGroup, enabled } =
      req.body as RequestBody

    try {
      if (action === 'addDocumentsToDocGroup' && doc) {
        log.info('adding document to doc groups', {
          file: doc.readable_filename,
          groups: doc.doc_groups,
        })

        posthog.capture('add_doc_group', {
          distinct_id:
            req.headers['x-forwarded-for'] || req.socket.remoteAddress,
          curr_user_id: userId,
          course_name: courseName,
          doc_readable_filename: doc.readable_filename,
          doc_unique_identifier:
            doc.url && doc.url !== ''
              ? doc.url
              : doc.s3_path && doc.s3_path !== ''
                ? doc.s3_path
                : null,
          doc_groups: doc.doc_groups,
        })

        const sqlResponse = await addDocumentsToDocGroup(courseName, doc)
        if (sqlResponse) {
          const vectorResponse = await updateDocGroupsInVectorStore(
            courseName,
            doc,
          )
          if (vectorResponse && vectorResponse.status === 'completed') {
            res.status(200).json({ success: true })
          } else {
            // rollback the SQL operation
            await removeDocGroup(courseName, doc, docGroup as string)
            res.status(500).json({
              success: false,
              error: 'An error occurred during vector store update',
            })
          }
        } else {
          res.status(500).json({
            success: false,
            error: 'An error occurred during database update',
          })
        }
      } else if (action === 'appendDocGroup' && doc && docGroup) {
        log.info('appending doc group', {
          group: docGroup,
          file: doc.readable_filename,
        })

        posthog.capture('append_doc_group', {
          distinct_id:
            req.headers['x-forwarded-for'] || req.socket.remoteAddress,
          curr_user_id: userId,
          course_name: courseName,
          doc_readable_filename: doc.readable_filename,
          doc_unique_identifier:
            doc.url && doc.url !== ''
              ? doc.url
              : doc.s3_path && doc.s3_path !== ''
                ? doc.s3_path
                : null,
          doc_groups: doc.doc_groups,
          doc_group: docGroup,
        })

        if (!doc.doc_groups) {
          doc.doc_groups = []
        }
        if (!doc.doc_groups.includes(docGroup)) {
          doc.doc_groups.push(docGroup)
        }

        const sqlResponse = await addDocumentsToDocGroup(courseName, doc)
        if (sqlResponse) {
          const vectorResponse = await updateDocGroupsInVectorStore(
            courseName,
            doc,
          )
          if (vectorResponse && vectorResponse.status === 'completed') {
            res.status(200).json({ success: true })
          } else {
            // rollback the SQL operation
            await removeDocGroup(courseName, doc, docGroup as string)
            res.status(500).json({
              success: false,
              error:
                'An error occurred during vector store update, rolled back SQL changes',
            })
          }
        } else {
          res.status(500).json({
            success: false,
            error: 'An error occurred during SQL database update',
          })
        }
      } else if (action === 'removeDocGroup' && doc && docGroup) {
        log.info('removing doc group', {
          group: docGroup,
          file: doc.readable_filename,
        })

        posthog.capture('remove_doc_group', {
          distinct_id:
            req.headers['x-forwarded-for'] || req.socket.remoteAddress,
          curr_user_id: userId,
          course_name: courseName,
          doc_readable_filename: doc.readable_filename,
          doc_unique_identifier:
            doc.url && doc.url !== ''
              ? doc.url
              : doc.s3_path && doc.s3_path !== ''
                ? doc.s3_path
                : null,
          doc_groups: doc.doc_groups,
          doc_group: docGroup,
        })

        await removeDocGroup(courseName, doc, docGroup)

        if (!doc.doc_groups) {
          doc.doc_groups = []
        }
        doc.doc_groups = doc.doc_groups.filter(
          (group: string) => group !== docGroup,
        )
        await updateDocGroupsInVectorStore(courseName, doc)
        res.status(200).json({ success: true })
      } else if (action === 'getDocumentGroups') {
        const documents = await fetchDocumentGroups(courseName)
        res.status(200).json({ success: true, documents })
      } else if (
        action === 'updateDocGroupStatus' &&
        docGroup &&
        enabled !== undefined
      ) {
        log.info('updating doc group status', { group: docGroup, enabled })
        await updateDocGroupStatus(courseName, docGroup, enabled)
        res.status(200).json({ success: true })
      } else if (action === 'createDocGroup') {
        const name = typeof docGroup === 'string' ? docGroup.trim() : ''
        if (!name) {
          return res
            .status(400)
            .json({ success: false, error: 'Document group name is required' })
        }

        // 'any' access skips withAuth on public courses, so req.user can be
        // missing even with a valid token. Resolve it the same way withAuth
        // does; withAuth answers 401 itself when there is no valid token.
        if (!req.user) {
          let authenticated = false
          await withAuth(async () => {
            authenticated = true
          })(req, res)
          if (!authenticated) return
        }
        if (!req.user?.email) {
          return res
            .status(401)
            .json({ success: false, error: 'Authentication required' })
        }
        const meta = await getCourseMetadata(courseName)
        // The wrapper already 404s a missing project; this only narrows the type
        // and covers metadata disappearing between the two reads.
        if (!meta) {
          return res
            .status(404)
            .json({ success: false, error: 'Project not found' })
        }
        const allowed =
          isCourseOwner(req.user, meta) ||
          isCourseAdmin(req.user, meta) ||
          (await isSuperAdminAsync(req.user.email))
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: 'Only project owners and admins can create document groups',
          })
        }

        try {
          const created = await createDocGroup(courseName, name)
          res.status(201).json({ success: true, docGroup: created })
        } catch (error) {
          if (error instanceof DuplicateDocGroupError) {
            res.status(409).json({
              success: false,
              error: `A document group named '${name}' already exists`,
            })
          } else {
            throw error
          }
        }
      } else if (action === 'fetchEnabledDocGroups') {
        const documents = await fetchEnabledDocGroups(courseName)
        res.status(200).json({ success: true, documents })
      } else {
        res.status(400).json({ success: false, error: 'Invalid action' })
      }
    } catch (error) {
      log.error('document group operation failed', { action }, error)
      res.status(500).json({ success: false, error: 'An error occurred' })
    }
  } else {
    res.status(405).json({ success: false, error: 'Method not allowed' })
  }
}

export default withCourseAccessFromRequest('any')(handler)

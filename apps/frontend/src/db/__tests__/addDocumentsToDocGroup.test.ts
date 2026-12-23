import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type SQL } from 'drizzle-orm'
import { PgDialect } from 'drizzle-orm/pg-core'
import { type CourseDocument } from '~/types/courseMaterials'

const execute = vi.hoisted(() => vi.fn())
vi.mock('~/utils/connectionManager', () => ({
  connectionManager: { getDocumentsDb: async () => ({ execute }) },
}))

import { addDocumentsToDocGroup } from '../dbHelpers'

const doc = (doc_groups: string[], url = '') =>
  ({
    s3_path: 'courses/a.pdf',
    url,
    readable_filename: 'a.pdf',
    doc_groups,
  }) as unknown as CourseDocument

const sentArray = () =>
  new PgDialect().sqlToQuery(execute.mock.calls[0]![0] as SQL).params.at(-1)

describe('addDocumentsToDocGroup', () => {
  beforeEach(() => {
    execute.mockReset().mockResolvedValue([{ success: true }])
  })

  it.each(['', 'https://example.com'])(
    'escapes backslashes and quotes in group names (url: "%s")',
    async (url) => {
      await addDocumentsToDocGroup(
        'CS101',
        doc(['Unit 1\\2', 'ends\\', 'say "hi"', 'plain'], url),
      )
      expect(sentArray()).toBe(
        String.raw`{"Unit 1\\2","ends\\","say \"hi\"","plain"}`,
      )
    },
  )
})

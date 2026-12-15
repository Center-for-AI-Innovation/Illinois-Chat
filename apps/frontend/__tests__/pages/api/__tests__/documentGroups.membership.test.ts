import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hGet: vi.fn(),
  isSuperAdminAsync: vi.fn(),
  verifyTokenAsync: vi.fn(),
  addDocumentsToDocGroup: vi.fn(),
  removeDocGroup: vi.fn(),
  updateDocGroupStatus: vi.fn(),
  fetchDocumentGroups: vi.fn(),
  updateDocGroupsInVectorStore: vi.fn(),
}))

// Real wrapper and real withAuth, over a fake Redis and token verifier. The
// project is public, so the wrapper skips withAuth and the handler must
// resolve the signed-in user itself.
vi.mock('~/utils/redisClient', () => ({
  ensureRedisConnected: async () => ({ hGet: mocks.hGet }),
}))
vi.mock('~/utils/keycloakClient', () => ({
  verifyTokenAsync: mocks.verifyTokenAsync,
}))
vi.mock('~/utils/superAdmins.server', () => ({
  isSuperAdminAsync: mocks.isSuperAdminAsync,
}))
vi.mock('~/db/dbHelpers', () => ({
  addDocumentsToDocGroup: mocks.addDocumentsToDocGroup,
  createDocGroup: vi.fn(),
  DuplicateDocGroupError: class extends Error {},
  fetchDocumentGroups: mocks.fetchDocumentGroups,
  fetchEnabledDocGroups: vi.fn(),
  removeDocGroup: mocks.removeDocGroup,
  updateDocGroupStatus: mocks.updateDocGroupStatus,
}))
vi.mock('~/utils/vectorUtils', () => ({
  updateDocGroupsInVectorStore: mocks.updateDocGroupsInVectorStore,
}))
vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }))

import handler from '~/pages/api/documentGroups'

const meta = {
  is_private: false,
  course_owner: 'owner@x.edu',
  course_admins: ['admin@x.edu'],
}

const doc = { readable_filename: 'f', url: 'http://x', doc_groups: ['g0'] }

const WRITE_ACTIONS: {
  action: string
  body: Record<string, unknown>
  dbCall: () => ReturnType<typeof vi.fn>
}[] = [
  {
    action: 'appendDocGroup',
    body: { doc, docGroup: 'g1' },
    dbCall: () => mocks.addDocumentsToDocGroup,
  },
  {
    action: 'removeDocGroup',
    body: { doc, docGroup: 'g0' },
    dbCall: () => mocks.removeDocGroup,
  },
  {
    action: 'addDocumentsToDocGroup',
    body: { doc, docGroup: 'g1' },
    dbCall: () => mocks.addDocumentsToDocGroup,
  },
  {
    action: 'updateDocGroupStatus',
    body: { docGroup: 'g0', enabled: false },
    dbCall: () => mocks.updateDocGroupStatus,
  },
]

function run(action: string, body: Record<string, unknown>, email?: string) {
  const req: any = {
    method: 'POST',
    body: { action, courseName: 'CS101', ...structuredClone(body) },
    query: {},
    headers: {},
    socket: { remoteAddress: '127.0.0.1' },
    cookies: email ? { access_token: `token-for-${email}` } : {},
  }
  const res: any = {}
  res.status = vi.fn(() => res)
  res.json = vi.fn(() => res)
  res.setHeader = vi.fn()
  return (handler as any)(req, res).then(() => res)
}

describe('documentGroups write actions require owner or admin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hGet.mockResolvedValue(JSON.stringify(meta))
    mocks.isSuperAdminAsync.mockResolvedValue(false)
    mocks.verifyTokenAsync.mockImplementation(async (token: string) => ({
      email: token.replace('token-for-', ''),
    }))
    mocks.addDocumentsToDocGroup.mockResolvedValue(true)
    mocks.updateDocGroupsInVectorStore.mockResolvedValue({
      status: 'completed',
    })
    mocks.fetchDocumentGroups.mockResolvedValue([])
  })

  for (const { action, body, dbCall } of WRITE_ACTIONS) {
    describe(action, () => {
      it('returns 401 with no signed-in user', async () => {
        const res = await run(action, body)
        expect(res.status).toHaveBeenCalledWith(401)
        expect(dbCall()).not.toHaveBeenCalled()
      })

      it('returns 403 for a signed-in non-admin and never touches the DB', async () => {
        const res = await run(action, body, 'student@x.edu')
        expect(res.status).toHaveBeenCalledWith(403)
        expect(dbCall()).not.toHaveBeenCalled()
      })

      it.each([
        ['owner', 'owner@x.edu', false],
        ['admin', 'admin@x.edu', false],
        ['super admin', 'root@x.edu', true],
      ])('returns 200 for the %s', async (_label, email, isSuper) => {
        mocks.isSuperAdminAsync.mockResolvedValue(isSuper)
        const res = await run(action, body, email)
        expect(res.status).toHaveBeenCalledWith(200)
        expect(dbCall()).toHaveBeenCalled()
      })
    })
  }

  it('keeps getDocumentGroups open to anyone on a public project', async () => {
    const res = await run('getDocumentGroups', {})
    expect(res.status).toHaveBeenCalledWith(200)
    expect(mocks.fetchDocumentGroups).toHaveBeenCalled()
  })
})

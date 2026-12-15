import jwt from 'jsonwebtoken'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hGet: vi.fn(),
  isSuperAdminAsync: vi.fn(),
  createDocGroup: vi.fn(),
  verifyTokenAsync: vi.fn(),
  DuplicateDocGroupError: class DuplicateDocGroupError extends Error {},
}))

// The real wrapper and the real withAuth run, backed by a fake Redis and a fake
// token verifier. The project is public, so the wrapper skips withAuth and
// leaves req.user unset; the handler must resolve the user from the cookie.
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
  addDocumentsToDocGroup: vi.fn(),
  createDocGroup: mocks.createDocGroup,
  DuplicateDocGroupError: mocks.DuplicateDocGroupError,
  fetchDocumentGroups: vi.fn(),
  fetchEnabledDocGroups: vi.fn(),
  removeDocGroup: vi.fn(),
  updateDocGroupStatus: vi.fn(),
}))
vi.mock('~/utils/vectorUtils', () => ({
  updateDocGroupsInVectorStore: vi.fn(),
}))
vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }))

import handler from '~/pages/api/documentGroups'

const meta = {
  is_private: false,
  course_owner: 'owner@x.edu',
  course_admins: ['admin@x.edu'],
}

function run(body: Record<string, unknown>, email?: string) {
  const req: any = {
    method: 'POST',
    body: { action: 'createDocGroup', courseName: 'CS101', ...body },
    query: {},
    headers: {},
    cookies: email ? { access_token: `token-for-${email}` } : {},
  }
  const res: any = {}
  res.status = vi.fn(() => res)
  res.json = vi.fn(() => res)
  res.setHeader = vi.fn()
  return (handler as any)(req, res).then(() => res)
}

describe('documentGroups createDocGroup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hGet.mockResolvedValue(JSON.stringify(meta))
    mocks.isSuperAdminAsync.mockResolvedValue(false)
    mocks.verifyTokenAsync.mockImplementation(async (token: string) => {
      if (token === 'bad') throw new jwt.JsonWebTokenError('bad token')
      return { email: token.replace('token-for-', '') }
    })
    mocks.createDocGroup.mockImplementation(
      async (_c: string, name: string) => ({
        id: 1,
        name,
        enabled: true,
        doc_count: 0,
      }),
    )
  })

  it('returns 201 with the new row for the owner', async () => {
    const res = await run({ docGroup: '  Week 1 ' }, 'owner@x.edu')
    expect(mocks.createDocGroup).toHaveBeenCalledWith('CS101', 'Week 1')
    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      docGroup: expect.objectContaining({ name: 'Week 1', doc_count: 0 }),
    })
  })

  it('returns 201 for an admin and for a super admin', async () => {
    expect(
      (await run({ docGroup: 'a' }, 'admin@x.edu')).status,
    ).toHaveBeenCalledWith(201)
    mocks.isSuperAdminAsync.mockResolvedValue(true)
    expect(
      (await run({ docGroup: 'b' }, 'root@x.edu')).status,
    ).toHaveBeenCalledWith(201)
  })

  it('returns 400 for an empty or whitespace name', async () => {
    expect(
      (await run({ docGroup: '   ' }, 'owner@x.edu')).status,
    ).toHaveBeenCalledWith(400)
    expect((await run({}, 'owner@x.edu')).status).toHaveBeenCalledWith(400)
    expect(mocks.createDocGroup).not.toHaveBeenCalled()
  })

  it('returns 401 when the token does not verify', async () => {
    const req: any = {
      method: 'POST',
      body: { action: 'createDocGroup', courseName: 'CS101', docGroup: 'a' },
      query: {},
      headers: {},
      cookies: { access_token: 'bad' },
    }
    const res: any = {}
    res.status = vi.fn(() => res)
    res.json = vi.fn(() => res)
    res.setHeader = vi.fn()
    await (handler as any)(req, res)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(mocks.createDocGroup).not.toHaveBeenCalled()
  })

  it('returns 401 on a public course with no signed-in user', async () => {
    const res = await run({ docGroup: 'a' })
    expect(res.status).toHaveBeenCalledWith(401)
    expect(mocks.createDocGroup).not.toHaveBeenCalled()
  })

  it('returns 403 for a signed-in user who is not owner, admin or super admin', async () => {
    const res = await run({ docGroup: 'a' }, 'student@x.edu')
    expect(res.status).toHaveBeenCalledWith(403)
    expect(mocks.createDocGroup).not.toHaveBeenCalled()
  })

  it('returns 409 when the group already exists (including a case-only difference)', async () => {
    mocks.createDocGroup.mockRejectedValue(
      new mocks.DuplicateDocGroupError('dup'),
    )
    const res = await run({ docGroup: 'mygroup' }, 'owner@x.edu')
    expect(res.status).toHaveBeenCalledWith(409)
  })
})

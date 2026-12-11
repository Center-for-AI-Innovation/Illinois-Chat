import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockReq, createMockRes } from '~/test-utils/nextApi'

const hoisted = vi.hoisted(() => ({
  readCourseMetadata: vi.fn(),
  initializeKeycloakAdmin: vi.fn(),
  find: vi.fn(),
  wrapped: { value: false },
}))

vi.mock('~/server/authorization', () => ({
  withCourseOwnerOrAdminAccess: () => {
    hoisted.wrapped.value = true
    return (h: any) => h
  },
}))
vi.mock('~/pages/api/UIUC-api/getCourseMetadata', () => ({
  readCourseMetadata: hoisted.readCourseMetadata,
}))
vi.mock('~/utils/authHelpers', () => ({
  getKeycloakBaseUrl: () => 'https://kc.example.com/',
}))
vi.mock('~/utils/keycloakClient', () => ({
  initializeKeycloakAdmin: hoisted.initializeKeycloakAdmin,
}))

import handler from '~/pages/api/UIUC-api/getMemberProfiles'

const get = (query: Record<string, string> = { course_name: 'CS101' }) =>
  createMockReq({ method: 'GET', user: { email: 'o@example.com' }, query })

describe('UIUC-api/getMemberProfiles', () => {
  beforeEach(() => {
    hoisted.readCourseMetadata.mockReset()
    hoisted.find.mockReset()
    hoisted.initializeKeycloakAdmin.mockReset()
    hoisted.initializeKeycloakAdmin.mockResolvedValue({
      users: { find: hoisted.find },
    })
  })

  it('is wrapped in the owner/admin/super-admin gate', () => {
    // The gate (401 signed out, 403 for members) is the wrapper's own,
    // tested with it; here we pin that this route uses it.
    expect(hoisted.wrapped.value).toBe(true)
  })

  it('returns 405 for non-GET', async () => {
    const res = createMockRes()
    await handler(createMockReq({ method: 'POST' }) as any, res as any)
    expect(res.status).toHaveBeenCalledWith(405)
  })

  it('returns 400 without course_name', async () => {
    const res = createMockRes()
    await handler(get({}) as any, res as any)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('returns 404 when the chatbot is missing', async () => {
    hoisted.readCourseMetadata.mockResolvedValueOnce(null)
    const res = createMockRes()
    await handler(get() as any, res as any)
    expect(res.status).toHaveBeenCalledWith(404)
  })

  it('returns one profile per approved email, de-duplicated and sorted', async () => {
    hoisted.readCourseMetadata.mockResolvedValueOnce({
      approved_emails_list: ['b@example.com', 'a@example.com', 'b@example.com'],
    })
    hoisted.find.mockImplementation(async ({ email }: { email: string }) =>
      email === 'a@example.com' ? [{ firstName: 'Ann', lastName: 'Lee' }] : [],
    )
    const res = createMockRes()
    await handler(get() as any, res as any)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      profiles: [
        { email: 'a@example.com', display_name: 'Ann Lee', avatar_url: '' },
        { email: 'b@example.com' },
      ],
    })
  })

  it('looks up in batches of ten', async () => {
    const emails = Array.from({ length: 25 }, (_, i) => `u${i}@example.com`)
    hoisted.readCourseMetadata.mockResolvedValueOnce({
      approved_emails_list: emails,
    })
    let inFlight = 0
    let maxInFlight = 0
    hoisted.find.mockImplementation(async () => {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise((r) => setTimeout(r, 1))
      inFlight--
      return []
    })
    const res = createMockRes()
    await handler(get() as any, res as any)
    expect(maxInFlight).toBe(10)
    expect(res.json.mock.calls[0][0].profiles).toHaveLength(25)
  })

  it('falls back to the email when a Keycloak lookup fails', async () => {
    hoisted.readCourseMetadata.mockResolvedValueOnce({
      approved_emails_list: ['a@example.com'],
    })
    hoisted.find.mockRejectedValueOnce(new Error('down'))
    const res = createMockRes()
    await handler(get() as any, res as any)
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      profiles: [{ email: 'a@example.com' }],
    })
  })

  it('returns 500 when Keycloak cannot be reached at all', async () => {
    hoisted.readCourseMetadata.mockResolvedValueOnce({
      approved_emails_list: ['a@example.com'],
    })
    hoisted.initializeKeycloakAdmin.mockRejectedValueOnce(new Error('no'))
    const res = createMockRes()
    await handler(get() as any, res as any)
    expect(res.status).toHaveBeenCalledWith(500)
  })
})

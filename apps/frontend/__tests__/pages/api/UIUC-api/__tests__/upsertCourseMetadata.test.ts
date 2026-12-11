import { describe, expect, it, vi } from 'vitest'
import { createMockReq, createMockRes } from '~/test-utils/nextApi'

const hoisted = vi.hoisted(() => {
  return {
    getCourseMetadata: vi.fn(),
    writeCourseMetadata: vi.fn(async () => undefined),
    encrypt: vi.fn(async () => 'enc'),
    isEncrypted: vi.fn(() => false),
    upsertChatbotTags: vi.fn(async () => undefined),
  }
})

vi.mock('~/server/authorization', () => ({
  withCourseOwnerOrAdminAccess: () => (h: any) => h,
}))

vi.mock('~/pages/api/UIUC-api/getCourseMetadata', () => ({
  readCourseMetadata: hoisted.getCourseMetadata,
}))

vi.mock('~/utils/courseMetadataStore', () => ({
  writeCourseMetadata: hoisted.writeCourseMetadata,
}))

vi.mock('~/utils/superAdmins', () => ({
  superAdmins: ['admin@example.com'],
}))

vi.mock('~/utils/crypto', () => ({
  encrypt: hoisted.encrypt,
  isEncrypted: hoisted.isEncrypted,
}))

vi.mock('~/utils/chatbotTagsRegistry', () => ({
  upsertChatbotTags: hoisted.upsertChatbotTags,
}))

import handler from '~/pages/api/UIUC-api/upsertCourseMetadata'

describe('UIUC-api/upsertCourseMetadata', () => {
  it('returns 400 when courseName is missing', async () => {
    const res = createMockRes()
    await handler(
      createMockReq({ method: 'POST', body: {} }) as any,
      res as any,
    )
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('does not save when the stored metadata cannot be read', async () => {
    hoisted.writeCourseMetadata.mockClear()
    hoisted.getCourseMetadata.mockRejectedValueOnce(new Error('redis down'))
    const res = createMockRes()
    await expect(
      handler(
        createMockReq({
          method: 'POST',
          body: { courseName: 'CS101', courseMetadata: { is_private: true } },
        }) as any,
        res as any,
      ),
    ).rejects.toThrow('redis down')
    expect(hoisted.writeCourseMetadata).not.toHaveBeenCalled()
  })

  it('combines metadata, encrypts key, and writes to redis', async () => {
    hoisted.getCourseMetadata.mockResolvedValueOnce({
      course_admins: [],
      is_private: undefined,
      openai_api_key: 'sk-plain',
    })

    const res = createMockRes()
    await handler(
      createMockReq({
        method: 'POST',
        body: {
          courseName: 'CS101',
          courseMetadata: { course_owner: 'owner@example.com' },
        },
      }) as any,
      res as any,
    )
    expect(res.status).toHaveBeenCalledWith(200)
    expect(hoisted.encrypt).toHaveBeenCalled()
    expect(hoisted.writeCourseMetadata).toHaveBeenCalledWith(
      'CS101',
      expect.objectContaining({ course_owner: 'owner@example.com' }),
    )
  })

  it('registers newly-added tags into the registry and skips tags that already existed on the previous save', async () => {
    hoisted.upsertChatbotTags.mockClear()
    hoisted.getCourseMetadata.mockResolvedValueOnce({
      course_admins: ['admin@example.com'],
      is_private: false,
      tags: [
        { category: 'general', value: 'old-tag' },
        { category: 'organization', value: 'Grainger Engineering' },
      ],
    })

    const res = createMockRes()
    await handler(
      createMockReq({
        method: 'POST',
        body: {
          courseName: 'CS101',
          courseMetadata: {
            course_owner: 'owner@example.com',
            tags: [
              // unchanged
              { category: 'general', value: 'old-tag' },
              { category: 'organization', value: 'Grainger Engineering' },
              // new
              { category: 'general', value: 'new-tag' },
              { category: 'projectType', value: 'Course' },
            ],
          },
        },
      }) as any,
      res as any,
    )

    expect(res.status).toHaveBeenCalledWith(200)
    expect(hoisted.upsertChatbotTags).toHaveBeenCalledTimes(1)
    const registered = hoisted.upsertChatbotTags.mock.calls[0]?.[0]
    expect(registered).toEqual([
      { category: 'general', value: 'new-tag' },
      { category: 'projectType', value: 'Course' },
    ])
  })

  it('does not call the registry when no tags are added', async () => {
    hoisted.upsertChatbotTags.mockClear()
    hoisted.getCourseMetadata.mockResolvedValueOnce({
      course_admins: ['admin@example.com'],
      is_private: false,
      tags: [{ category: 'general', value: 'beta' }],
    })

    const res = createMockRes()
    await handler(
      createMockReq({
        method: 'POST',
        body: {
          courseName: 'CS101',
          courseMetadata: {
            course_owner: 'owner@example.com',
            tags: [{ category: 'general', value: 'beta' }],
          },
        },
      }) as any,
      res as any,
    )

    expect(res.status).toHaveBeenCalledWith(200)
    expect(hoisted.upsertChatbotTags).not.toHaveBeenCalled()
  })

  describe('display_name', () => {
    async function save(display_name: unknown) {
      hoisted.getCourseMetadata.mockResolvedValueOnce({
        course_admins: ['owner@example.com'],
        is_private: false,
        display_name: 'Old Name',
      })
      hoisted.writeCourseMetadata.mockClear()
      const res = createMockRes()
      await handler(
        createMockReq({
          method: 'POST',
          body: { courseName: 'CS101', courseMetadata: { display_name } },
        }) as any,
        res as any,
      )
      return res
    }

    it('saves a normalized display name', async () => {
      const res = await save('  Intro   to CS ')
      expect(res.status).toHaveBeenCalledWith(200)
      expect(hoisted.writeCourseMetadata).toHaveBeenCalledWith(
        'CS101',
        expect.objectContaining({ display_name: 'Intro to CS' }),
      )
    })

    it('clears it when empty', async () => {
      const res = await save('   ')
      expect(res.status).toHaveBeenCalledWith(200)
      expect(hoisted.writeCourseMetadata).toHaveBeenCalledWith(
        'CS101',
        expect.objectContaining({ display_name: null }),
      )
    })

    it('rejects names that are too long or not strings', async () => {
      const tooLong = await save('a'.repeat(81))
      expect(tooLong.status).toHaveBeenCalledWith(400)
      const notString = await save(42)
      expect(notString.status).toHaveBeenCalledWith(400)
      expect(hoisted.writeCourseMetadata).not.toHaveBeenCalled()
    })

    it('leaves an existing display name alone when the field is absent', async () => {
      hoisted.getCourseMetadata.mockResolvedValueOnce({
        course_admins: ['owner@example.com'],
        is_private: false,
        display_name: 'Keep Me',
      })
      hoisted.writeCourseMetadata.mockClear()
      const res = createMockRes()
      await handler(
        createMockReq({
          method: 'POST',
          body: {
            courseName: 'CS101',
            courseMetadata: { project_description: 'x' },
          },
        }) as any,
        res as any,
      )
      expect(res.status).toHaveBeenCalledWith(200)
      expect(hoisted.writeCourseMetadata).toHaveBeenCalledWith(
        'CS101',
        expect.objectContaining({ display_name: 'Keep Me' }),
      )
    })
  })
})

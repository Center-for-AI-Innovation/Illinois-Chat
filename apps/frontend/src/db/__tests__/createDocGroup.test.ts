import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  existing: [] as unknown[],
  insertError: null as unknown,
  inserted: vi.fn(),
}))

vi.mock('~/utils/connectionManager', () => ({
  connectionManager: {
    getDocumentsDb: async () => ({
      select: () => ({
        from: () => ({ where: () => ({ limit: async () => state.existing }) }),
      }),
      insert: () => ({
        values: (v: unknown) => {
          state.inserted(v)
          return {
            returning: async () => {
              if (state.insertError) throw state.insertError
              return [
                { id: 7, name: (v as any).name, enabled: true, doc_count: 0 },
              ]
            },
          }
        },
      }),
    }),
  },
}))

import { createDocGroup, DuplicateDocGroupError } from '../dbHelpers'

describe('createDocGroup', () => {
  beforeEach(() => {
    state.existing = []
    state.insertError = null
    state.inserted.mockClear()
  })

  it('inserts an enabled, empty group and returns the row', async () => {
    const row = await createDocGroup('CS101', 'Week 1')
    expect(state.inserted).toHaveBeenCalledWith({
      name: 'Week 1',
      course_name: 'CS101',
      enabled: true,
      doc_count: 0,
    })
    expect(row).toMatchObject({ name: 'Week 1', doc_count: 0 })
  })

  it('throws the duplicate error without inserting when a case-insensitive match exists', async () => {
    state.existing = [{ id: 1 }]
    await expect(createDocGroup('CS101', 'week 1')).rejects.toBeInstanceOf(
      DuplicateDocGroupError,
    )
    expect(state.inserted).not.toHaveBeenCalled()
  })

  it('maps a unique-index violation to the same duplicate error', async () => {
    state.insertError = { code: '23505' }
    await expect(createDocGroup('CS101', 'Week 1')).rejects.toBeInstanceOf(
      DuplicateDocGroupError,
    )
  })
})

import { describe, expect, it } from 'vitest'
import {
  normalizeEmailList,
  parseEmailListText,
  planCourseAdminCleanup,
} from '~/utils/superAdminCourseAdminCleanup'

const strip = new Set(['super@x.edu', 'former@x.edu'])

describe('normalizeEmailList', () => {
  it('lowercases, trims, drops blanks and dedupes', () => {
    expect(normalizeEmailList([' A@x.edu ', 'a@x.edu', '', 'b@x.edu'])).toEqual(
      ['a@x.edu', 'b@x.edu'],
    )
  })
})

describe('parseEmailListText', () => {
  it('accepts commas, newlines and comment lines', () => {
    const text = '# current\nSuper@x.edu, a@x.edu\n\n# former\nformer@x.edu\n'
    expect(parseEmailListText(text)).toEqual([
      'super@x.edu',
      'a@x.edu',
      'former@x.edu',
    ])
  })
})

describe('planCourseAdminCleanup', () => {
  it('removes listed emails case-insensitively and keeps the rest as stored', () => {
    const plan = planCourseAdminCleanup(
      'CS101',
      {
        course_owner: 'owner@x.edu',
        course_admins: ['TA@x.edu', 'SUPER@x.edu', 'former@x.edu'],
      },
      strip,
    )
    expect(plan).toEqual({
      status: 'update',
      courseName: 'CS101',
      before: ['TA@x.edu', 'SUPER@x.edu', 'former@x.edu'],
      after: ['TA@x.edu'],
      removed: ['SUPER@x.edu', 'former@x.edu'],
      ownerIsStrippedEmail: false,
    })
  })

  it('allows an empty admin list when the project still has an owner', () => {
    const plan = planCourseAdminCleanup(
      'CS101',
      { course_owner: 'owner@x.edu', course_admins: ['super@x.edu'] },
      strip,
    )
    expect(plan).toMatchObject({ status: 'update', after: [] })
  })

  it('skips a project that would be left with no owner and no admin', () => {
    const plan = planCourseAdminCleanup(
      'Orphan',
      { course_owner: '  ', course_admins: ['super@x.edu'] },
      strip,
    )
    expect(plan).toEqual({
      status: 'skip-no-remaining-admin',
      courseName: 'Orphan',
      before: ['super@x.edu'],
      removed: ['super@x.edu'],
    })
  })

  it('still updates an ownerless project when another admin remains', () => {
    const plan = planCourseAdminCleanup(
      'NoOwner',
      { course_admins: ['super@x.edu', 'ta@x.edu'] },
      strip,
    )
    expect(plan).toMatchObject({ status: 'update', after: ['ta@x.edu'] })
  })

  it('flags, but does not change, an owner who is on the strip list', () => {
    const plan = planCourseAdminCleanup(
      'CS101',
      { course_owner: 'Super@x.edu', course_admins: ['super@x.edu'] },
      strip,
    )
    expect(plan).toMatchObject({
      status: 'update',
      after: [],
      ownerIsStrippedEmail: true,
    })
  })

  it('reports nothing to do when no listed email is present', () => {
    expect(
      planCourseAdminCleanup(
        'CS101',
        { course_owner: 'o@x.edu', course_admins: ['ta@x.edu'] },
        strip,
      ),
    ).toEqual({ status: 'unchanged', courseName: 'CS101' })
    expect(
      planCourseAdminCleanup('CS101', { course_owner: 'o@x.edu' }, strip),
    ).toEqual({ status: 'unchanged', courseName: 'CS101' })
  })

  it('marks non-object metadata and non-array admins as invalid', () => {
    expect(planCourseAdminCleanup('A', null, strip)).toMatchObject({
      status: 'invalid',
    })
    expect(planCourseAdminCleanup('B', ['x'], strip)).toMatchObject({
      status: 'invalid',
    })
    expect(
      planCourseAdminCleanup('C', { course_admins: 'super@x.edu' }, strip),
    ).toMatchObject({ status: 'invalid' })
  })
})

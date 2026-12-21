import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'

import { useAccessListDraft } from '../useAccessListDraft'

const base = {
  owner: 'owner@illinois.edu',
  members: ['m1@illinois.edu', 'm2@gmail.com'],
  admins: ['a1@illinois.edu', 'sa@illinois.edu'],
  superAdmins: ['sa@illinois.edu'],
}
const setup = (over = {}) =>
  renderHook(() => useAccessListDraft({ ...base, ...over }))

const emails = (rows: { email: string }[]) => rows.map((r) => r.email)

describe('useAccessListDraft', () => {
  it('lists the owner first in Admins and hides super admins', () => {
    const { result } = setup()
    expect(emails(result.current.rows('admins'))).toEqual([
      'owner@illinois.edu',
      'a1@illinois.edu',
    ])
    expect(result.current.rows('admins')[0]!.isOwner).toBe(true)
  })

  it('hides the owner and admins from Members without touching stored data', () => {
    const { result } = setup({
      members: ['m1@illinois.edu', 'owner@illinois.edu', 'a1@illinois.edu'],
    })
    expect(emails(result.current.rows('members'))).toEqual(['m1@illinois.edu'])
    expect(result.current.payload).toEqual({})
  })

  it('has nothing pending at first', () => {
    const { result } = setup()
    expect(result.current.isDirty).toBe(false)
    expect(result.current.changeCount('members')).toBe(0)
  })

  it('adds a valid email as New and sends only that field', () => {
    const { result } = setup()
    let r!: ReturnType<typeof result.current.add>
    act(() => {
      r = result.current.add('members', ' New@Illinois.edu ')
    })
    expect(r.added).toEqual(['new@illinois.edu'])
    expect(result.current.rows('members').at(-1)).toMatchObject({
      email: 'new@illinois.edu',
      isNew: true,
    })
    expect(result.current.changeCount('members')).toBe(1)
    expect(result.current.payload).toEqual({
      approved_emails_list: [
        'm1@illinois.edu',
        'm2@gmail.com',
        'new@illinois.edu',
      ],
    })
  })

  it('rejects malformed emails', () => {
    const { result } = setup()
    let r!: ReturnType<typeof result.current.add>
    act(() => {
      r = result.current.add('members', 'nope')
    })
    expect(r.rejected).toEqual([
      { input: 'nope', email: 'nope', reason: 'invalid' },
    ])
    expect(result.current.isDirty).toBe(false)
  })

  it('accepts any domain and keeps existing rows removable', () => {
    const { result } = setup()
    let r!: ReturnType<typeof result.current.add>
    act(() => {
      r = result.current.add('members', 'x@gmail.com')
    })
    expect(r.added).toEqual(['x@gmail.com'])
    expect(emails(result.current.rows('members'))).toContain('m2@gmail.com')
    act(() => result.current.remove('members', 'm2@gmail.com'))
    expect(result.current.payload.approved_emails_list).toEqual([
      'm1@illinois.edu',
      'x@gmail.com',
    ])
  })

  it('highlights someone who is already a member', () => {
    const { result } = setup()
    let r!: ReturnType<typeof result.current.add>
    act(() => {
      r = result.current.add('members', 'M1@illinois.edu')
    })
    expect(r.rejected[0]!.reason).toBe('already-member')
    expect(r.highlight).toEqual({ kind: 'members', email: 'm1@illinois.edu' })
  })

  it('highlights an admin typed into Members or Admins, including super admins and the owner', () => {
    const { result } = setup()
    for (const [kind, email] of [
      ['members', 'a1@illinois.edu'],
      ['admins', 'a1@illinois.edu'],
      ['admins', 'sa@illinois.edu'],
      ['members', 'owner@illinois.edu'],
    ] as const) {
      let r!: ReturnType<typeof result.current.add>
      act(() => {
        r = result.current.add(kind, email)
      })
      expect(r.rejected[0]!.reason).toBe('already-admin')
      expect(r.highlight?.kind).toBe('admins')
    }
  })

  it('offers "Make admin" for a member and moves them on promote', () => {
    const { result } = setup()
    let r!: ReturnType<typeof result.current.add>
    act(() => {
      r = result.current.add('admins', 'm1@illinois.edu')
    })
    expect(r.promotable).toEqual(['m1@illinois.edu'])
    expect(result.current.isDirty).toBe(false)

    act(() => result.current.promote('m1@illinois.edu'))
    expect(emails(result.current.rows('members'))).toEqual(['m2@gmail.com'])
    expect(result.current.rows('admins').at(-1)).toMatchObject({
      email: 'm1@illinois.edu',
      isNew: true,
    })
    expect(result.current.payload).toEqual({
      approved_emails_list: ['m2@gmail.com'],
      course_admins: ['a1@illinois.edu', 'sa@illinois.edu', 'm1@illinois.edu'],
    })
  })

  it('keeps stored super admins in course_admins when saving', () => {
    const { result } = setup()
    act(() => {
      result.current.add('admins', 'b@illinois.edu')
    })
    expect(result.current.payload.course_admins).toContain('sa@illinois.edu')
  })

  it('handles a pasted list: valid ones are added, invalid ones are reported', () => {
    const { result } = setup()
    let r!: ReturnType<typeof result.current.add>
    act(() => {
      r = result.current.add(
        'members',
        'a@illinois.edu, bad;\nb@illinois.edu c@gmail.com',
      )
    })
    expect(r.added).toEqual(['a@illinois.edu', 'b@illinois.edu', 'c@gmail.com'])
    expect(r.rejected.map((f) => [f.input, f.reason])).toEqual([
      ['bad', 'invalid'],
    ])
    expect(result.current.changeCount('members')).toBe(3)
  })

  it('removes a saved person (Undo restores) and drops a new one outright', () => {
    const { result } = setup()
    act(() => result.current.remove('members', 'm1@illinois.edu'))
    expect(
      result.current.rows('members').find((r) => r.email === 'm1@illinois.edu'),
    ).toMatchObject({ isRemoved: true })
    expect(result.current.changeCount('members')).toBe(1)

    act(() => result.current.undo('members', 'm1@illinois.edu'))
    expect(result.current.isDirty).toBe(false)

    act(() => {
      result.current.add('members', 'n@illinois.edu')
    })
    act(() => result.current.remove('members', 'n@illinois.edu'))
    expect(result.current.isDirty).toBe(false)
  })

  it('typing someone marked for removal takes the removal back', () => {
    const { result } = setup()
    act(() => result.current.remove('members', 'm1@illinois.edu'))
    act(() => {
      result.current.add('members', 'm1@illinois.edu')
    })
    expect(result.current.isDirty).toBe(false)
  })

  it('never removes the owner', () => {
    const { result } = setup()
    act(() => result.current.remove('admins', 'owner@illinois.edu'))
    expect(result.current.isDirty).toBe(false)
  })

  it('reset clears everything', () => {
    const { result } = setup()
    act(() => {
      result.current.add('members', 'n@illinois.edu')
      result.current.remove('admins', 'a1@illinois.edu')
    })
    expect(result.current.isDirty).toBe(true)
    act(() => result.current.reset())
    expect(result.current.isDirty).toBe(false)
  })

  it('payloadFor sends one list, and a promotion with the admin save', () => {
    const { result } = setup()
    act(() => {
      result.current.add('members', 'n@illinois.edu')
      result.current.promote('m1@illinois.edu')
    })
    expect(result.current.payloadFor('members')).toEqual({
      approved_emails_list: [
        'm1@illinois.edu',
        'm2@gmail.com',
        'n@illinois.edu',
      ],
    })
    expect(result.current.payloadFor('admins')).toEqual({
      course_admins: ['a1@illinois.edu', 'sa@illinois.edu', 'm1@illinois.edu'],
      approved_emails_list: ['m2@gmail.com'],
    })
  })

  it('promoting an unsaved member leaves nothing pending in Members', () => {
    const { result } = setup()
    act(() => {
      result.current.add('members', 'n@illinois.edu')
    })
    act(() => result.current.promote('n@illinois.edu'))
    expect(result.current.payloadFor('members')).toEqual({})
    expect(result.current.changeCount('members')).toBe(0)

    act(() => result.current.reset('admins'))
    expect(result.current.isDirty).toBe(false)
    expect(result.current.changeCount('members')).toBe(0)
  })

  it('reset(kind) keeps the other list pending', () => {
    const { result } = setup()
    act(() => {
      result.current.add('members', 'n@illinois.edu')
      result.current.remove('admins', 'a1@illinois.edu')
    })
    act(() => result.current.reset('admins'))
    expect(result.current.changeCount('admins')).toBe(0)
    expect(result.current.changeCount('members')).toBe(1)
  })
})

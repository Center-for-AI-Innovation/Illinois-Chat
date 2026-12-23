import { useCallback, useMemo, useState } from 'react'

import {
  type AddFailure,
  type AddResult,
  type ListKind,
  type ListsPayload,
  type PersonRow,
} from './access-and-sharing.types'

const EMAIL_RE = /^[^\s@,;<>"'()]+@[^\s@,;<>"'()]+\.[^\s@,;<>"'()]*[a-z0-9]$/

const norm = (s: string) => s.trim().toLowerCase()

/** Splits typed or pasted text into tokens (commas, semicolons, whitespace). */
export function splitEmails(text: string): string[] {
  const bare = text.replace(/[^<>,;]*<([^<>]+)>/g, ' $1 ')
  return bare.split(/[\s,;]+/).filter(Boolean)
}

interface Options {
  owner: string
  /** `approved_emails_list` as stored. */
  members: readonly string[]
  /** `course_admins` as stored. */
  admins: readonly string[]
  /** Platform super admins: they have access anyway and are never listed. */
  superAdmins?: readonly string[]
}

const toSet = (xs: Iterable<string>) => new Set(Array.from(xs, norm))
const uniq = (xs: readonly string[]) => Array.from(new Set(xs))
const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x))

/**
 * Pending adds and removes for the Members and Admins lists. Nothing is saved
 * here: `payloadFor(kind)` is what that card's Update sends, with only the
 * fields that changed; `payload` holds every pending change.
 */
export function useAccessListDraft({
  owner,
  members,
  admins,
  superAdmins = [],
}: Options) {
  // Users added this session, by list kind.
  const [added, setAdded] = useState<Record<ListKind, string[]>>({
    members: [],
    admins: [],
  })
  // Users removed this session, by list kind.
  const [removed, setRemoved] = useState<Record<ListKind, string[]>>({
    members: [],
    admins: [],
  })
  // Members made admin in this session; they leave the members list on save.
  const [promoted, setPromoted] = useState<string[]>([])

  const ownerKey = norm(owner)
  const superSet = useMemo(() => toSet(superAdmins), [superAdmins])

  const savedMembers = useMemo(() => members.map(norm), [members])
  const savedAdmins = useMemo(() => admins.map(norm), [admins])

  // What Update would store.
  const finalAdmins = useMemo(() => {
    const drop = toSet(removed.admins)
    return Array.from(
      new Set([...savedAdmins.filter((e) => !drop.has(e)), ...added.admins]),
    )
  }, [savedAdmins, added.admins, removed.admins])

  const finalMembers = useMemo(() => {
    const drop = toSet([...removed.members, ...promoted])
    return Array.from(
      new Set([
        ...savedMembers.filter((e) => !drop.has(e)),
        ...added.members.filter((e) => !drop.has(e)),
      ]),
    )
  }, [savedMembers, added.members, removed.members, promoted])

  const isAdmin = useCallback(
    (e: string) => e === ownerKey || superSet.has(e) || finalAdmins.includes(e),
    [ownerKey, superSet, finalAdmins],
  )

  const rows = useCallback(
    (kind: ListKind): PersonRow[] => {
      const newSet = toSet(added[kind])
      const goneSet = toSet(removed[kind])
      if (kind === 'admins') {
        const stored = savedAdmins.filter(
          (e) => e !== ownerKey && !superSet.has(e),
        )
        const list = Array.from(new Set([...stored, ...added.admins]))
        return [
          { email: ownerKey, isOwner: true, isNew: false, isRemoved: false },
          ...list
            .filter((e) => e !== ownerKey && !superSet.has(e))
            .map((email) => ({
              email,
              isOwner: false,
              isNew: newSet.has(email) && !savedAdmins.includes(email),
              isRemoved: goneSet.has(email),
            })),
        ].filter((r) => r.email)
      }
      const adminSet = new Set(finalAdmins)
      const list = Array.from(new Set([...savedMembers, ...added.members]))
      return list
        .filter(
          (e) =>
            e !== ownerKey &&
            !adminSet.has(e) &&
            !superSet.has(e) &&
            !promoted.includes(e),
        )
        .map((email) => ({
          email,
          isOwner: false,
          isNew: newSet.has(email) && !savedMembers.includes(email),
          isRemoved: goneSet.has(email),
        }))
    },
    [
      added,
      removed,
      savedAdmins,
      savedMembers,
      finalAdmins,
      ownerKey,
      superSet,
      promoted,
    ],
  )

  const add = useCallback(
    (kind: ListKind, text: string): AddResult => {
      const result: AddResult = { added: [], rejected: [], promotable: [] }
      const toAdd: string[] = []
      const nextRemoved: Record<ListKind, string[]> = {
        members: [...removed.members],
        admins: [...removed.admins],
      }

      for (const token of splitEmails(text)) {
        const email = norm(token)
        const fail = (reason: AddFailure['reason']) =>
          result.rejected.push({ input: token, email, reason })

        if (!EMAIL_RE.test(email)) {
          fail('invalid')
          continue
        }
        if (toAdd.includes(email)) continue

        // Typing someone marked for removal takes the removal back.
        const savedInKind = kind === 'admins' ? savedAdmins : savedMembers
        if (savedInKind.includes(email) && nextRemoved[kind].includes(email)) {
          nextRemoved[kind] = nextRemoved[kind].filter((e) => e !== email)
          result.added.push(email)
          continue
        }

        if (isAdmin(email)) {
          fail('already-admin')
          result.highlight = { kind: 'admins', email }
          continue
        }
        if (kind === 'members' && finalMembers.includes(email)) {
          fail('already-member')
          result.highlight = { kind: 'members', email }
          continue
        }
        if (kind === 'admins' && finalMembers.includes(email)) {
          result.promotable.push(email)
          continue
        }
        toAdd.push(email)
      }

      result.added.push(...toAdd)
      setRemoved(nextRemoved)
      if (toAdd.length)
        setAdded((a) => ({
          ...a,
          [kind]: Array.from(new Set([...a[kind], ...toAdd])),
        }))
      return result
    },
    [
      finalMembers,
      isAdmin,
      removed.admins,
      removed.members,
      savedAdmins,
      savedMembers,
    ],
  )

  /** Confirms a "Make admin" prompt: the person leaves members on save. */
  const promote = useCallback((email: string) => {
    const e = norm(email)
    setPromoted((p) => (p.includes(e) ? p : [...p, e]))
    // An unsaved member moves to Admins outright, so no Members save picks them up.
    setAdded((a) => ({
      members: a.members.filter((x) => x !== e),
      admins: a.admins.includes(e) ? a.admins : [...a.admins, e],
    }))
  }, [])

  const remove = useCallback(
    (kind: ListKind, email: string) => {
      const e = norm(email)
      if (e === ownerKey) return
      // A person added this session is simply dropped.
      const isSaved = (kind === 'admins' ? savedAdmins : savedMembers).includes(
        e,
      )
      if (!isSaved) {
        setAdded((a) => ({ ...a, [kind]: a[kind].filter((x) => x !== e) }))
        if (kind === 'admins') setPromoted((p) => p.filter((x) => x !== e))
        return
      }
      setRemoved((r) => ({
        ...r,
        [kind]: r[kind].includes(e) ? r[kind] : [...r[kind], e],
      }))
    },
    [ownerKey, savedAdmins, savedMembers],
  )

  const undo = useCallback((kind: ListKind, email: string) => {
    const e = norm(email)
    setRemoved((r) => ({ ...r, [kind]: r[kind].filter((x) => x !== e) }))
  }, [])

  /** Clears one list's pending changes, or all of them. */
  const reset = useCallback((kind?: ListKind) => {
    const clear = (r: Record<ListKind, string[]>) =>
      kind ? { ...r, [kind]: [] } : { members: [], admins: [] }
    setAdded(clear)
    setRemoved(clear)
    if (kind !== 'members') setPromoted([])
  }, [])

  const changeCount = useCallback(
    (kind: ListKind) => {
      if (kind === 'admins') return added.admins.length + removed.admins.length
      // Promotions count on the admin side.
      return (
        added.members.filter((e) => !promoted.includes(e)).length +
        removed.members.length
      )
    },
    [added, removed, promoted],
  )

  /** Only the fields that changed. Empty when nothing is pending. */
  const payload = useMemo((): ListsPayload => {
    const out: ListsPayload = {}
    if (!sameSet(finalMembers, uniq(savedMembers)))
      out.approved_emails_list = finalMembers
    if (!sameSet(finalAdmins, uniq(savedAdmins)))
      out.course_admins = finalAdmins
    return out
  }, [finalAdmins, finalMembers, savedAdmins, savedMembers])

  /** What one card's Update sends: that list's changes only. */
  const payloadFor = useCallback(
    (kind: ListKind): ListsPayload => {
      const stored = uniq(savedMembers)
      if (kind === 'members') {
        const drop = toSet(removed.members)
        const next = uniq(
          [...savedMembers, ...added.members].filter((e) => !drop.has(e)),
        )
        return sameSet(next, stored) ? {} : { approved_emails_list: next }
      }
      const out: ListsPayload = {}
      if (!sameSet(finalAdmins, uniq(savedAdmins)))
        out.course_admins = finalAdmins
      // Promoted people leave Members with the admin save.
      const drop = toSet(promoted)
      const next = stored.filter((e) => !drop.has(e))
      if (!sameSet(next, stored)) out.approved_emails_list = next
      return out
    },
    [
      added.members,
      removed.members,
      promoted,
      finalAdmins,
      savedAdmins,
      savedMembers,
    ],
  )

  const isDirty = Object.keys(payload).length > 0

  return {
    rows,
    add,
    promote,
    remove,
    undo,
    reset,
    changeCount,
    payload,
    payloadFor,
    isDirty,
    finalAdmins,
  }
}

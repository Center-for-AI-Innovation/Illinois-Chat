// Planning logic for the one-time cleanup that strips super-admin emails out of
// each project's stored `course_admins` (see
// scripts/removeSuperAdminsFromCourseAdmins.ts). Kept pure so it can be tested
// without Redis or Postgres.
//
// Super admins used to be written into every project's `course_admins`. Their
// access now comes from a live allowlist check, so the stored entries are a
// stale snapshot that keeps granting access to people removed from the list.

/** Lowercase, trim, drop blanks, dedupe. */
export function normalizeEmailList(emails: Iterable<string>): string[] {
  const out = new Set<string>()
  for (const raw of emails) {
    const email = raw.trim().toLowerCase()
    if (email) out.add(email)
  }
  return [...out]
}

/** Split a comma- or newline-separated list; `#` starts a comment line. */
export function parseEmailListText(text: string): string[] {
  return normalizeEmailList(
    text
      .split('\n')
      .filter((line) => !line.trim().startsWith('#'))
      .flatMap((line) => line.split(',')),
  )
}

export type CourseAdminCleanupPlan =
  | {
      status: 'unchanged'
      courseName: string
    }
  | {
      status: 'update'
      courseName: string
      before: string[]
      after: string[]
      removed: string[]
      /** The owner is also on the strip list. Ownership is left alone. */
      ownerIsStrippedEmail: boolean
    }
  | {
      /** Stripping would leave the project with no owner and no admin. */
      status: 'skip-no-remaining-admin'
      courseName: string
      before: string[]
      removed: string[]
    }
  | {
      status: 'invalid'
      courseName: string
      reason: string
    }

/**
 * Decide what the cleanup would do to one project. `emailsToStrip` must
 * already be normalized (lowercase). Matching is case-insensitive; kept
 * entries are preserved exactly as stored.
 */
export function planCourseAdminCleanup(
  courseName: string,
  metadata: unknown,
  emailsToStrip: ReadonlySet<string>,
): CourseAdminCleanupPlan {
  if (
    typeof metadata !== 'object' ||
    metadata === null ||
    Array.isArray(metadata)
  ) {
    return { status: 'invalid', courseName, reason: 'not a JSON object' }
  }
  const record = metadata as Record<string, unknown>
  const admins = record.course_admins
  if (admins === undefined || admins === null) {
    return { status: 'unchanged', courseName }
  }
  if (!Array.isArray(admins)) {
    return {
      status: 'invalid',
      courseName,
      reason: 'course_admins is not an array',
    }
  }

  const before = admins.filter((a): a is string => typeof a === 'string')
  const isStripped = (email: string) =>
    emailsToStrip.has(email.trim().toLowerCase())
  const removed = before.filter(isStripped)
  if (removed.length === 0) {
    return { status: 'unchanged', courseName }
  }
  // Filter the stored array itself so any unexpected entry is kept as is.
  const after = (admins as unknown[]).filter(
    (a) => typeof a !== 'string' || !isStripped(a),
  ) as string[]

  const owner =
    typeof record.course_owner === 'string' ? record.course_owner.trim() : ''
  if (!owner && after.length === 0) {
    return { status: 'skip-no-remaining-admin', courseName, before, removed }
  }

  return {
    status: 'update',
    courseName,
    before,
    after,
    removed,
    ownerIsStrippedEmail: Boolean(owner) && isStripped(owner),
  }
}

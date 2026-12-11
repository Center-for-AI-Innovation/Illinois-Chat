export type ListKind = 'members' | 'admins'

export type AddFailureReason =
  | 'invalid'
  | 'domain'
  | 'already-member'
  | 'already-admin'

export interface AddFailure {
  /** The text as typed, so it can stay in the input. */
  input: string
  email: string
  reason: AddFailureReason
}

export interface AddResult {
  /** Emails added to the pending changes. */
  added: string[]
  /** Tokens that were not added, each with the reason. */
  rejected: AddFailure[]
  /** A member added to the admin list: the UI asks "Make admin". */
  promotable: string[]
  /** Row to highlight (the person is already listed). */
  highlight?: { kind: ListKind; email: string }
}

export interface PersonRow {
  email: string
  isOwner: boolean
  /** Added in this session, not saved yet. */
  isNew: boolean
  /** Marked for removal, not saved yet. */
  isRemoved: boolean
}

export interface ListsPayload {
  approved_emails_list?: string[]
  course_admins?: string[]
}

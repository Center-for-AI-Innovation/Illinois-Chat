export interface DraftState {
  isDirty: boolean
  /** How many individual edits the draft holds (shown in the leave dialog). */
  changeCount: number
}

export type ReportDraft = (cardTitle: string, state: DraftState) => void

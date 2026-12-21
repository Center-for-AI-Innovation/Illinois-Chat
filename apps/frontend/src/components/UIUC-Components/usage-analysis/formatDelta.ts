export type DeltaTone = 'up' | 'down' | 'same'

export interface Delta {
  tone: DeltaTone
  text: string
}

/**
 * Compares a count with the previous period of equal length.
 * Returns null (hide the line) when there is nothing to compare with.
 */
export function formatDelta(
  current: number,
  previous: number | null | undefined,
  period: string | null,
): Delta | null {
  if (previous == null || period == null) return null

  if (current === previous) {
    return { tone: 'same', text: `No change from the previous ${period}` }
  }
  if (previous === 0) {
    return { tone: 'up', text: `↑ Up from 0 in the previous ${period}` }
  }

  const change = ((current - previous) / previous) * 100
  const rounded = Math.round(Math.abs(change))
  const amount = rounded === 0 ? '<1%' : `${rounded}%`
  return change > 0
    ? { tone: 'up', text: `↑ ${amount} vs. previous ${period}` }
    : { tone: 'down', text: `↓ ${amount} vs. previous ${period}` }
}

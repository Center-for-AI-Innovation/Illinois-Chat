export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const

export type HeatLevel = 0 | 1 | 2 | 3 | 4

/** Opacity of chart-1 per level; level 0 is the muted "no conversations" cell. */
export const HEAT_OPACITY: Record<HeatLevel, number> = {
  0: 0,
  1: 0.25,
  2: 0.45,
  3: 0.7,
  4: 1,
}

/** Maps a cell count to one of five steps relative to the busiest cell. */
export function quantizeHeat(count: number, max: number): HeatLevel {
  if (count <= 0 || max <= 0) return 0
  const ratio = count / max
  if (ratio <= 0.25) return 1
  if (ratio <= 0.5) return 2
  if (ratio <= 0.75) return 3
  return 4
}

export function heatmapMax(
  heatmap: Record<string, Record<string, number>>,
): number {
  let max = 0
  for (const hours of Object.values(heatmap)) {
    for (const count of Object.values(hours)) max = Math.max(max, count)
  }
  return max
}

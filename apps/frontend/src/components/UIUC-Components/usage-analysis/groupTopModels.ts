import { type ModelUsage } from '~/hooks/queries/useFetchModelUsage'

export interface ModelRow {
  name: string
  count: number
  percentage: number
}

export const MAX_MODEL_ROWS = 5

/**
 * At most 5 rows: the top 4 models by count, with the rest folded into
 * "Other". Up to 5 models are shown as they are.
 */
export function groupTopModels(models: ModelUsage[] | undefined): ModelRow[] {
  if (!models || models.length === 0) return []
  const sorted = [...models].sort((a, b) => b.count - a.count)
  const toRow = (m: ModelUsage): ModelRow => ({
    name: m.model_name,
    count: m.count,
    percentage: m.percentage,
  })
  if (sorted.length <= MAX_MODEL_ROWS) return sorted.map(toRow)

  const top = sorted.slice(0, MAX_MODEL_ROWS - 1).map(toRow)
  const rest = sorted.slice(MAX_MODEL_ROWS - 1)
  return [
    ...top,
    {
      name: 'Other',
      count: rest.reduce((sum, m) => sum + m.count, 0),
      percentage: rest.reduce((sum, m) => sum + m.percentage, 0),
    },
  ]
}

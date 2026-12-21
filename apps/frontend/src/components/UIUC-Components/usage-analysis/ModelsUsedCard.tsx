import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/shadcn/ui/card'
import { type ModelUsage } from '~/hooks/queries/useFetchModelUsage'
import { groupTopModels } from './groupTopModels'

const formatPercent = (value: number) =>
  `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })}%`

export function ModelsUsedCard({
  models,
}: {
  models: ModelUsage[] | undefined
}) {
  const rows = groupTopModels(models)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Models used</CardTitle>
        <CardDescription>Share of conversations by model.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {rows.length === 0 && (
          <p className="text-sm text-(--foreground-subtle)">
            No model data yet.
          </p>
        )}
        {rows.map((row, index) => (
          <div key={row.name} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate" title={row.name}>
                {row.name}
              </span>
              <span className="shrink-0 font-medium">
                {formatPercent(row.percentage)}
              </span>
            </div>
            <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
              <div
                data-testid={`model-bar-${index}`}
                data-chart={index + 1}
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.max(0, row.percentage))}%`,
                  backgroundColor: `var(--chart-${index + 1})`,
                }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

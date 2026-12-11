'use client'

import { Fragment } from 'react'
import { IconX } from '@tabler/icons-react'

import { Badge } from '@/components/shadcn/ui/badge'
import { Button } from '@/components/shadcn/ui/button'
import {
  type ProjectFilesFilterKey,
  type ProjectFilesFilters,
} from '~/hooks/queries/projectFilesQuery'

export const FILTER_LABELS: Record<ProjectFilesFilterKey, string> = {
  readable_filename: 'File Name',
  url: 'URL',
  base_url: 'Starting URL',
}

/**
 * The "Filtering by" row: one chip per active filter, joined by "AND", each
 * removable, plus Clear all. Renders nothing when no filter is set.
 */
export function ProjectFilesFilterChips({
  filters,
  onRemove,
  onClearAll,
}: {
  filters: ProjectFilesFilters
  onRemove: (key: ProjectFilesFilterKey) => void
  onClearAll: () => void
}) {
  const active = (Object.keys(FILTER_LABELS) as ProjectFilesFilterKey[]).filter(
    (key) => (filters[key] ?? '') !== '',
  )
  if (active.length === 0) return null

  return (
    <div
      className="flex flex-wrap items-center gap-2 text-sm"
      data-testid="filtering-by"
    >
      <span className="text-muted-foreground">Filtering by:</span>
      {active.map((key, index) => (
        <Fragment key={key}>
          {index > 0 && (
            <span className="text-muted-foreground text-xs font-medium">
              AND
            </span>
          )}
          <Badge
            variant="outline"
            className="bg-muted/50 h-7 gap-1.5 rounded-md pr-1.5 pl-2.5 text-xs font-normal"
          >
            <span>
              {FILTER_LABELS[key]} contains “{filters[key]}”
            </span>
            <button
              type="button"
              aria-label={`Remove ${FILTER_LABELS[key]} filter`}
              onClick={() => onRemove(key)}
              className="hover:bg-muted rounded-full p-0.5"
            >
              <IconX size={12} aria-hidden="true" />
            </button>
          </Badge>
        </Fragment>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={onClearAll}
      >
        Clear all
      </Button>
    </div>
  )
}

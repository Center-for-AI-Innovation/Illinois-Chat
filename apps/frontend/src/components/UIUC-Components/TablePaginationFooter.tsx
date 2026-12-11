import { Button } from '@/components/shadcn/ui/button'

interface TablePaginationFooterProps {
  page: number
  totalRecords: number
  recordsPerPage: number
  onPageChange: (page: number) => void
  /** Appends "(filtered)" to the caption while a filter is active. */
  filtered?: boolean
  className?: string
}

/**
 * A minimal page/prev/next footer for server- or client-paginated tables.
 * Used by `ProjectFilesTable`, which has no records-per-page selector, so
 * this intentionally doesn't either.
 */
export function TablePaginationFooter({
  page,
  totalRecords,
  recordsPerPage,
  onPageChange,
  filtered = false,
  className,
}: TablePaginationFooterProps) {
  const totalPages = Math.max(1, Math.ceil(totalRecords / recordsPerPage))
  // Deleting or filtering can shrink the total while the caller still holds a
  // now-out-of-range page, so clamp rather than render an impossible range
  // (e.g. `101-100 of 100`) until the caller catches up.
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const from = totalRecords === 0 ? 0 : (currentPage - 1) * recordsPerPage + 1
  const to = Math.min(currentPage * recordsPerPage, totalRecords)

  return (
    <div
      className={`flex items-center justify-between gap-2 px-2 py-2 text-sm text-(--foreground-faded) ${className ?? ''}`}
    >
      <span aria-live="polite">
        {totalRecords === 0
          ? 'No records'
          : `Showing ${from}–${to} of ${totalRecords}${filtered ? ' (filtered)' : ''}`}
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}

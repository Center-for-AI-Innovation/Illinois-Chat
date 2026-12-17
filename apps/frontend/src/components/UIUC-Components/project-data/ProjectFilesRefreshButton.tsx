import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { IconRefresh } from '@tabler/icons-react'

import { Button } from '@/components/shadcn/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/shadcn/ui/tooltip'

/** Refetches the Project Files tables and document groups that are on screen. */
export function ProjectFilesRefreshButton({
  courseName,
}: {
  courseName: string
}) {
  const queryClient = useQueryClient()
  const [isRefreshing, setIsRefreshing] = useState(false)
  // Refetching re-arms refetchInterval, so this also restarts the 5-minute countdown.
  const refresh = () => {
    setIsRefreshing(true)
    void Promise.allSettled(
      ['documents', 'failedDocuments', 'documentGroups'].map((key) =>
        queryClient.refetchQueries({
          queryKey: [key, courseName],
          type: 'active',
        }),
      ),
    ).finally(() => setIsRefreshing(false))
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            onClick={refresh}
            aria-label="Refresh documents table"
            variant="ghost"
            size="icon-lg"
            disabled={isRefreshing}
            className="text-(--foreground) transition-colors duration-300 hover:bg-(--dashboard-background-faded) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dashboard-button)"
          />
        }
      >
        <IconRefresh
          size={20}
          aria-hidden="true"
          className={isRefreshing ? 'animate-spin' : undefined}
        />
      </TooltipTrigger>
      <TooltipContent className="max-w-[260px] text-wrap">
        Table auto-refreshes every 5 minutes (and when you return to this tab).
        Click to refresh now.
      </TooltipContent>
    </Tooltip>
  )
}

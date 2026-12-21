import { useState } from 'react'
import { MessageSquareOff } from 'lucide-react'

import { Button } from '@/components/shadcn/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/shadcn/ui/empty'
import ShareSettingsModal from '~/components/UIUC-Components/ShareSettingsModal'
import { useFetchCourseMetadata } from '~/hooks/queries/useFetchCourseMetadata'

export function UsageEmptyState({
  courseName,
  rangeTitle,
  isAllTime,
  onShowAllTime,
}: {
  courseName: string
  /** e.g. "last 30 days" or "selected range". */
  rangeTitle: string
  isAllTime: boolean
  onShowAllTime: () => void
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const { data: metadata } = useFetchCourseMetadata({ courseName })

  return (
    <>
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquareOff aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {isAllTime
              ? 'No conversations yet'
              : `No conversations in the ${rangeTitle}`}
          </EmptyTitle>
          <EmptyDescription>
            Engagement, trends, chat times and model use appear here once people
            start chatting. Share the chatbot, or pick a longer range.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button disabled={!metadata} onClick={() => setShareOpen(true)}>
            Share chatbot
          </Button>
          {!isAllTime && (
            <Button variant="outline" onClick={onShowAllTime}>
              Show all time
            </Button>
          )}
        </EmptyContent>
      </Empty>
      {metadata && (
        <ShareSettingsModal
          opened={shareOpen}
          onClose={() => setShareOpen(false)}
          projectName={courseName}
          metadata={metadata}
        />
      )}
    </>
  )
}

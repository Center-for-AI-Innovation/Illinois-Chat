import { useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/shadcn/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/shadcn/ui/select'
import { downloadConversationHistory } from '~/utils/downloadConversationHistory'
import { CustomRangePopover } from './CustomRangePopover'
import {
  USAGE_RANGE_OPTIONS,
  type UsageRangePreset,
  type UsageRangeSelection,
} from './usage-range'

export function UsageAnalysisHeader({
  courseName,
  selection,
  onSelectionChange,
  conversationCount,
  exportRange,
}: {
  courseName: string
  selection: UsageRangeSelection
  onSelectionChange: (selection: UsageRangeSelection) => void
  /** Conversations in the selected range; Export is disabled at 0. */
  conversationCount: number
  /** Selected range (undefined for All time); Export downloads only this range. */
  exportRange?: { from?: string; to?: string }
}) {
  const [customOpen, setCustomOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  const handleExport = async () => {
    setExporting(true)
    try {
      const result = await downloadConversationHistory(courseName, exportRange)
      toast(result.message)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-foreground text-3xl leading-none font-bold">
          Usage Analysis
        </h1>
        <p className="text-sm leading-5 text-(--foreground-subtle)">
          How people use {courseName}.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={selection.preset}
          onValueChange={(value) => {
            const preset = value as UsageRangePreset
            if (preset === 'custom') {
              setCustomOpen(true)
              return
            }
            onSelectionChange({ preset })
          }}
        >
          <SelectTrigger aria-label="Date range" className="w-[168px]">
            <SelectValue>
              {(value: string | null) =>
                USAGE_RANGE_OPTIONS.find((o) => o.value === value)?.label
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {USAGE_RANGE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(selection.preset === 'custom' || customOpen) && (
          <CustomRangePopover
            open={customOpen}
            onOpenChange={setCustomOpen}
            from={selection.customFrom}
            to={selection.customTo}
            onApply={(customFrom, customTo) =>
              onSelectionChange({ preset: 'custom', customFrom, customTo })
            }
          />
        )}
        <Button
          variant="outline"
          disabled={conversationCount === 0 || exporting}
          onClick={() => void handleExport()}
        >
          <Download aria-hidden="true" />
          Export conversations
        </Button>
      </div>
    </div>
  )
}

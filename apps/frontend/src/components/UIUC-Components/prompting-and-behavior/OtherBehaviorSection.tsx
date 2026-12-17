import { useState } from 'react'
import { Info } from 'lucide-react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/shadcn/ui/alert-dialog'
import { cn } from '@/components/shadcn/lib/utils'
import { Badge } from '@/components/shadcn/ui/badge'
import { Button } from '@/components/shadcn/ui/button'
import { Card, CardContent } from '@/components/shadcn/ui/card'
import { Label } from '@/components/shadcn/ui/label'
import { Separator } from '@/components/shadcn/ui/separator'
import { Switch } from '@/components/shadcn/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/shadcn/ui/tooltip'
import { type PromptModuleId } from './promptModules'
import { type PromptingSettings } from './usePromptingSettings'

function Row({
  id,
  label,
  help,
  badge,
  checked,
  disabled,
  onChange,
  onHover,
}: {
  id: string
  label: string
  help: string
  badge?: boolean
  checked: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
  onHover?: (on: boolean) => void
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4',
        disabled && 'opacity-50',
      )}
      aria-disabled={disabled || undefined}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      onFocus={() => onHover?.(true)}
      onBlur={() => onHover?.(false)}
    >
      <div className="flex items-center gap-2">
        <Label htmlFor={id}>{label}</Label>
        {badge && <Badge>New</Badge>}
        <Tooltip>
          <TooltipTrigger render={<span />}>
            <Info
              aria-label={`About ${label}`}
              className="text-muted-foreground size-4"
            />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs text-wrap">{help}</TooltipContent>
        </Tooltip>
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  )
}

export function OtherBehaviorSection({
  settings,
  onHighlight,
}: {
  settings: PromptingSettings
  onHighlight: (id: PromptModuleId | null) => void
}) {
  const [confirmReset, setConfirmReset] = useState(false)
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <Row
          id="smart-search"
          label="Smart Document Search"
          badge
          help="Rewrites each question into a better document search query before searching."
          checked={settings.smartDocumentSearch}
          onChange={(on) => void settings.setSmartDocumentSearch(on)}
        />
        <Row
          id="documents-only"
          label="Document-Based References Only"
          help="The assistant answers only from your documents and says so when the answer is not in them."
          checked={settings.settings.documentsOnly}
          disabled={settings.settings.systemPromptOnly}
          onChange={(on) => void settings.setDocumentsOnly(on)}
          onHover={(on) => onHighlight(on ? 'documents-only' : null)}
        />
        <Row
          id="agent-mode"
          label="Enable Agent Mode"
          help="Lets users turn on Agent Mode in a chat, where the assistant searches your documents several times before answering."
          checked={settings.settings.agentMode}
          onChange={(on) => void settings.setAgentMode(on)}
          onHover={(on) => onHighlight(on ? 'agent-mode' : null)}
        />
        <Separator />
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfirmReset(true)}
          >
            Reset Prompting Settings
          </Button>
        </div>
      </CardContent>
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset prompting settings?</AlertDialogTitle>
            <AlertDialogDescription>
              This clears your custom instructions and turns off Guided
              Learning, Document-Based References Only, Never cite sources and
              Bypass. The assistant goes back to the core behavior alone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void settings.resetAll()}>
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

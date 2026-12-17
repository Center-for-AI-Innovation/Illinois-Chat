import { useState } from 'react'

import { cn } from '@/components/shadcn/lib/utils'
import { Switch } from '@/components/shadcn/ui/switch'
import { Label } from '@/components/shadcn/ui/label'
import {
  buildFinalPromptSections,
  plainFinalPrompt,
  type PromptModuleId,
  type PromptSettings,
} from './promptModules'

// Read-only: nothing here can be edited; it is built from the settings and
// the custom instructions on the left.
export function FinalPromptPreview({
  settings,
  custom,
  highlight,
}: {
  settings: PromptSettings
  custom: string
  highlight: PromptModuleId | null
}) {
  const [showLabels, setShowLabels] = useState(true)
  const sections = buildFinalPromptSections(settings, custom)

  return (
    <section
      aria-labelledby="final-prompt-title"
      className="flex flex-col gap-4"
    >
      <div className="bg-card flex flex-col gap-3 rounded-xl border px-6 py-6">
        <h2
          id="final-prompt-title"
          className="text-lg leading-none font-semibold"
        >
          Final Prompt
        </h2>
        <p className="text-muted-foreground text-sm">
          Exactly what&apos;s sent to the model, assembled live from Custom
          Instructions and the modules that are on.
        </p>
        <div className="flex items-center gap-2">
          <Switch
            id="show-labels"
            checked={showLabels}
            onCheckedChange={setShowLabels}
          />
          <Label htmlFor="show-labels" className="text-xs">
            Show sections and labels
          </Label>
        </div>
      </div>
      <div
        data-testid="final-prompt-body"
        className="bg-muted flex flex-col gap-5 rounded-xl px-6 py-5 text-sm"
      >
        {showLabels ? (
          sections.map((section, i) => (
            <div
              key={section.id}
              data-section={section.id}
              data-highlighted={highlight === section.id || undefined}
              className={cn(
                'flex flex-col gap-2 rounded-md transition-colors',
                i > 0 && 'border-t pt-5',
                highlight === section.id && 'bg-accent -mx-3 px-3 py-2',
              )}
            >
              <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span>{section.label}</span>
                {section.fixed && (
                  <span className="font-normal">· Added by Illinois Chat</span>
                )}
                {section.note && (
                  <span className="font-normal">· {section.note}</span>
                )}
              </div>
              <p
                className={cn(
                  'whitespace-pre-wrap',
                  section.fixed && 'text-muted-foreground',
                )}
              >
                {section.text}
              </p>
            </div>
          ))
        ) : (
          <p className="whitespace-pre-wrap">{plainFinalPrompt(sections)}</p>
        )}
        {showLabels && !custom.trim() && !settings.systemPromptOnly && (
          <p className="text-muted-foreground text-xs">
            No custom instructions added.
          </p>
        )}
      </div>
    </section>
  )
}

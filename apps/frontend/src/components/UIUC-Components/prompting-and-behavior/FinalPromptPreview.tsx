import { Fragment, useEffect, useRef, useState } from 'react'

import { cn } from '@/components/shadcn/lib/utils'
import { Separator } from '@/components/shadcn/ui/separator'
import { Switch } from '@/components/shadcn/ui/switch'
import { Label } from '@/components/shadcn/ui/label'
import {
  buildFinalPromptSections,
  plainFinalPrompt,
  type PromptModuleId,
  type PromptSection,
  type PromptSettings,
} from './promptModules'

const NO_CUSTOM: PromptSection = {
  id: 'custom',
  label: 'CUSTOM INSTRUCTIONS',
  text: 'No custom instructions added.',
  fixed: false,
}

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
  // Shown only as a label: it is not part of the prompt.
  const rows = custom.trim()
    ? sections
    : sections.flatMap((s) => (s.id === 'core' ? [s, NO_CUSTOM] : [s]))

  const bodyRef = useRef<HTMLDivElement>(null)
  const previousRows = useRef(rows)
  useEffect(() => {
    const before = new Map(previousRows.current.map((s) => [s.id, s.text]))
    previousRows.current = rows
    // The document instructions only change as a side effect of another switch.
    const changed = rows.find(
      (s) => s.id !== 'documents-retrieved' && before.get(s.id) !== s.text,
    )
    const body = bodyRef.current
    const target = body?.querySelector(`[data-section="${changed?.id}"]`)
    if (!body || !target) return
    const box = body.getBoundingClientRect()
    const rect = target.getBoundingClientRect()
    const inView = rect.bottom > box.top && rect.top < box.bottom
    // Typing must not pull a long text back to its start on every key.
    if (changed?.id === 'custom' && inView) return
    // Not scrollIntoView: that would scroll the page as well.
    body.scrollTop += rect.top - box.top - 12
  })

  return (
    <section
      aria-labelledby="final-prompt-title"
      className="flex min-h-0 flex-col gap-4"
    >
      <div className="bg-card flex flex-col gap-5 rounded-md border px-6 py-5">
        <div className="flex flex-col gap-1.5">
          <h2
            id="final-prompt-title"
            className="text-lg leading-none font-semibold"
          >
            Final Prompt
          </h2>
          <p className="text-muted-foreground text-sm leading-5">
            Exactly what&apos;s sent to the model, assembled live from Custom
            Instructions and the modules that are on.
          </p>
        </div>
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
        ref={bodyRef}
        data-testid="final-prompt-body"
        // Focusable so the scroll area can be reached with the keyboard.
        tabIndex={0}
        className="bg-muted focus-visible:ring-ring/50 flex min-h-0 flex-col gap-5 overflow-y-auto rounded-md border px-6 py-5 text-sm leading-5 outline-hidden focus-visible:ring-[3px] motion-safe:scroll-smooth"
      >
        {showLabels ? (
          rows.map((section, i) => (
            <Fragment key={section.id}>
              {i > 0 && <Separator />}
              <div
                data-section={section.id}
                data-highlighted={highlight === section.id || undefined}
                className={cn(
                  '-mx-3 -my-2 flex flex-col gap-1.5 rounded-sm px-3 py-2 transition-colors',
                  highlight === section.id && 'bg-accent',
                )}
              >
                <div className="flex flex-wrap items-center gap-x-2 text-xs leading-4 font-semibold tracking-[0.06em] text-(--foreground-subtle)">
                  <span>{section.label}</span>
                  {section.fixed && (
                    <span className="font-normal tracking-normal">
                      · Added by Illinois Chat
                    </span>
                  )}
                  {section.note && (
                    <span className="font-normal tracking-normal">
                      · {section.note}
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    'whitespace-pre-wrap',
                    (section.fixed || section === NO_CUSTOM) &&
                      'text-(--foreground-subtle)',
                  )}
                >
                  {section.text}
                </p>
              </div>
            </Fragment>
          ))
        ) : (
          <p className="whitespace-pre-wrap">{plainFinalPrompt(sections)}</p>
        )}
      </div>
    </section>
  )
}

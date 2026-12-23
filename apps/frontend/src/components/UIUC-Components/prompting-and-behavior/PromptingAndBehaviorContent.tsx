import { Fragment, type ReactNode, useState } from 'react'
import { CircleAlert, MessageSquareCode } from 'lucide-react'

import { cn } from '@/components/shadcn/lib/utils'
import { Alert, AlertDescription } from '@/components/shadcn/ui/alert'
import { Badge } from '@/components/shadcn/ui/badge'
import { Label } from '@/components/shadcn/ui/label'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/shadcn/ui/resizable'
import { Separator } from '@/components/shadcn/ui/separator'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { Switch } from '@/components/shadcn/ui/switch'
import { useScrollToHashWhenReady } from '~/components/UIUC-Components/admin-layout/adminScroll'
import { FinalPromptPreview } from './FinalPromptPreview'
import { InstructionModulesSection } from './InstructionModulesSection'
import { OtherBehaviorSection } from './OtherBehaviorSection'
import { PROMPTING_AND_BEHAVIOR_SECTIONS } from './prompting-and-behavior.sections'
import { type PromptModuleId } from './promptModules'
import { SystemPromptSection } from './SystemPromptSection'
import { type PromptingSettings } from './usePromptingSettings'

const DESCRIPTIONS: Record<string, string> = {
  'system-prompt':
    'Freeform text you write and fully control. Combined with whichever modules are on below to form the final system prompt.',
  'instruction-modules':
    "Built-in instructions your assistant follows when a module is on. The wording can't be edited here — only switched on or off — so what you see is always what's actually in the prompt.",
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2
            id={id}
            className="text-foreground scroll-mt-6 text-lg leading-7 font-semibold"
          >
            {title}
          </h2>
          {id === 'other-behavior' && (
            <Badge className="rounded-md font-semibold shadow-sm">New</Badge>
          )}
        </div>
        {DESCRIPTIONS[id] && (
          <p className="text-sm leading-5 text-(--foreground-subtle)">
            {DESCRIPTIONS[id]}
          </p>
        )}
      </div>
      {children}
    </section>
  )
}

export function PromptingAndBehaviorContent({
  courseName,
  settings,
  userEmail,
}: {
  courseName: string
  settings: PromptingSettings
  userEmail?: string
}) {
  const { isLoading, isError } = settings
  // Neither is saved: both are back to these values on every visit.
  const [splitView, setSplitView] = useState(true)
  const [highlight, setHighlight] = useState<PromptModuleId | null>(null)
  // The text in the box: unsaved edits, or what is saved.
  const custom = settings.customInstructions

  useScrollToHashWhenReady(!isLoading && !isError)

  const body = (id: string) => {
    if (id === 'system-prompt')
      return (
        <SystemPromptSection
          courseName={courseName}
          settings={settings}
          value={custom}
          onChange={settings.setDraft}
          onSave={(text) => void settings.saveCustomInstructions(text)}
          userEmail={userEmail}
        />
      )
    if (id === 'instruction-modules')
      return (
        <InstructionModulesSection
          settings={settings}
          onHighlight={setHighlight}
        />
      )
    return (
      <OtherBehaviorSection settings={settings} onHighlight={setHighlight} />
    )
  }

  const settingsColumn = (
    <div
      className={cn('flex flex-col py-8 pl-10', splitView ? 'pr-8' : 'pr-10')}
    >
      {isError && (
        <Alert variant="destructive" className="mb-6">
          <CircleAlert />
          <AlertDescription>
            We couldn&apos;t load this project&apos;s prompt settings. Please
            refresh or try again later.
          </AlertDescription>
        </Alert>
      )}
      {PROMPTING_AND_BEHAVIOR_SECTIONS.map((section, index) => (
        <Fragment key={section.id}>
          {index > 0 && <Separator className="my-8" />}
          <Section id={section.id} title={section.title}>
            {isLoading ? (
              <Skeleton className="h-56 w-full rounded-xl" />
            ) : isError ? null : (
              body(section.id)
            )}
          </Section>
        </Fragment>
      ))}
    </div>
  )

  const preview = (
    <FinalPromptPreview
      // A fresh start once loaded, so loading does not count as a change.
      key={isLoading ? 'loading' : 'loaded'}
      settings={settings.settings}
      custom={custom}
      highlight={highlight}
    />
  )

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2.5 pt-10 pr-14 pb-5 pl-10">
        <div className="flex items-center gap-2.5">
          <MessageSquareCode
            aria-hidden="true"
            className="size-6 text-(--foreground-subtle)"
          />
          <h1 className="text-foreground text-2xl leading-none font-semibold">
            Prompting and Behavior
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="split-view"
            checked={splitView}
            onCheckedChange={setSplitView}
          />
          <Label htmlFor="split-view" className="text-sm">
            Split view
          </Label>
        </div>
      </div>

      {splitView ? (
        <ResizablePanelGroup
          direction="horizontal"
          // The library's inline overflow and height would stop the sticky preview.
          style={{ overflow: 'visible', height: 'auto' }}
        >
          <ResizablePanel
            defaultSize={48}
            minSize={35}
            style={{ overflow: 'visible' }}
          >
            {settingsColumn}
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="Resize preview" />
          <ResizablePanel
            defaultSize={52}
            minSize={25}
            style={{ overflow: 'visible' }}
          >
            {/* 8.25rem: the admin layout's padding, border and sub-page header. */}
            <div className="sticky top-0 flex max-h-[calc(var(--viewport-height)-var(--navbar-height)-8.25rem)] flex-col pt-8 pr-10 pb-5 pl-8">
              {preview}
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        settingsColumn
      )}
    </div>
  )
}

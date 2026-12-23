import { Lock, TriangleAlert } from 'lucide-react'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/shadcn/ui/accordion'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/shadcn/ui/alert'
import { Card, CardContent } from '@/components/shadcn/ui/card'
import { Label } from '@/components/shadcn/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/shadcn/ui/radio-group'
import { Separator } from '@/components/shadcn/ui/separator'
import { Switch } from '@/components/shadcn/ui/switch'
import { cn } from '@/components/shadcn/lib/utils'
import { type PromptModuleId } from './promptModules'
import { type PromptingSettings } from './usePromptingSettings'

const ROW = 'hover:bg-muted rounded-sm px-3 transition-colors'
const DIVIDER = 'mx-3 data-[orientation=horizontal]:w-auto'

export function InstructionModulesSection({
  settings,
  onHighlight,
}: {
  settings: PromptingSettings
  onHighlight: (id: PromptModuleId | null) => void
}) {
  const { settings: s } = settings
  const bypass = s.systemPromptOnly
  const hover = (id: PromptModuleId) => ({
    onMouseEnter: () => onHighlight(id),
    onMouseLeave: () => onHighlight(null),
    onFocus: () => onHighlight(id),
    onBlur: () => onHighlight(null),
  })

  return (
    <div className="flex flex-col gap-5">
      <Card className="pt-2 pb-6 shadow-none">
        <CardContent className="flex flex-col px-3">
          <div
            data-testid="guided-row"
            className={cn(
              ROW,
              'flex items-center gap-2 py-4',
              bypass && 'pointer-events-none opacity-50',
            )}
            aria-disabled={bypass || undefined}
            {...hover('guided-learning')}
          >
            <Switch
              id="guided-learning"
              checked={s.guidedLearning}
              disabled={bypass}
              onCheckedChange={(on) => void settings.setGuidedLearning(on)}
            />
            <Label htmlFor="guided-learning" className="leading-5">
              Guided Learning
            </Label>
          </div>

          <Separator className={DIVIDER} />

          {/* Stays usable under Bypass: the server still adds the citation block. */}
          <div className={ROW} {...hover('citations')}>
            <Accordion defaultValue={['citations']}>
              <AccordionItem value="citations">
                <AccordionTrigger>Citation Handling</AccordionTrigger>
                <AccordionContent className="flex flex-col gap-3 [&_p:not(:last-child)]:mb-0">
                  <p className="text-xs leading-4 text-(--foreground-subtle)">
                    Read-only — choose a mode below; the wording itself cannot
                    be edited.
                  </p>
                  <RadioGroup
                    aria-label="Citation handling"
                    className="gap-1"
                    value={s.disableCitations ? 'never' : 'always'}
                    onValueChange={(v) =>
                      void settings.setDisableCitations(v === 'never')
                    }
                  >
                    <div className="flex items-start gap-3">
                      <RadioGroupItem id="cite-always" value="always" />
                      <div className="flex flex-col gap-1.5 pt-px">
                        <Label htmlFor="cite-always">Always cite sources</Label>
                        <p className="text-sm leading-5 text-(--foreground-subtle)">
                          Requires the assistant to cite all relevant course
                          materials for every response.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <RadioGroupItem id="cite-never" value="never" />
                      <div className="flex flex-col gap-1.5 pt-px">
                        <Label htmlFor="cite-never">Never cite sources</Label>
                        <p className="text-sm leading-5 text-(--foreground-subtle)">
                          Explicitly instructs the assistant to omit citations,
                          even when using course materials.
                        </p>
                      </div>
                    </div>
                  </RadioGroup>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          <Separator className={DIVIDER} />

          <div
            data-testid="core-row"
            className={cn(
              ROW,
              'flex items-center justify-between gap-4 py-4',
              bypass && 'opacity-50',
            )}
            {...hover('core')}
          >
            <span className="text-sm leading-5 font-medium">
              Core Assistant Behavior
            </span>
            <span className="flex items-center gap-1.5 text-xs leading-4 font-medium text-(--foreground-subtle)">
              {!bypass && <Lock aria-hidden="true" className="size-3.5" />}
              {bypass ? 'Off' : 'Always on'}
            </span>
          </div>
        </CardContent>
      </Card>

      <Alert variant="destructive" className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-(--foreground-subtle)"
          />
          <div className="flex flex-col gap-1">
            <AlertTitle>
              <Label htmlFor="bypass" className="leading-5">
                Bypass Illinois Chat&apos;s internal prompting
              </Label>
            </AlertTitle>
            <AlertDescription className="text-destructive leading-5">
              Turns off the core baseline and the other modules above. Only your
              Custom Instructions are sent to the model, plus the citation
              instructions and, when Agent Mode is on, the Agent Mode
              instructions. Use with care.
            </AlertDescription>
          </div>
        </div>
        <Switch
          id="bypass"
          checked={bypass}
          onCheckedChange={(on) => void settings.setBypass(on)}
        />
      </Alert>
    </div>
  )
}

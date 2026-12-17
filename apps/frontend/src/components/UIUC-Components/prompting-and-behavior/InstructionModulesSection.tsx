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
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div
          data-testid="modules"
          className={cn(
            'flex flex-col gap-4',
            bypass && 'pointer-events-none opacity-50',
          )}
          aria-disabled={bypass || undefined}
        >
          <div
            className="flex items-start justify-between gap-4"
            {...hover('guided-learning')}
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="guided-learning">Guided Learning</Label>
              <p className="text-muted-foreground text-sm">
                Guides students toward answers instead of giving them directly,
                while still citing all course materials.
              </p>
            </div>
            <Switch
              id="guided-learning"
              checked={s.guidedLearning}
              disabled={bypass}
              onCheckedChange={(on) => void settings.setGuidedLearning(on)}
            />
          </div>

          <Separator />

          <div {...hover('citations')}>
            <Accordion defaultValue={['citations']}>
              <AccordionItem value="citations" className="border-b-0">
                <AccordionTrigger className="py-0">
                  <span className="text-sm font-medium">Citation Handling</span>
                </AccordionTrigger>
                <AccordionContent className="flex flex-col gap-3 pt-3">
                  <p className="text-muted-foreground text-xs">
                    Read-only — choose a mode below; the wording itself cannot
                    be edited.
                  </p>
                  <RadioGroup
                    aria-label="Citation handling"
                    value={s.disableCitations ? 'never' : 'always'}
                    onValueChange={(v) =>
                      void settings.setDisableCitations(v === 'never')
                    }
                  >
                    <div className="flex items-start gap-3">
                      <RadioGroupItem
                        id="cite-always"
                        value="always"
                        disabled={bypass}
                      />
                      <div className="flex flex-col gap-1">
                        <Label htmlFor="cite-always">Always cite sources</Label>
                        <p className="text-muted-foreground text-sm">
                          Requires the assistant to cite all relevant course
                          materials for every response.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <RadioGroupItem
                        id="cite-never"
                        value="never"
                        disabled={bypass}
                      />
                      <div className="flex flex-col gap-1">
                        <Label htmlFor="cite-never">Never cite sources</Label>
                        <p className="text-muted-foreground text-sm">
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

          <Separator />

          <div
            className="flex items-center justify-between gap-4"
            {...hover('core')}
          >
            <span className="text-sm font-medium">Core Assistant Behavior</span>
            <span className="text-muted-foreground flex items-center gap-1 text-xs font-medium">
              <Lock aria-hidden="true" className="size-3.5" />
              Always on
            </span>
          </div>
        </div>

        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle className="flex items-center justify-between gap-4">
            <Label htmlFor="bypass">
              Bypass Illinois Chat&apos;s internal prompting
            </Label>
            <Switch
              id="bypass"
              checked={bypass}
              onCheckedChange={(on) => void settings.setBypass(on)}
            />
          </AlertTitle>
          <AlertDescription>
            Turns off every module above, including the core baseline. Only your
            Custom Instructions above will be sent to the model; use with care.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  )
}

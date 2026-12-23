import { useEffect, useRef, useState } from 'react'
import { CircleHelp, ExternalLink, Sparkles, X } from 'lucide-react'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/shadcn/ui/accordion'
import { Button } from '@/components/shadcn/ui/button'
import { Card, CardContent } from '@/components/shadcn/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/shadcn/ui/dialog'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/shadcn/ui/select'
import { Textarea } from '@/components/shadcn/ui/textarea'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/shadcn/ui/tooltip'
import { showToast } from '~/utils/toastUtils'
import {
  checkOptimizeReady,
  defaultOptimizeModelId,
  listOptimizeModels,
  optimizePrompt,
} from './optimizePrompt'
import { type PromptingSettings } from './usePromptingSettings'

const GUIDE_LINKS = [
  {
    href: 'https://platform.openai.com/docs/guides/prompt-engineering',
    label: 'The Official OpenAI Prompt Engineering Guide',
  },
  {
    href: 'https://docs.anthropic.com/claude/prompt-library',
    label: 'The Official Anthropic Prompt Library',
  },
]

export function SystemPromptSection({
  courseName,
  settings,
  value,
  onChange,
  onSave,
  userEmail,
}: {
  courseName: string
  settings: PromptingSettings
  /** The text in the box; may differ from what is saved. */
  value: string
  onChange: (text: string) => void
  onSave: (text: string) => Promise<void> | void
  userEmail?: string
}) {
  const { llmProviders } = settings
  const models = listOptimizeModels(llmProviders)
  const [pickedModelId, setModelId] = useState('')
  // The picked model, or the default when it is gone (e.g. providers reloaded).
  const modelId = models.some((m) => m.id === pickedModelId)
    ? pickedModelId
    : defaultOptimizeModelId(llmProviders)
  const abortRef = useRef<AbortController | null>(null)
  // Stop a running optimization when the page goes away.
  useEffect(() => () => abortRef.current?.abort(), [])
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  const optimize = async () => {
    const ready = checkOptimizeReady(llmProviders, modelId)
    if (!ready.ready) {
      showToast({ title: ready.title, message: ready.message, type: 'error' })
      return
    }
    setIsOptimizing(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const text = await optimizePrompt({
        providers: llmProviders!,
        model: models.find((m) => m.id === modelId),
        customInstructions: value,
        courseName,
        userEmail,
        signal: controller.signal,
      })
      setResult(text)
    } catch (error) {
      if (controller.signal.aborted) return
      showToast({
        title: 'Error',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Failed to optimize prompt. Please try again.',
        type: 'error',
      })
    } finally {
      if (!controller.signal.aborted) setIsOptimizing(false)
    }
  }

  const providerGroups = models.reduce<
    { provider: string; items: typeof models }[]
  >((groups, m) => {
    const last = groups[groups.length - 1]
    if (last?.provider === m.provider) last.items.push(m)
    else groups.push({ provider: m.provider, items: [m] })
    return groups
  }, [])

  return (
    <div className="flex flex-col gap-5">
      <Accordion className="bg-card rounded-xl border px-5">
        <AccordionItem value="guide">
          <AccordionTrigger>Prompt Engineering Guide</AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3 text-sm">
            <p>
              For additional insights and best practices on prompt creation,
              please review:
            </p>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {GUIDE_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary inline-flex items-center gap-1 underline-offset-4 hover:underline"
                  >
                    {link.label}
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                </li>
              ))}
            </ul>
            <p>
              The System Prompt provides the foundation for every conversation
              in this project. It defines the model&apos;s role, tone, and
              behavior. Consider including key instructions or examples, a warm
              welcome message, and helpful links for further learning.
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="px-6"
              onClick={() => void optimize()}
              disabled={
                settings.providersLoading || isOptimizing || !value.trim()
              }
            >
              <Sparkles
                aria-hidden="true"
                className="text-(--foreground-subtle)"
              />
              {isOptimizing ? 'Optimizing…' : 'Optimize Custom Prompt'}
            </Button>
            <div className="flex items-center gap-2">
              <Select
                value={modelId || null}
                onValueChange={(v) => typeof v === 'string' && setModelId(v)}
              >
                <SelectTrigger
                  aria-label="Optimization model"
                  className="w-56 data-[size=default]:h-10"
                >
                  <SelectValue>
                    {(id: string | null) =>
                      models.find((m) => m.id === id)?.name ?? (
                        <span className="text-muted-foreground">
                          Select model
                        </span>
                      )
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {providerGroups.map((g) => (
                    <SelectGroup key={g.provider}>
                      <SelectLabel>{g.provider}</SelectLabel>
                      {g.items.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
              <Tooltip>
                <TooltipTrigger delay={0} render={<span />}>
                  <CircleHelp
                    aria-label="About the model"
                    className="size-4 text-(--foreground-subtle)"
                  />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-wrap">
                  The selected model will be used when optimizing the system
                  prompt.
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          <Textarea
            aria-label="Custom instructions"
            className="h-56 resize-y px-3 placeholder:text-(--foreground-subtle)"
            placeholder="Add any additional instructions specific to this project (optional). This text is appended before the modules below and is fully editable."
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange('')}
            >
              <X aria-hidden="true" className="text-(--foreground-subtle)" />
              Clear
            </Button>
            <Button type="button" size="sm" onClick={() => void onSave(value)}>
              Update Custom Prompt
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={result !== null}
        onOpenChange={(open) => !open && setResult(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Optimized custom instructions</DialogTitle>
            <DialogDescription>
              Accept to replace your custom instructions with this version and
              save them.
            </DialogDescription>
          </DialogHeader>
          <pre className="bg-muted max-h-96 overflow-auto rounded-md p-3 text-sm whitespace-pre-wrap">
            {result}
          </pre>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setResult(null)}
            >
              Discard
            </Button>
            <Button
              type="button"
              onClick={() => {
                const text = result ?? ''
                setResult(null)
                onChange(text)
                void onSave(text)
              }}
            >
              Accept
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

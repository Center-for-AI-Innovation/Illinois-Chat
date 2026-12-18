import { Input } from '@/components/shadcn/ui/input'
import { Label } from '@/components/shadcn/ui/label'
import { Slider } from '@/components/shadcn/ui/slider'
import { SwitchField } from '@/components/shadcn/ui/switch-field'
import { Textarea } from '@/components/shadcn/ui/textarea'
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from '@/components/shadcn/ui/combobox'
import { type ModelOption, type ModelOptionGroup } from './apiModelOptions'
import {
  MAX_TOP_N,
  MIN_TOP_N,
  type RequestBuilderState,
} from './useRequestBuilderState'

export type ModelsStatus = 'loading' | 'error' | 'ready'

const helper = 'text-muted-foreground text-sm leading-5'

export function RequestBuilderOptions({
  state,
  modelGroups,
  modelsStatus = 'ready',
}: {
  state: RequestBuilderState
  modelGroups: ModelOptionGroup[]
  modelsStatus?: ModelsStatus
}) {
  const selectedModel =
    modelGroups
      .flatMap((group) => group.items)
      .find((option) => option.value === state.model) ?? null
  const dimmed = state.retrievalOnly

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="api-model">Model</Label>
          <Combobox
            items={modelGroups}
            value={selectedModel}
            isItemEqualToValue={(item: ModelOption, val: ModelOption) =>
              item.value === val.value
            }
            onValueChange={(item: ModelOption | null) =>
              state.setModel(item?.value ?? '')
            }
          >
            <ComboboxInputGroup className="min-w-0">
              <ComboboxInput
                id="api-model"
                aria-label="Model"
                placeholder={
                  modelsStatus === 'loading'
                    ? 'Loading models…'
                    : 'Select a model'
                }
              />
              <ComboboxTrigger aria-label="Open model list" />
            </ComboboxInputGroup>
            <ComboboxContent>
              <ComboboxEmpty>No models found.</ComboboxEmpty>
              <ComboboxList>
                {(group: ModelOptionGroup) => (
                  <ComboboxGroup key={group.value} items={group.items}>
                    <ComboboxGroupLabel>{group.value}</ComboboxGroupLabel>
                    <ComboboxCollection>
                      {(item: ModelOption) => (
                        <ComboboxItem
                          key={item.value}
                          value={item}
                          className="rounded-md"
                        >
                          {item.label}
                        </ComboboxItem>
                      )}
                    </ComboboxCollection>
                  </ComboboxGroup>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          {modelsStatus === 'error' ? (
            <p role="alert" className="text-destructive text-sm">
              Could not load the models for this chatbot.
            </p>
          ) : modelsStatus === 'ready' && !state.model ? (
            <p className="text-destructive text-sm">Pick a model</p>
          ) : (
            <p className={helper}>
              Model enabled for this chatbot. Defaults to its default model.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="api-top-n">Chunks to retrieve</Label>
          <Input
            id="api-top-n"
            type="number"
            inputMode="numeric"
            min={MIN_TOP_N}
            max={MAX_TOP_N}
            step={1}
            value={state.topNInput}
            aria-invalid={state.topNError ? true : undefined}
            aria-describedby="api-top-n-help"
            onChange={(e) => state.setTopNInput(e.currentTarget.value)}
            onBlur={state.commitTopN}
          />
          {state.topNError ? (
            <p
              id="api-top-n-help"
              role="alert"
              className="text-destructive text-sm"
            >
              {state.topNError}
            </p>
          ) : (
            <p id="api-top-n-help" className={helper}>
              Max number of document chunks retrieved by RAG pipeline.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="api-system-prompt">System prompt</Label>
        <Textarea
          id="api-system-prompt"
          rows={3}
          value={state.systemPrompt}
          onChange={(e) => state.setSystemPrompt(e.currentTarget.value)}
        />
        <p className={helper}>Sent as the system message.</p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="api-user-query">User query</Label>
        <Textarea
          id="api-user-query"
          rows={2}
          value={state.userQuery}
          onChange={(e) => state.setUserQuery(e.currentTarget.value)}
        />
        <a
          href="https://docs.chat.illinois.edu/api/chat/#image-input"
          target="_blank"
          rel="noopener noreferrer"
          className={`${helper} hover:text-foreground w-fit underline-offset-4 hover:underline`}
        >
          Sending images? Using image inputs →
        </a>
      </div>

      <div
        className={`flex flex-col gap-2 transition-opacity ${dimmed ? 'opacity-50' : ''}`}
      >
        <div className="flex items-center justify-between">
          <Label htmlFor="api-temperature">Temperature</Label>
          <span className="text-sm font-semibold tabular-nums">
            {state.temperature.toFixed(1)}
          </span>
        </div>
        <Slider
          id="api-temperature"
          aria-label="Temperature"
          min={0}
          max={1}
          step={0.1}
          disabled={dimmed}
          value={[state.temperature]}
          onValueChange={(value) =>
            state.setTemperature(
              Array.isArray(value) ? (value[0] ?? state.temperature) : value,
            )
          }
        />
        <p className={helper}>
          Lower is more focused and repeatable; higher is more varied. 0 to 1.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SwitchField
          type="box"
          label="Retrieval Only"
          description="Retrieval Only bypasses the LLM call, making it free to retrieve relevant documents that match your prompt."
          checked={state.retrievalOnly}
          onCheckedChange={state.setRetrievalOnly}
        />
        <SwitchField
          type="box"
          label="Stream Response"
          description="Streams the answer one token at a time."
          checked={state.stream}
          onCheckedChange={state.setStream}
          disabled={dimmed}
          className={dimmed ? 'opacity-50' : 'bg-muted/50'}
        />
      </div>
    </div>
  )
}

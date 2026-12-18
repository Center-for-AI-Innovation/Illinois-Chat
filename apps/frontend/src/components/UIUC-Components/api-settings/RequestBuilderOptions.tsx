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

export function RequestBuilderOptions({
  state,
  modelGroups,
}: {
  state: RequestBuilderState
  modelGroups: ModelOptionGroup[]
}) {
  const selectedModel =
    modelGroups
      .flatMap((group) => group.items)
      .find((option) => option.value === state.model) ?? null
  const dimmed = state.retrievalOnly

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="api-model">Model</Label>
          <Combobox
            items={modelGroups}
            value={selectedModel}
            onValueChange={(item: ModelOption | null) =>
              state.setModel(item?.value ?? '')
            }
          >
            <ComboboxInputGroup className="min-w-0">
              <ComboboxInput
                id="api-model"
                aria-label="Model"
                placeholder="Select a model"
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
          {!state.model && (
            <p className="text-destructive text-sm">Pick a model</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="api-top-n">Chunks (top_n)</Label>
          <Input
            id="api-top-n"
            type="number"
            inputMode="numeric"
            min={MIN_TOP_N}
            max={MAX_TOP_N}
            step={1}
            value={state.topNInput}
            aria-invalid={state.topNError !== null}
            aria-describedby={state.topNError ? 'api-top-n-error' : undefined}
            onChange={(e) => state.setTopNInput(e.currentTarget.value)}
            onBlur={state.commitTopN}
          />
          {state.topNError && (
            <p id="api-top-n-error" className="text-destructive text-sm">
              {state.topNError}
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
        <p className="text-muted-foreground text-sm">
          Sent as the system message.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="api-user-query">User query</Label>
        <Textarea
          id="api-user-query"
          rows={2}
          value={state.userQuery}
          onChange={(e) => state.setUserQuery(e.currentTarget.value)}
        />
      </div>

      <div
        className={`flex flex-col gap-2 transition-opacity ${dimmed ? 'opacity-50' : ''}`}
      >
        <div className="flex items-center justify-between">
          <Label htmlFor="api-temperature">Temperature</Label>
          <span className="text-sm tabular-nums">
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
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
        <SwitchField
          label="Retrieval Only"
          description="Returns the matching document chunks without calling the model."
          checked={state.retrievalOnly}
          onCheckedChange={state.setRetrievalOnly}
        />
        <SwitchField
          label="Stream Response"
          checked={state.stream}
          onCheckedChange={state.setStream}
          disabled={dimmed}
          className={dimmed ? 'opacity-50' : undefined}
        />
      </div>
    </div>
  )
}

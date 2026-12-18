import { findDefaultModel } from '~/components/UIUC-Components/api-inputs/LLMsApiKeyInputForm'
import {
  type AllLLMProviders,
  type AnySupportedModel,
} from '~/utils/modelProviders/LLMProvider'

export interface ModelOption {
  value: string
  label: string
}

export interface ModelOptionGroup {
  value: string
  items: ModelOption[]
}

// Same rule as the legacy page: enabled models of enabled providers, no WebLLM
// (it runs in the browser, so the API cannot use it).
export function getApiModelOptions(
  llmProviders: AllLLMProviders | undefined,
): ModelOptionGroup[] {
  if (!llmProviders) return []
  const defaultId = findDefaultModel(llmProviders)?.id
  return Object.entries(llmProviders).flatMap(([provider, config]) =>
    config?.enabled && config.models && provider !== 'WebLLM'
      ? [
          {
            value: provider,
            items: config.models
              .filter((model: AnySupportedModel) => model.enabled)
              .map((model: AnySupportedModel) => ({
                value: model.id,
                label:
                  model.id === defaultId
                    ? `${model.name} (chatbot default)`
                    : model.name,
              })),
          },
        ]
      : [],
  )
}

// The chatbot's default model, if it is one the API accepts.
export function getDefaultApiModelId(
  llmProviders: AllLLMProviders | undefined,
): string {
  if (!llmProviders) return ''
  const id = findDefaultModel(llmProviders)?.id
  if (!id) return ''
  const allowed = getApiModelOptions(llmProviders).some((group) =>
    group.items.some((item) => item.value === id),
  )
  return allowed ? id : ''
}

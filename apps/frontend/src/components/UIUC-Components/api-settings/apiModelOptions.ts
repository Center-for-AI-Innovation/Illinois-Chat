import { findDefaultModel } from '~/components/UIUC-Components/api-inputs/LLMsApiKeyInputForm'
import {
  type AllLLMProviders,
  AllSupportedModels,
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

// The chat API rejects any model ID outside this list.
const supportedModelIds = new Set<string>(
  Array.from(AllSupportedModels, (model) => model.id),
)

// Enabled models of enabled providers that the API accepts. WebLLM runs in the
// browser, so the API cannot use it.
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
              .filter(
                (model: AnySupportedModel) =>
                  model.enabled && supportedModelIds.has(model.id),
              )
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

export function isApiModelAvailable(
  llmProviders: AllLLMProviders | undefined,
  modelId: string,
): boolean {
  return getApiModelOptions(llmProviders).some((group) =>
    group.items.some((item) => item.value === modelId),
  )
}

// The chatbot's default model, if it is one the API accepts.
export function getDefaultApiModelId(
  llmProviders: AllLLMProviders | undefined,
): string {
  if (!llmProviders) return ''
  const id = findDefaultModel(llmProviders)?.id
  return id && isApiModelAvailable(llmProviders, id) ? id : ''
}

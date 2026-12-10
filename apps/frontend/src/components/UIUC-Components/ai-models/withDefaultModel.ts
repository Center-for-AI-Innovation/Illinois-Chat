import {
  type AllLLMProviders,
  type AnySupportedModel,
  type LLMProvider,
  type ProviderNames,
} from '~/utils/modelProviders/LLMProvider'

/** Copy of `providers` with only `model` flagged default; never mutates input. */
export function withDefaultModel(
  providers: AllLLMProviders,
  model: { id: string; provider: ProviderNames },
): AllLLMProviders {
  const next = {} as AllLLMProviders
  for (const key of Object.keys(providers) as ProviderNames[]) {
    const provider = providers[key]
    next[key] = (
      provider?.models
        ? {
            ...provider,
            models: provider.models.map((m: AnySupportedModel) => ({
              ...m,
              default: key === model.provider && m.id === model.id,
            })),
          }
        : provider
    ) as LLMProvider
  }
  return next
}

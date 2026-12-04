import {
  ProviderNames,
  type AllLLMProviders,
  type LLMProvider,
} from '~/utils/modelProviders/LLMProvider'
import {
  OpenAIModelID,
  OpenAIModels,
} from '~/utils/modelProviders/types/openai'
import {
  AnthropicModelID,
  AnthropicModels,
} from '~/utils/modelProviders/types/anthropic'

/**
 * What `/api/models` returns: the LLM providers a project can use. OpenAI and
 * Anthropic are on; the rest show as not configured on the LLMs settings page.
 */
export function makeLLMProviders(): AllLLMProviders {
  const providers = Object.fromEntries(
    Object.values(ProviderNames).map((provider) => [
      provider,
      { provider, enabled: false, models: [] } as unknown as LLMProvider,
    ]),
  ) as AllLLMProviders

  providers[ProviderNames.OpenAI] = {
    provider: ProviderNames.OpenAI,
    enabled: true,
    apiKey: 'sk-design-mode',
    models: [
      OpenAIModels[OpenAIModelID.GPT_4o_mini],
      OpenAIModels[OpenAIModelID.GPT_4o],
      OpenAIModels[OpenAIModelID.GPT_5],
    ].map((m) => ({ ...m, enabled: true })),
  } as LLMProvider

  const sonnet = AnthropicModels[AnthropicModelID.Claude_Sonnet_4_6]
  providers[ProviderNames.Anthropic] = {
    provider: ProviderNames.Anthropic,
    enabled: true,
    apiKey: 'sk-ant-design-mode',
    models: sonnet ? [{ ...sonnet, enabled: true }] : [],
  } as LLMProvider

  return {
    ...providers,
    defaultModel: OpenAIModelID.GPT_4o_mini,
    defaultTemp: 0.3,
  } as AllLLMProviders
}

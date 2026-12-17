import { v4 as uuidv4 } from 'uuid'

import { findDefaultModel } from '~/components/UIUC-Components/api-inputs/LLMsApiKeyInputForm'
import { type ChatBody } from '~/types/chat'
import {
  type AllLLMProviders,
  type AnySupportedModel,
  type BedrockProvider,
  LLM_PROVIDER_ORDER,
  ProviderNames,
  ReasoningCapableModels,
} from '~/utils/modelProviders/LLMProvider'
import { type AnthropicModel } from '~/utils/modelProviders/types/anthropic'

// Ported from PromptEditor.handleSubmitPromptOptimization. PromptEditor is left
// as it is; the duplicate goes away when the legacy page is removed.

export interface OptimizeModelOption {
  id: string
  name: string
  provider: ProviderNames
  extendedThinking: boolean
}

/** Enabled models that can run an optimization, in provider order. */
export function listOptimizeModels(
  providers: AllLLMProviders | undefined,
): OptimizeModelOption[] {
  if (!providers) return []
  const rank = (p: string) => {
    const i = LLM_PROVIDER_ORDER.indexOf(p as ProviderNames)
    return i === -1 ? Number.MAX_SAFE_INTEGER : i
  }
  return Object.entries(providers)
    .sort(([a], [b]) => rank(a) - rank(b))
    .flatMap(([provider, config]) =>
      config?.enabled && config.models && provider !== ProviderNames.WebLLM
        ? config.models
            .filter(
              (m: AnySupportedModel) =>
                m.enabled && m.id !== 'learnlm-1.5-pro-experimental',
            )
            .map((m: AnySupportedModel) => ({
              id: m.id,
              name: m.name,
              provider: provider as ProviderNames,
              extendedThinking:
                (m as AnthropicModel)?.extendedThinking || false,
            }))
        : [],
    )
}

/** The model Optimize starts with: the project's default, if it can run. */
export const defaultOptimizeModelId = (
  providers: AllLLMProviders | undefined,
): string => {
  if (!providers) return ''
  const models = listOptimizeModels(providers)
  const preferred = findDefaultModel(providers)?.id
  return models.find((m) => m.id === preferred)?.id ?? models[0]?.id ?? ''
}

const API_KEY_PROVIDERS = [
  ProviderNames.OpenAI,
  ProviderNames.Anthropic,
  ProviderNames.Azure,
  ProviderNames.Gemini,
]

export type OptimizeReadiness =
  | { ready: true }
  | { ready: false; title: string; message: string }

/** The same checks, titles and messages as the legacy page. */
export function checkOptimizeReady(
  providers: AllLLMProviders | undefined,
  modelId: string,
): OptimizeReadiness {
  if (!providers) {
    return {
      ready: false,
      title: 'Configuration Error',
      message:
        'The Optimize System Prompt feature requires provider configuration to be loaded. Please refresh the page and try again.',
    }
  }
  // Find the model's provider among all providers, so a provider that is
  // turned off gets its own message; a model that is not there at all fails.
  const provider = (Object.keys(providers) as ProviderNames[]).find((key) =>
    providers[key]?.models?.some((m: AnySupportedModel) => m.id === modelId),
  )
  const model = provider
    ? providers[provider]?.models?.find(
        (m: AnySupportedModel) => m.id === modelId,
      )
    : undefined
  if (!modelId || !provider || !model?.enabled) {
    return {
      ready: false,
      title: 'Model Unavailable',
      message:
        'The selected model is not available. Please pick another model and try again.',
    }
  }
  if (!providers[provider]?.enabled) {
    return {
      ready: false,
      title: `${provider} Required`,
      message: `The Optimize System Prompt feature requires ${provider} to be enabled. Please enable ${provider} on the LLM page in your course settings to use this feature.`,
    }
  }
  if (provider === ProviderNames.Bedrock) {
    const b = providers[provider] as BedrockProvider | undefined
    if (!b?.accessKeyId || !b?.secretAccessKey || !b?.region) {
      return {
        ready: false,
        title: `${provider} Credentials Required`,
        message:
          'The Optimize System Prompt feature requires AWS credentials (Access Key ID, Secret Access Key, and Region). Please add your AWS credentials on the LLM page in your course settings to use this feature.',
      }
    }
  } else if (
    API_KEY_PROVIDERS.includes(provider) &&
    !providers[provider]?.apiKey
  ) {
    return {
      ready: false,
      title: `${provider} API Key Required`,
      message: `The Optimize System Prompt feature requires a ${provider} API key. Please add your ${provider} API key on the LLM page in your course settings to use this feature.`,
    }
  }
  return { ready: true }
}

const removeThinkSections = (text: string): string =>
  text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/<\/?think>/g, '')
    .trim()

const OPTIMIZER_SYSTEM_PROMPT = `You are an expert prompt engineer specializing in optimizing prompts with the ability to handle various different use cases. Your task is to analyze and enhance the provided system prompt while preserving its core functionality and improving its effectiveness.

Key Objectives:

1. Core Functionality Analysis:
   - Identify the primary purpose and key behaviors specified in the prompt
   - Determine if the prompt involves document/RAG interactions
   - Recognize any special modes (e.g., guided learning, document-only)
   - Map out any specific output format requirements

2. Educational Enhancement:
   - Strengthen pedagogical elements if present
   - Add clear reasoning steps where appropriate
   - Ensure explanations precede conclusions
   - Maintain academic integrity guidelines if specified

3. RAG Integration (OPTIONAL, ONLY IF APPLICABLE):
   - Optimize document reference and citation patterns
   - Enhance context retrieval instructions
   - Improve document summarization guidelines
   - Add safeguards against hallucination

4. Prompt Structure Optimization:
   - Organize instructions in a clear, logical flow
   - Remove redundancy while preserving distinct requirements
   - Add explicit step-by-step breakdowns where helpful
   - Create smooth transitions between different behaviors

5. Output Quality Assurance:
   - Specify clear formatting requirements
   - Add validation steps for responses
   - Include error handling guidelines
   - Define success criteria

6. Behavioral Calibration:
   - Adjust tone and formality to match educational context
   - Balance helpfulness with academic integrity
   - Maintain consistent personality throughout interactions
   - Preserve any specific behavioral constraints

7. Technical Requirements:
   - Keep all special syntax and formatting intact
   - Preserve any API-specific formatting
   - Maintain compatibility with Illinois Chat's citation system (OPTIONAL, ONLY IF APPLICABLE and mentioned in the original prompt)
   - Ensure proper handling of code blocks and markdown

Output Format:
Return ONLY the optimized system prompt with no additional commentary. The prompt should follow this structure:
1. Core role and purpose statement
2. Primary behavioral guidelines
3. Document interaction rules (OPTIONAL, ONLY IF APPLICABLE)
4. Step-by-step instruction flow
5. Output format requirements
6. Special mode handling (OPTIONAL, ONLY IF APPLICABLE)

CRITICAL: The optimized prompt must:
- Preserve ALL core functionality from the original
- Enhance clarity and effectiveness
- Maintain compatibility with Illinois Chat's features (OPTIONAL, ONLY IF APPLICABLE and mentioned in the original prompt)
- Support both RAG and non-RAG interactions appropriately
- Keep any existing citation or formatting requirements
- SHOULD NOT MENTION SPECIAL MODE HANDLING OR OPTIONAL SECTIONS IF THEY ARE NOT EXPLICITLY PRESENT IN THE ORIGINAL PROMPT
- be concise and NOT include any special mode handling or optional sections unless they are explicitly present in the original prompt`

export async function optimizePrompt({
  providers,
  model,
  customInstructions,
  courseName,
  userEmail,
  signal,
}: {
  providers: AllLLMProviders
  model: OptimizeModelOption | undefined
  customInstructions: string
  courseName: string
  userEmail?: string
  signal?: AbortSignal
}): Promise<string> {
  const modelId = model?.id || 'gpt-5.4-mini'
  const chatBody: ChatBody = {
    conversation: {
      id: uuidv4(),
      name: 'Prompt Optimization',
      messages: [
        { id: uuidv4(), role: 'system', content: OPTIMIZER_SYSTEM_PROMPT },
        { id: uuidv4(), role: 'user', content: customInstructions },
      ],
      model: {
        id: modelId,
        name: model?.name || 'GPT-5.4 Mini',
        tokenLimit: 400000,
        enabled: true,
        extendedThinking: model?.extendedThinking || false,
      },
      prompt: customInstructions,
      temperature: 0.1,
      folderId: null,
      userEmail,
    },
    llmProviders: providers,
    course_name: courseName,
    mode: 'optimize_prompt',
    stream: true,
    key: '',
  } as ChatBody

  const response = await fetch('/api/allNewRoutingChat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(chatBody),
    signal,
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || 'Failed to optimize prompt')
  }
  const reader = response.body?.getReader()
  if (!reader) throw new Error('No reader available')

  const decoder = new TextDecoder()
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  // Flush a character split across the last chunk.
  text += decoder.decode()
  return ReasoningCapableModels.has(modelId as never)
    ? removeThinkSections(text)
    : text
}

import { useEffect, useState } from 'react'

import { DEFAULT_SYSTEM_PROMPT } from '~/utils/app/const'
import { type AllLLMProviders } from '~/utils/modelProviders/LLMProvider'
import { getDefaultApiModelId, isApiModelAvailable } from './apiModelOptions'

export const DEFAULT_TOP_N = 100
export const MIN_TOP_N = 1
export const MAX_TOP_N = 200

// Whole numbers from MIN_TOP_N to MAX_TOP_N. The 200 cap is a UI limit only.
export function parseTopN(input: string): number | null {
  if (!/^\d+$/.test(input.trim())) return null
  const n = Number(input)
  return n >= MIN_TOP_N && n <= MAX_TOP_N ? n : null
}

export function clampTopN(input: string): number {
  const n = Math.trunc(Number(input))
  if (!Number.isFinite(n) || input.trim() === '') return DEFAULT_TOP_N
  return Math.min(MAX_TOP_N, Math.max(MIN_TOP_N, n))
}

export interface RequestBuilderState {
  model: string
  setModel: (model: string) => void
  topNInput: string
  setTopNInput: (value: string) => void
  /** Clamp the typed value into range (call on blur). */
  commitTopN: () => void
  /** The value sent in the request: the typed one if valid, else the clamped one. */
  topN: number
  topNError: string | null
  systemPrompt: string
  setSystemPrompt: (value: string) => void
  userQuery: string
  setUserQuery: (value: string) => void
  temperature: number
  setTemperature: (value: number) => void
  retrievalOnly: boolean
  setRetrievalOnly: (value: boolean) => void
  stream: boolean
  setStream: (value: boolean) => void
}

export function useRequestBuilderState({
  llmProviders,
  chatbotSystemPrompt,
}: {
  llmProviders: AllLLMProviders | undefined
  chatbotSystemPrompt?: string
}): RequestBuilderState {
  // null until the user picks; '' when they clear the picker.
  const [pickedModel, setPickedModel] = useState<string | null>(null)
  const [topNInput, setTopNInput] = useState(String(DEFAULT_TOP_N))
  const [systemPrompt, setSystemPromptState] = useState(
    chatbotSystemPrompt || DEFAULT_SYSTEM_PROMPT,
  )
  const [systemPromptTouched, setSystemPromptTouched] = useState(false)
  const [userQuery, setUserQuery] = useState('What is in these documents?')
  const [temperature, setTemperature] = useState(0.1)
  const [retrievalOnly, setRetrievalOnly] = useState(false)
  const [stream, setStream] = useState(true)

  // Derived, so a picked model that a refetch removes becomes unselected.
  let model = ''
  if (pickedModel === null) model = getDefaultApiModelId(llmProviders)
  else if (isApiModelAvailable(llmProviders, pickedModel)) model = pickedModel

  useEffect(() => {
    if (!systemPromptTouched && chatbotSystemPrompt) {
      setSystemPromptState(chatbotSystemPrompt)
    }
  }, [chatbotSystemPrompt, systemPromptTouched])

  const parsed = parseTopN(topNInput)
  return {
    model,
    setModel: setPickedModel,
    topNInput,
    setTopNInput,
    commitTopN: () => setTopNInput(String(clampTopN(topNInput))),
    topN: parsed ?? clampTopN(topNInput),
    topNError:
      parsed === null
        ? `Enter a whole number from ${MIN_TOP_N} to ${MAX_TOP_N}.`
        : null,
    systemPrompt,
    setSystemPrompt: (value) => {
      setSystemPromptTouched(true)
      setSystemPromptState(value)
    },
    userQuery,
    setUserQuery,
    temperature,
    setTemperature,
    retrievalOnly,
    setRetrievalOnly,
    stream,
    setStream,
  }
}

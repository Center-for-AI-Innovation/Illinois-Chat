import { useEffect, useState } from 'react'

import { type AllLLMProviders } from '~/utils/modelProviders/LLMProvider'
import { getDefaultApiModelId } from './apiModelOptions'

export const DEFAULT_TOP_N = 100
export const MIN_TOP_N = 1
export const MAX_TOP_N = 200
export const DEFAULT_SYSTEM_PROMPT =
  'You are a helpful AI assistant. Follow instructions carefully. Respond using markdown.'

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
  const [model, setModelState] = useState('')
  const [modelTouched, setModelTouched] = useState(false)
  const [topNInput, setTopNInput] = useState(String(DEFAULT_TOP_N))
  const [systemPrompt, setSystemPromptState] = useState(
    chatbotSystemPrompt || DEFAULT_SYSTEM_PROMPT,
  )
  const [systemPromptTouched, setSystemPromptTouched] = useState(false)
  const [userQuery, setUserQuery] = useState('What is in these documents?')
  const [temperature, setTemperature] = useState(0.1)
  const [retrievalOnly, setRetrievalOnly] = useState(false)
  const [stream, setStream] = useState(true)

  // Start on the chatbot's default model once the providers load.
  useEffect(() => {
    if (!modelTouched) setModelState(getDefaultApiModelId(llmProviders))
  }, [llmProviders, modelTouched])

  useEffect(() => {
    if (!systemPromptTouched && chatbotSystemPrompt) {
      setSystemPromptState(chatbotSystemPrompt)
    }
  }, [chatbotSystemPrompt, systemPromptTouched])

  const parsed = parseTopN(topNInput)
  return {
    model,
    setModel: (value) => {
      setModelTouched(true)
      setModelState(value)
    },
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

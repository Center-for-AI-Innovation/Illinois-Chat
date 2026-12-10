import { useCallback, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useFetchLLMProviders } from '~/hooks/queries/useFetchLLMProviders'
import { useUpdateProjectLLMProviders } from '~/hooks/queries/useUpdateProjectLLMProviders'
import {
  type AllLLMProviders,
  type AnySupportedModel,
  type AzureProvider,
  type BaseLLMProvider,
  type BedrockProvider,
  type LLMProvider,
  type ProviderNames,
} from '~/utils/modelProviders/LLMProvider'
import { showToast } from '~/utils/toastUtils'
import { withDefaultModel } from './withDefaultModel'

/** Credential / connection fields a provider card can save. */
export type ProviderFieldValues = Partial<
  Pick<BaseLLMProvider, 'apiKey' | 'baseUrl'> &
    Pick<AzureProvider, 'AzureEndpoint' | 'AzureDeployment'> &
    Pick<
      BedrockProvider,
      'region' | 'accessKeyId' | 'secretAccessKey' | 'inferenceProfileArn'
    >
>

function updateProvider(
  providers: AllLLMProviders,
  key: ProviderNames,
  update: (provider: LLMProvider) => LLMProvider,
): AllLLMProviders {
  const provider = providers[key]
  return provider ? { ...providers, [key]: update(provider) } : providers
}

export function useAIModelsSettings(projectName: string) {
  const queryClient = useQueryClient()
  const query = useFetchLLMProviders({ projectName })
  // mutateAsync is stable across renders, unlike the mutation object.
  const { mutateAsync } = useUpdateProjectLLMProviders(queryClient)

  const latestRef = useRef<AllLLMProviders | null>(null)
  // Shown while saves are pending, so a refetch can't flash old values.
  const [pending, setPending] = useState<AllLLMProviders | null>(null)
  const savedRef = useRef<AllLLMProviders | null>(null)
  const inFlightRef = useRef(0)
  const roundErrorRef = useRef<string | null>(null)

  const commit = useCallback(
    async (
      apply: (providers: AllLLMProviders) => AllLLMProviders,
    ): Promise<boolean> => {
      const queryKey = ['projectLLMProviders', projectName]
      const cached = queryClient.getQueryData<AllLLMProviders>(queryKey)
      const prev = latestRef.current ?? cached
      if (!prev) return false

      if (inFlightRef.current === 0) savedRef.current = cached ?? null

      const next = apply(prev)
      latestRef.current = next
      setPending(next)
      inFlightRef.current += 1
      queryClient.setQueryData(queryKey, next)

      let ok = false
      try {
        await mutateAsync({ projectName, llmProviders: next })
        savedRef.current = next
        ok = true
        // The mutation's onError (from an overlapping failed save) may have
        // written its stale snapshot over our newer optimistic state.
        if (latestRef.current)
          queryClient.setQueryData(queryKey, latestRef.current)
      } catch (error) {
        roundErrorRef.current =
          error instanceof Error ? error.message : String(error)
        // Roll the cache back ourselves, but only when no later action is
        // still pending: those carry their own optimistic state.
        if (inFlightRef.current === 1 && savedRef.current) {
          latestRef.current = savedRef.current
          queryClient.setQueryData(queryKey, savedRef.current)
        } else if (latestRef.current) {
          // Re-assert the pending state over onError's stale snapshot.
          queryClient.setQueryData(queryKey, latestRef.current)
        }
      } finally {
        inFlightRef.current -= 1
        if (inFlightRef.current === 0) {
          latestRef.current = null
          setPending(null)
          // One toast each time the pending actions drain to zero, however many
          // actions (or requests) that covered.
          const failure = roundErrorRef.current
          roundErrorRef.current = null
          showToast(
            failure === null
              ? {
                  title: 'Updated LLM providers',
                  message:
                    "Now your project's users can use the supplied LLMs!",
                  type: 'success',
                }
              : {
                  title: 'Error updating LLM providers',
                  message: `Some changes may not have saved: ${failure}`,
                  type: 'error',
                },
          )
        }
      }
      return ok
    },
    [mutateAsync, projectName, queryClient],
  )

  const toggleProvider = useCallback(
    (provider: ProviderNames, enabled: boolean) =>
      commit((providers) =>
        updateProvider(providers, provider, (p) => ({ ...p, enabled })),
      ),
    [commit],
  )

  const toggleModel = useCallback(
    (provider: ProviderNames, modelId: string, enabled: boolean) =>
      commit((providers) =>
        updateProvider(
          providers,
          provider,
          (p) =>
            ({
              ...p,
              models: p.models?.map((m: AnySupportedModel) =>
                m.id === modelId ? { ...m, enabled } : m,
              ),
            }) as LLMProvider,
        ),
      ),
    [commit],
  )

  const setDefaultModel = useCallback(
    (model: { id: string; provider: ProviderNames }) =>
      commit((providers) => withDefaultModel(providers, model)),
    [commit],
  )

  const saveProviderFields = useCallback(
    (provider: ProviderNames, values: ProviderFieldValues) =>
      commit((providers) =>
        updateProvider(
          providers,
          provider,
          (p) => ({ ...p, ...values }) as LLMProvider,
        ),
      ),
    [commit],
  )

  return {
    llmProviders: pending ?? query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    toggleProvider,
    toggleModel,
    setDefaultModel,
    saveProviderFields,
  }
}

export type AIModelsSettings = ReturnType<typeof useAIModelsSettings>

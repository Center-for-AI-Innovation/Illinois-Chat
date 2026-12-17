import { useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useFetchCourseMetadata } from '~/hooks/queries/useFetchCourseMetadata'
import { useFetchLLMProviders } from '~/hooks/queries/useFetchLLMProviders'
import { type CourseMetadata } from '~/types/courseMetadata'
import { callSetCourseMetadata } from '~/utils/apiUtils'
import { showToast } from '~/utils/toastUtils'
import {
  composeSystemPrompt,
  splitSystemPrompt,
  type PromptSettings,
} from './promptModules'

type CachedMetadata = {
  courseMetadata: CourseMetadata
  lastAccessedAt: string | null
}

/** Settings the page owns, read from the stored course metadata. */
export function settingsFromMetadata(
  metadata: CourseMetadata | undefined,
): PromptSettings {
  return {
    guidedLearning: metadata?.guidedLearning ?? false,
    documentsOnly: metadata?.documentsOnly ?? false,
    disableCitations: metadata?.disableCitations ?? false,
    systemPromptOnly: metadata?.systemPromptOnly ?? false,
    agentMode: metadata?.agent_mode_enabled ?? false,
  }
}

export function usePromptingSettings(courseName: string) {
  const queryClient = useQueryClient()
  const metadataQuery = useFetchCourseMetadata({ courseName })
  const providersQuery = useFetchLLMProviders({ projectName: courseName })
  const metadataKey = useMemo(
    () => ['courseMetadataWithAccess', courseName],
    [courseName],
  )

  const metadata = metadataQuery.data
  const settings = useMemo(() => settingsFromMetadata(metadata), [metadata])
  // The custom instructions as last saved.
  const customInstructions = useMemo(
    () => splitSystemPrompt(metadata?.system_prompt),
    [metadata?.system_prompt],
  )
  const smartDocumentSearch = !(
    metadata?.vector_search_rewrite_disabled ?? false
  )

  const patchCache = useCallback(
    (changes: Partial<CourseMetadata>) =>
      queryClient.setQueryData<CachedMetadata>(metadataKey, (old) =>
        old
          ? { ...old, courseMetadata: { ...old.courseMetadata, ...changes } }
          : old,
      ),
    [metadataKey, queryClient],
  )

  // Shows the new values at once, saves them, and puts back only the changed
  // fields if the save fails.
  const save = useCallback(
    async (
      changes: Partial<CourseMetadata>,
      title: string,
    ): Promise<boolean> => {
      const current = queryClient.getQueryData<CachedMetadata>(metadataKey)
      if (!current) return false
      const previous: Record<string, unknown> = {}
      for (const key of Object.keys(changes)) {
        previous[key] = (
          current.courseMetadata as unknown as Record<string, unknown>
        )[key]
      }
      patchCache(changes)
      const ok = await callSetCourseMetadata(courseName, changes)
      if (ok) {
        showToast({
          title,
          message: 'Your chatbot now uses the updated settings.',
          type: 'success',
        })
      } else {
        patchCache(previous as Partial<CourseMetadata>)
        showToast({
          title: 'Error updating settings',
          message: 'The change could not be saved. Please try again.',
          type: 'error',
        })
      }
      return ok
    },
    [courseName, metadataKey, patchCache, queryClient],
  )

  // A switch or radio changed: save it with the prompt rebuilt for it.
  const updateModule = useCallback(
    (
      update: Partial<
        Pick<
          PromptSettings,
          | 'guidedLearning'
          | 'documentsOnly'
          | 'disableCitations'
          | 'systemPromptOnly'
        >
      >,
      title: string,
    ) =>
      save(
        {
          ...update,
          system_prompt: composeSystemPrompt(
            { ...settings, ...update },
            customInstructions,
          ),
        },
        title,
      ),
    [customInstructions, save, settings],
  )

  const saveCustomInstructions = useCallback(
    (text: string) =>
      save(
        { system_prompt: composeSystemPrompt(settings, text) },
        'Custom prompt updated',
      ),
    [save, settings],
  )

  const setSmartDocumentSearch = useCallback(
    (on: boolean) =>
      save(
        { vector_search_rewrite_disabled: !on },
        `Smart Document Search ${on ? 'enabled' : 'disabled'}`,
      ),
    [save],
  )

  const setAgentMode = useCallback(
    (on: boolean) =>
      save(
        { agent_mode_enabled: on },
        `Agent Mode ${on ? 'enabled' : 'disabled'}`,
      ),
    [save],
  )

  // The same fields the legacy reset clears; the server then uses the core alone.
  const resetAll = useCallback(
    () =>
      save(
        {
          system_prompt: null,
          guidedLearning: false,
          documentsOnly: false,
          disableCitations: false,
          systemPromptOnly: false,
        },
        'Prompting settings reset',
      ),
    [save],
  )

  return {
    isLoading: metadataQuery.isLoading,
    isError: metadataQuery.isError,
    metadata,
    settings,
    customInstructions,
    smartDocumentSearch,
    llmProviders: providersQuery.data,
    providersLoading: providersQuery.isLoading,
    setGuidedLearning: (on: boolean) =>
      updateModule(
        { guidedLearning: on },
        `Guided Learning ${on ? 'enabled' : 'disabled'}`,
      ),
    setDocumentsOnly: (on: boolean) =>
      updateModule(
        { documentsOnly: on },
        `Document-Based References Only ${on ? 'enabled' : 'disabled'}`,
      ),
    setDisableCitations: (disable: boolean) =>
      updateModule(
        { disableCitations: disable },
        disable ? 'Sources will not be cited' : 'Sources will always be cited',
      ),
    setBypass: (on: boolean) =>
      updateModule(
        { systemPromptOnly: on },
        `Bypass Illinois Chat's internal prompting ${on ? 'enabled' : 'disabled'}`,
      ),
    setSmartDocumentSearch,
    setAgentMode,
    saveCustomInstructions,
    resetAll,
  }
}

export type PromptingSettings = ReturnType<typeof usePromptingSettings>

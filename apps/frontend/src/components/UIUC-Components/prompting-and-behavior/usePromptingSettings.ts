import { useCallback, useMemo, useRef, useState } from 'react'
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
  const savedCustomInstructions = useMemo(
    () => splitSystemPrompt(metadata?.system_prompt),
    [metadata?.system_prompt],
  )
  const smartDocumentSearch = !(
    metadata?.vector_search_rewrite_disabled ?? false
  )

  // Unsaved text in the custom instructions box; null means "as saved". It is
  // saved along with any switch change, so the page never saves older text
  // than the preview shows.
  const [draft, setDraftState] = useState<string | null>(null)
  const draftRef = useRef<string | null>(null)
  const setDraft = useCallback((text: string | null) => {
    draftRef.current = text
    setDraftState(text)
  }, [])
  const customInstructions = draft ?? savedCustomInstructions

  // Saves go out one at a time, in click order, each built from the latest
  // pending state. The server merges fields with a read-modify-write, so two
  // requests in flight could drop each other's fields.
  const latestRef = useRef<CourseMetadata | null>(null)
  const savedRef = useRef<CourseMetadata | null>(null)
  const inFlightRef = useRef(0)
  const failedRef = useRef(false)
  // Every field changed since the last confirmed state. Each request sends
  // all of them, so a failed save cannot leave a later one half applied (e.g.
  // a prompt that holds a block whose switch was never saved).
  const roundRef = useRef<Partial<CourseMetadata>>({})
  const chainRef = useRef<Promise<unknown>>(Promise.resolve())

  const writeCache = useCallback(
    (next: CourseMetadata) =>
      queryClient.setQueryData<CachedMetadata>(metadataKey, (old) =>
        old ? { ...old, courseMetadata: next } : old,
      ),
    [metadataKey, queryClient],
  )

  // `build` runs against the latest pending state when the click happens.
  const save = useCallback(
    (
      build: (latest: CourseMetadata) => Partial<CourseMetadata>,
      title: string,
    ): Promise<boolean> => {
      const cached = queryClient.getQueryData<CachedMetadata>(metadataKey)
      const prev = latestRef.current ?? cached?.courseMetadata
      if (!prev) {
        showToast({
          title: 'Error updating settings',
          message: 'Settings are still loading. Please try again.',
          type: 'error',
        })
        return Promise.resolve(false)
      }
      if (inFlightRef.current === 0) {
        savedRef.current = cached?.courseMetadata ?? prev
        failedRef.current = false
        roundRef.current = {}
        // A refetch still running must not land on top of this round.
        void queryClient.cancelQueries({ queryKey: metadataKey })
      }
      const changes = { ...roundRef.current, ...build(prev) }
      roundRef.current = changes
      const next = { ...prev, ...changes }
      latestRef.current = next
      inFlightRef.current += 1
      writeCache(next)

      const run = async (): Promise<boolean> => {
        let ok = false
        try {
          ok = await callSetCourseMetadata(courseName, changes)
        } catch {
          ok = false
        }
        // Each request carries everything pending, so the last one decides.
        failedRef.current = !ok
        if (ok) {
          savedRef.current = { ...(savedRef.current ?? next), ...changes }
          if (latestRef.current) writeCache(latestRef.current)
        }
        inFlightRef.current -= 1
        if (inFlightRef.current === 0) {
          const failed = failedRef.current
          failedRef.current = false
          roundRef.current = {}
          if (failed && savedRef.current) {
            // Go back to what was last confirmed and reload the real state.
            writeCache(savedRef.current)
            void queryClient.invalidateQueries({ queryKey: metadataKey })
          }
          latestRef.current = null
        }
        showToast(
          ok
            ? {
                title,
                message: 'Your chatbot now uses the updated settings.',
                type: 'success',
              }
            : {
                title: 'Error updating settings',
                message: 'The change could not be saved. Please try again.',
                type: 'error',
              },
        )
        return ok
      }
      const result = chainRef.current.then(run, run)
      chainRef.current = result
      return result
    },
    [courseName, metadataKey, queryClient, writeCache],
  )

  // A switch or radio changed: save it with the prompt rebuilt for it, from
  // the text now in the box.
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
    ) => {
      const text = draftRef.current
      const ok = save(
        (latest) => ({
          ...update,
          system_prompt: composeSystemPrompt(
            { ...settingsFromMetadata(latest), ...update },
            text ?? splitSystemPrompt(latest.system_prompt),
          ),
        }),
        title,
      )
      void ok.then((saved) => {
        // The box held this text, so it is saved now.
        if (saved && text !== null && draftRef.current === text) setDraft(null)
      })
      return ok
    },
    [save, setDraft],
  )

  const saveCustomInstructions = useCallback(
    async (text: string) => {
      const ok = await save(
        (latest) => ({
          system_prompt: composeSystemPrompt(
            settingsFromMetadata(latest),
            text,
          ),
        }),
        'Custom prompt updated',
      )
      if (ok && draftRef.current === text) setDraft(null)
      return ok
    },
    [save, setDraft],
  )

  const setSmartDocumentSearch = useCallback(
    (on: boolean) =>
      save(
        () => ({ vector_search_rewrite_disabled: !on }),
        `Smart Document Search ${on ? 'enabled' : 'disabled'}`,
      ),
    [save],
  )

  const setAgentMode = useCallback(
    (on: boolean) =>
      save(
        () => ({ agent_mode_enabled: on }),
        `Agent Mode ${on ? 'enabled' : 'disabled'}`,
      ),
    [save],
  )

  // The same fields the legacy reset clears; the server then uses the core alone.
  const resetAll = useCallback(async () => {
    const ok = await save(
      () => ({
        system_prompt: null,
        guidedLearning: false,
        documentsOnly: false,
        disableCitations: false,
        systemPromptOnly: false,
      }),
      'Prompting settings reset',
    )
    if (ok) setDraft(null)
    return ok
  }, [save, setDraft])

  return {
    isLoading: metadataQuery.isLoading,
    isError: metadataQuery.isError,
    metadata,
    settings,
    customInstructions,
    setDraft,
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

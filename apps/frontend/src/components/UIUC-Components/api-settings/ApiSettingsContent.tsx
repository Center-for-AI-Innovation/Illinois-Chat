import { useMemo } from 'react'
import { ArrowUpRight } from 'lucide-react'

import { buttonVariants } from '@/components/shadcn/ui/button'
import { useFetchCourseMetadata } from '~/hooks/queries/useFetchCourseMetadata'
import { useFetchLLMProviders } from '~/hooks/queries/useFetchLLMProviders'
import { getApiModelOptions } from './apiModelOptions'
import { ApiKeyAliasCard } from './ApiKeyAliasCard'
import { EndpointDetails } from './EndpointDetails'
import { ExampleCall } from './ExampleCall'
import { RequestBuilderOptions } from './RequestBuilderOptions'
import { useRequestBuilderState } from './useRequestBuilderState'

export const API_DOCS_URL = 'https://docs.chat.illinois.edu/api/chat/'

// Settings > API. The key is an account-level alias; the builder card holds
// everything specific to this chatbot.
export function ApiSettingsContent({ courseName }: { courseName: string }) {
  const {
    data: llmProviders,
    isLoading: providersLoading,
    // Unlike isError, false when a refetch fails but models are cached.
    isLoadingError: providersError,
  } = useFetchLLMProviders({ projectName: courseName })
  const { data: metadata } = useFetchCourseMetadata({ courseName })
  const state = useRequestBuilderState({
    llmProviders,
    chatbotSystemPrompt: metadata?.system_prompt ?? undefined,
  })
  const modelGroups = useMemo(
    () => getApiModelOptions(llmProviders),
    [llmProviders],
  )
  // Rendered only inside AdminLayout, which never server-renders its children.
  const baseUrl = useMemo(() => window.location.origin, [])

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-1 pt-10 pr-14 pb-5 pl-10">
        <h1 className="text-foreground text-3xl leading-9 font-bold">API</h1>
        <p className="text-muted-foreground text-base leading-6">
          Call {courseName} from your own code or scripts.
        </p>
      </div>

      <div className="flex flex-col gap-10 px-10 pt-6 pb-8">
        <ApiKeyAliasCard courseName={courseName} />

        <section
          aria-labelledby="api-request-builder"
          className="bg-card flex flex-col gap-5 rounded-xl border p-6"
        >
          <div className="flex items-start justify-between gap-6">
            <div className="flex flex-col gap-1">
              <h2
                id="api-request-builder"
                className="text-lg leading-7 font-semibold"
              >
                Request builder
              </h2>
              <p className="text-muted-foreground text-sm leading-5">
                Choose options and the example call updates to match. Prefilled
                for {courseName}.
              </p>
            </div>
            <a
              href={API_DOCS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              API docs
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>

          <EndpointDetails courseName={courseName} baseUrl={baseUrl} />
          <RequestBuilderOptions
            state={state}
            modelGroups={modelGroups}
            modelsStatus={
              providersError ? 'error' : providersLoading ? 'loading' : 'ready'
            }
          />
          <ExampleCall
            copyDisabled={state.topNError !== null}
            options={{
              model: state.model,
              systemPrompt: state.systemPrompt,
              userQuery: state.userQuery,
              temperature: state.temperature,
              retrievalOnly: state.retrievalOnly,
              stream: state.stream,
              courseName,
              topN: state.topN,
              baseUrl,
            }}
          />
        </section>
      </div>
    </div>
  )
}

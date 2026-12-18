import { type ReactNode } from 'react'
import { SquareTerminal } from 'lucide-react'

import { Separator } from '@/components/shadcn/ui/separator'
import { useFetchCourseMetadata } from '~/hooks/queries/useFetchCourseMetadata'
import { useFetchLLMProviders } from '~/hooks/queries/useFetchLLMProviders'
import { getApiModelOptions } from './apiModelOptions'
import { ApiKeyAliasCard } from './ApiKeyAliasCard'
import { EndpointDetails } from './EndpointDetails'
import { ExampleCall } from './ExampleCall'
import { RequestBuilderOptions } from './RequestBuilderOptions'
import { useRequestBuilderState } from './useRequestBuilderState'

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-foreground text-lg leading-7 font-semibold">
          {title}
        </h2>
        {description && (
          <p className="text-sm leading-5 text-(--foreground-subtle)">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  )
}

// Settings › API. The key is an account-level alias; everything else on the
// page is specific to this chatbot.
export function ApiSettingsContent({ courseName }: { courseName: string }) {
  const { data: llmProviders } = useFetchLLMProviders({
    projectName: courseName,
  })
  const { data: metadata } = useFetchCourseMetadata({ courseName })
  const state = useRequestBuilderState({
    llmProviders,
    chatbotSystemPrompt: metadata?.system_prompt ?? undefined,
  })

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2.5 pt-10 pr-14 pb-5 pl-10">
        <SquareTerminal aria-hidden="true" className="size-6" />
        <h1 className="text-foreground text-2xl leading-none font-semibold">
          API
        </h1>
      </div>

      <div className="flex flex-col gap-10 px-10 pt-6 pb-8">
        <ApiKeyAliasCard courseName={courseName} />
        <Separator />
        <Section
          title="This chatbot"
          description="Send the chatbot ID as course_name with every request."
        >
          <EndpointDetails
            courseName={courseName}
            baseUrl={window.location.origin}
          />
        </Section>
        <Separator />
        <Section
          title="Request builder"
          description="Change an option and the example call updates."
        >
          <RequestBuilderOptions
            state={state}
            modelGroups={getApiModelOptions(llmProviders)}
          />
        </Section>
        <Separator />
        <Section title="Example call">
          <ExampleCall
            options={{
              model: state.model,
              systemPrompt: state.systemPrompt,
              userQuery: state.userQuery,
              temperature: state.temperature,
              retrievalOnly: state.retrievalOnly,
              stream: state.stream,
              courseName,
              topN: state.topN,
              baseUrl: window.location.origin,
            }}
          />
        </Section>
      </div>
    </div>
  )
}

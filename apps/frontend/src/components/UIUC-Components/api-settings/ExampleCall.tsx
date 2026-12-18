import { useState } from 'react'

import { Tabs, TabsList, TabsTrigger } from '@/components/shadcn/ui/tabs'
import {
  buildApiSnippet,
  SNIPPET_LANGUAGES,
  type SnippetLanguage,
  type SnippetOptions,
} from './buildApiSnippet'
import { CodeBlock } from './CodeBlock'

// The snippet always uses the YOUR-API-KEY placeholder, never the real key.
// Without a model the snippet keeps a placeholder and Copy is disabled.
export function ExampleCall({ options }: { options: SnippetOptions }) {
  const [language, setLanguage] = useState<SnippetLanguage>('curl')
  const code = buildApiSnippet(language, options)

  return (
    <div className="flex flex-col gap-3">
      <Tabs
        value={language}
        onValueChange={(value) => setLanguage(value as SnippetLanguage)}
      >
        <TabsList aria-label="Language">
          {SNIPPET_LANGUAGES.map((l) => (
            <TabsTrigger key={l.value} value={l.value}>
              {l.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <CodeBlock code={code} disabled={!options.model} />
    </div>
  )
}

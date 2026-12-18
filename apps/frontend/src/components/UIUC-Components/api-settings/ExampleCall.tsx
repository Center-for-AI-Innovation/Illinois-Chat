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
// Without a model the snippet keeps a placeholder and Copy is disabled; the
// same goes for an invalid chunk count, which the snippet would otherwise
// silently replace.
export function ExampleCall({
  options,
  copyDisabled = false,
}: {
  options: SnippetOptions
  copyDisabled?: boolean
}) {
  const [language, setLanguage] = useState<SnippetLanguage>('curl')
  const code = buildApiSnippet(language, options)
  const label = SNIPPET_LANGUAGES.find((l) => l.value === language)?.label

  return (
    <div className="flex flex-col gap-2">
      <Tabs
        value={language}
        onValueChange={(value) => setLanguage(value as SnippetLanguage)}
      >
        <TabsList variant="line" aria-label="Language">
          {SNIPPET_LANGUAGES.map((l) => (
            <TabsTrigger key={l.value} value={l.value}>
              {l.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <CodeBlock
        code={code}
        language={label ?? language}
        disabled={!options.model || copyDisabled}
      />
      <p className="text-muted-foreground text-sm leading-5">
        Replace YOUR-API-KEY with your key from the card above before running.
      </p>
    </div>
  )
}

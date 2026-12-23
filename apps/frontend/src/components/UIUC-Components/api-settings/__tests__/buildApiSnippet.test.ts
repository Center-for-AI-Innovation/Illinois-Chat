import { describe, expect, it } from 'vitest'

import {
  buildApiSnippet,
  MODEL_PLACEHOLDER,
  type SnippetLanguage,
  type SnippetOptions,
} from '../buildApiSnippet'

const base: SnippetOptions = {
  model: 'gpt-4o-mini',
  systemPrompt: 'Be "nice"\nplease',
  userQuery: "What's up?",
  temperature: 0.3,
  retrievalOnly: false,
  stream: true,
  courseName: 'my-bot',
  topN: 150,
  baseUrl: 'https://chat.test',
}
const LANGS: SnippetLanguage[] = ['curl', 'python', 'node']

describe('buildApiSnippet', () => {
  it.each(LANGS)('%s maps every control to its request field', (lang) => {
    const s = buildApiSnippet(lang, base)
    expect(s).toContain('https://chat.test/api/chat-api/chat')
    expect(s).toContain('"model": "gpt-4o-mini"')
    expect(s).toContain('"course_name": "my-bot"')
    expect(s).toContain('"top_n": 150')
    expect(s).toContain('"temperature": 0.3')
    expect(s).toContain('"api_key": "YOUR-API-KEY"')
    expect(s.indexOf('"role": "system"')).toBeLessThan(
      s.indexOf('"role": "user"'),
    )
    expect(s).toContain('"stream": ' + (lang === 'python' ? 'True' : 'true'))
    expect(s).toContain(
      '"retrieval_only": ' + (lang === 'python' ? 'False' : 'false'),
    )
  })

  it.each(LANGS)('%s escapes quotes and newlines', (lang) => {
    const s = buildApiSnippet(lang, base)
    expect(s).toContain('Be \\"nice\\"\\nplease')
    if (lang === 'curl') expect(s).toContain(`What'"'"'s up?`)
    else expect(s).toContain("What's up?")
  })

  it.each(LANGS)(
    '%s leaves out temperature and stream in retrieval-only',
    (lang) => {
      const s = buildApiSnippet(lang, { ...base, retrievalOnly: true })
      expect(s).not.toContain('temperature')
      expect(s).not.toContain('"stream"')
      expect(s).toContain('"model": "gpt-4o-mini"')
      expect(s).toContain('"top_n": 150')
      expect(s).toContain(
        '"retrieval_only": ' + (lang === 'python' ? 'True' : 'true'),
      )
    },
  )

  it.each(LANGS)(
    '%s never contains a real key and only the placeholder',
    (lang) => {
      const s = buildApiSnippet(lang, base)
      expect(s).not.toContain('uc_')
      expect(s.match(/"api_key": "([^"]*)"/)?.[1]).toBe('YOUR-API-KEY')
    },
  )

  it.each(LANGS)(
    '%s uses the model placeholder, never an empty model',
    (lang) => {
      const s = buildApiSnippet(lang, { ...base, model: '' })
      expect(s).toContain(`"model": "${MODEL_PLACEHOLDER}"`)
      expect(s).not.toContain('"model": ""')
    },
  )

  it('formats whole temperatures with one decimal', () => {
    expect(buildApiSnippet('curl', { ...base, temperature: 1 })).toContain(
      '"temperature": 1.0',
    )
  })

  it('only changes syntax between languages (stream wiring)', () => {
    expect(buildApiSnippet('python', base)).toContain('stream=True')
    expect(buildApiSnippet('python', { ...base, stream: false })).not.toContain(
      'stream=True',
    )
  })
})

import { describe, expect, it, vi } from 'vitest'

import {
  CITATION_DISABLED_PROMPT,
  CITATION_GUIDELINES_PROMPT,
  DOCUMENT_FOCUS_PROMPT,
  GUIDED_LEARNING_PROMPT,
} from '~/utils/app/const'
import {
  buildFinalPromptSections,
  composeSystemPrompt,
  CORE_PROMPT,
  plainFinalPrompt,
  splitSystemPrompt,
  type PromptSettings,
} from '../promptModules'

vi.mock('~/pages/api/conversation', () => ({
  persistMessageServer: vi.fn(async () => undefined),
}))
vi.mock('~/pages/api/UIUC-api/getCourseMetadata', () => ({
  getCourseMetadata: vi.fn(async () => undefined),
}))

const base: PromptSettings = {
  guidedLearning: false,
  documentsOnly: false,
  disableCitations: false,
  systemPromptOnly: false,
  agentMode: false,
}
const count = (h: string, n: string) => h.split(n).length - 1

describe('splitSystemPrompt', () => {
  it('returns nothing for an empty or null prompt', () => {
    expect(splitSystemPrompt(null)).toBe('')
    expect(splitSystemPrompt(undefined)).toBe('')
    expect(splitSystemPrompt('')).toBe('')
  })

  it('strips the core and the module blocks when the prompt starts with the core', () => {
    const saved = `${CORE_PROMPT}\n\nBe kind.${GUIDED_LEARNING_PROMPT}${CITATION_GUIDELINES_PROMPT}`
    expect(splitSystemPrompt(saved)).toBe('Be kind.')
  })

  it('keeps a prompt that does not start with the core as custom instructions', () => {
    expect(
      splitSystemPrompt(`You are a CS tutor.${CITATION_DISABLED_PROMPT}`),
    ).toBe('You are a CS tutor.')
  })

  it('removes a module block that appears twice', () => {
    const saved = `${CORE_PROMPT}\n\nHi${DOCUMENT_FOCUS_PROMPT}${DOCUMENT_FOCUS_PROMPT}`
    expect(splitSystemPrompt(saved)).toBe('Hi')
  })
})

describe('composeSystemPrompt', () => {
  it('puts the core first, then custom instructions, then the module blocks', () => {
    const out = composeSystemPrompt(
      { ...base, guidedLearning: true, documentsOnly: true },
      'Custom',
    )
    expect(out.startsWith(`${CORE_PROMPT}\n\nCustom`)).toBe(true)
    expect(out.indexOf(GUIDED_LEARNING_PROMPT)).toBeGreaterThan(
      out.indexOf('Custom'),
    )
    expect(out.indexOf(DOCUMENT_FOCUS_PROMPT)).toBeGreaterThan(
      out.indexOf(GUIDED_LEARNING_PROMPT),
    )
    expect(out.endsWith(CITATION_GUIDELINES_PROMPT)).toBe(true)
  })

  it('swaps the citation block when the citation radio flips', () => {
    const on = composeSystemPrompt(base, 'x')
    const off = composeSystemPrompt({ ...base, disableCitations: true }, 'x')
    expect(count(on, CITATION_GUIDELINES_PROMPT)).toBe(1)
    expect(count(on, CITATION_DISABLED_PROMPT)).toBe(0)
    expect(count(off, CITATION_DISABLED_PROMPT)).toBe(1)
    expect(count(off, CITATION_GUIDELINES_PROMPT)).toBe(0)
  })

  it('saves only the custom instructions when Bypass is on', () => {
    expect(
      composeSystemPrompt(
        { ...base, systemPromptOnly: true, guidedLearning: true },
        ' Mine ',
      ),
    ).toBe('Mine')
  })

  it('round-trips every switch combination', () => {
    for (const g of [false, true])
      for (const d of [false, true])
        for (const c of [false, true])
          for (const b of [false, true]) {
            const s = {
              ...base,
              guidedLearning: g,
              documentsOnly: d,
              disableCitations: c,
              systemPromptOnly: b,
            }
            const saved = composeSystemPrompt(s, 'Custom text')
            expect(splitSystemPrompt(saved)).toBe('Custom text')
            if (!b) {
              expect(saved.includes(GUIDED_LEARNING_PROMPT)).toBe(g)
              expect(saved.includes(DOCUMENT_FOCUS_PROMPT)).toBe(d)
            }
          }
  })
})

describe('buildFinalPromptSections', () => {
  const ids = (s: PromptSettings, c = 'Custom') =>
    buildFinalPromptSections(s, c).map((x) => x.id)

  it('lists the sections in the order the server sends them', () => {
    expect(
      ids({
        ...base,
        guidedLearning: true,
        documentsOnly: true,
        agentMode: true,
      }),
    ).toEqual([
      'core',
      'custom',
      'guided-learning',
      'documents-only',
      'citations',
      'math',
      'agent-mode',
      'documents-retrieved',
    ])
  })

  it('omits empty custom instructions and the agent block when Agent Mode is off', () => {
    expect(ids(base, '  ')).toEqual([
      'core',
      'citations',
      'math',
      'documents-retrieved',
    ])
  })

  it('lists only what the server sends with Bypass on', () => {
    expect(
      ids({
        ...base,
        systemPromptOnly: true,
        guidedLearning: true,
        agentMode: true,
      }),
    ).toEqual(['custom', 'citations', 'agent-mode'])
  })

  it('uses the never-cite block when citations are off', () => {
    const s = buildFinalPromptSections({ ...base, disableCitations: true }, '')
    expect(s.find((x) => x.id === 'citations')?.text).toBe(
      CITATION_DISABLED_PROMPT.trim(),
    )
  })

  it('marks server-added blocks as fixed and joins plain text', () => {
    const s = buildFinalPromptSections({ ...base, agentMode: true }, 'Custom')
    expect(s.filter((x) => x.fixed).map((x) => x.id)).toEqual([
      'math',
      'agent-mode',
      'documents-retrieved',
    ])
    expect(plainFinalPrompt(s)).toContain('Custom')
  })
})

describe('matches what the server builds', () => {
  it('sends the same fixed blocks as _getSystemPrompt', async () => {
    const { _getSystemPrompt } = await import('~/app/utils/buildPromptUtils')
    for (const g of [false, true])
      for (const c of [false, true])
        for (const agent of [false, true]) {
          const s = {
            ...base,
            guidedLearning: g,
            disableCitations: c,
            agentMode: agent,
          }
          const saved = composeSystemPrompt(s, 'Custom')
          const server = await _getSystemPrompt({
            courseMetadata: {
              system_prompt: saved,
              guidedLearning: g,
              disableCitations: c,
              agent_mode_enabled: agent,
            } as never,
            conversation: {
              agentModeEnabled: agent,
              messages: [
                { role: 'user', content: 'q', contexts: [{ text: 'd' }] },
              ],
            } as never,
            projectName: 'P',
          })
          const preview = plainFinalPrompt(
            buildFinalPromptSections(s, 'Custom'),
          )
          // Same text; only the spacing between sections differs.
          const squash = (t: string) => t.replace(/\s+/g, ' ').trim()
          expect(squash(server)).toBe(squash(preview))
        }
  })
})

import { describe, expect, it, vi } from 'vitest'

import type { Conversation } from '~/types/chat'
import type { CourseMetadata } from '~/types/courseMetadata'

vi.mock('~/pages/api/conversation', () => ({
  persistMessageServer: vi.fn(async () => undefined),
}))
vi.mock('~/pages/api/UIUC-api/getCourseMetadata', () => ({
  getCourseMetadata: vi.fn(async () => undefined),
}))

const { _getSystemPrompt, getDefaultPostPrompt } = await import(
  '../buildPromptUtils'
)

// Snapshots pin the exact text the server sends for every switch combination,
// so moving the fixed blocks into promptBlocks.ts cannot change it.
describe('_getSystemPrompt output', () => {
  const flags = [false, true]
  for (const guidedLearning of flags)
    for (const documentsOnly of flags)
      for (const disableCitations of flags)
        for (const systemPromptOnly of flags)
          for (const agent of flags)
            for (const withDocs of flags) {
              const name = JSON.stringify({
                guidedLearning,
                documentsOnly,
                disableCitations,
                systemPromptOnly,
                agent,
                withDocs,
              })
              it(name, async () => {
                const courseMetadata = {
                  system_prompt: 'CUSTOM',
                  guidedLearning,
                  documentsOnly,
                  disableCitations,
                  systemPromptOnly,
                  agent_mode_enabled: agent,
                } as unknown as CourseMetadata
                const conversation = {
                  id: 'c',
                  name: 'P',
                  agentModeEnabled: agent,
                  messages: [
                    {
                      id: 'm',
                      role: 'user',
                      content: 'hi',
                      contexts: withDocs ? [{ text: 'x' }] : [],
                    },
                  ],
                } as unknown as Conversation
                const out = await _getSystemPrompt({
                  courseMetadata,
                  conversation,
                  projectName: 'P',
                })
                expect(out).toMatchSnapshot()
              })
            }

  it('default post prompt', () => {
    expect(getDefaultPostPrompt()).toMatchSnapshot()
  })
})

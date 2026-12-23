import {
  buildDocumentInstructions,
  getAgentModeSystemPrompt,
  MATH_NOTATION_PROMPT,
} from '~/app/utils/promptBlocks'
import {
  CITATION_DISABLED_PROMPT,
  CITATION_GUIDELINES_PROMPT,
  DEFAULT_SYSTEM_PROMPT,
  DOCUMENT_FOCUS_PROMPT,
  GUIDED_LEARNING_PROMPT,
} from '~/utils/app/const'

// Pure helpers (no React) for the Prompting and Behavior page. The saved
// `system_prompt` is the core prompt, then the custom instructions, then one
// block per module that is on. The legacy /prompt page writes the same blocks,
// so both pages and buildPromptUtils.ts keep reading the same field.

export interface PromptSettings {
  guidedLearning: boolean
  documentsOnly: boolean
  disableCitations: boolean
  /** "Bypass Illinois Chat's internal prompting". */
  systemPromptOnly: boolean
  agentMode: boolean
}

/** The module blocks that may be inside a saved prompt. */
const MODULE_BLOCKS = [
  GUIDED_LEARNING_PROMPT,
  DOCUMENT_FOCUS_PROMPT,
  CITATION_GUIDELINES_PROMPT,
  CITATION_DISABLED_PROMPT,
]

export const CORE_PROMPT = DEFAULT_SYSTEM_PROMPT ?? ''

const removeAll = (text: string, snippet: string) =>
  text.split(snippet).join('')

/**
 * The custom instructions inside a saved prompt: everything except the core
 * prompt and the module blocks. A saved prompt that does not start with the
 * core is treated as custom instructions in full, so it ends up under the core.
 */
export function splitSystemPrompt(saved: string | null | undefined): string {
  if (!saved) return ''
  let rest = MODULE_BLOCKS.reduce(removeAll, saved)
  if (CORE_PROMPT && rest.startsWith(CORE_PROMPT)) {
    rest = rest.slice(CORE_PROMPT.length)
  }
  return rest.trim()
}

/** The value to save as `system_prompt`. */
export function composeSystemPrompt(
  settings: PromptSettings,
  custom: string,
): string {
  const text = custom.trim()
  // Bypass: only the custom instructions are saved; the server still adds the
  // citation block and, with Agent Mode on, the Agent Mode instructions.
  if (settings.systemPromptOnly) return text
  return (
    CORE_PROMPT +
    (text ? `\n\n${text}` : '') +
    (settings.guidedLearning ? GUIDED_LEARNING_PROMPT : '') +
    (settings.documentsOnly ? DOCUMENT_FOCUS_PROMPT : '') +
    (settings.disableCitations
      ? CITATION_DISABLED_PROMPT
      : CITATION_GUIDELINES_PROMPT)
  )
}

export type PromptModuleId =
  | 'core'
  | 'custom'
  | 'guided-learning'
  | 'documents-only'
  | 'citations'
  | 'agent-mode'
  | 'documents-retrieved'
  | 'math'

export interface PromptSection {
  id: PromptModuleId
  label: string
  text: string
  /** True for text the server adds that the admin cannot edit. */
  fixed: boolean
  note?: string
}

/** The preview: the sections the server sends, in the order it sends them. */
export function buildFinalPromptSections(
  settings: PromptSettings,
  custom: string,
): PromptSection[] {
  const sections: PromptSection[] = []
  const saved = (
    id: PromptModuleId,
    label: string,
    text: string,
  ): PromptSection => ({ id, label, text: text.trim(), fixed: false })
  const added = (
    id: PromptModuleId,
    label: string,
    text: string,
    note?: string,
  ): PromptSection => ({ id, label, text: text.trim(), fixed: true, note })

  const bypass = settings.systemPromptOnly
  if (!bypass) {
    sections.push(
      saved('core', 'CORE ASSISTANT BEHAVIOR — ALWAYS ON', CORE_PROMPT),
    )
  }
  if (custom.trim()) {
    sections.push(saved('custom', 'CUSTOM INSTRUCTIONS', custom))
  }
  if (!bypass && settings.guidedLearning) {
    sections.push(
      saved('guided-learning', 'GUIDED LEARNING — ON', GUIDED_LEARNING_PROMPT),
    )
  }
  if (!bypass && settings.documentsOnly) {
    sections.push(
      saved(
        'documents-only',
        'DOCUMENT-BASED REFERENCES ONLY — ON',
        DOCUMENT_FOCUS_PROMPT,
      ),
    )
  }
  // The server always sends exactly one citation block.
  sections.push(
    settings.disableCitations
      ? saved(
          'citations',
          'CITATION HANDLING — NEVER CITE SOURCES',
          CITATION_DISABLED_PROMPT,
        )
      : saved(
          'citations',
          'CITATION HANDLING — ALWAYS CITE SOURCES',
          CITATION_GUIDELINES_PROMPT,
        ),
  )
  if (!bypass) {
    sections.push(added('math', 'MATH NOTATION', MATH_NOTATION_PROMPT))
  }
  if (settings.agentMode) {
    sections.push(
      added(
        'agent-mode',
        'AGENT MODE INSTRUCTIONS',
        getAgentModeSystemPrompt(),
        'Only in chats where Agent Mode is turned on',
      ),
    )
  }
  if (!bypass) {
    sections.push(
      added(
        'documents-retrieved',
        'DOCUMENT INSTRUCTIONS',
        buildDocumentInstructions({
          guidedLearning: settings.guidedLearning,
          documentsOnly: settings.documentsOnly,
          citationsDisabled: settings.disableCitations,
        }),
        'Only when documents are retrieved',
      ),
    )
  }
  return sections
}

/** The preview as plain text, without labels. */
export const plainFinalPrompt = (sections: PromptSection[]): string =>
  sections.map((s) => s.text).join('\n\n')

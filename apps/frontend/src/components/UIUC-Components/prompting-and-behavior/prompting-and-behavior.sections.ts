import { type AdminPageSection } from '~/components/UIUC-Components/admin-layout/admin-pages.types'

// Rendered as the page's section headings AND as the page's sub-items in the
// admin sidebar, so the two cannot drift apart.
export const PROMPTING_AND_BEHAVIOR_SECTIONS = [
  { id: 'system-prompt', title: 'System Prompt' },
  { id: 'instruction-modules', title: 'Instruction Modules' },
  { id: 'other-behavior', title: 'Other Behavior Settings' },
] as const satisfies readonly AdminPageSection[]

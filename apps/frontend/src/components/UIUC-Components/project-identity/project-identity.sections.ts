import { type AdminPageSection } from '~/components/UIUC-Components/admin-layout/admin-pages.types'

// Rendered as the page's section headings AND as the page's sub-items in the
// admin sidebar, so the two cannot drift apart.
export const PROJECT_IDENTITY_SECTIONS = [
  { id: 'branding-and-description', title: 'Branding and Description' },
  { id: 'greetings', title: 'Greetings' },
  { id: 'example-questions', title: 'Example Questions' },
] as const satisfies readonly AdminPageSection[]

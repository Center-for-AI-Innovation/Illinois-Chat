import { type AdminPageSection } from '~/components/UIUC-Components/admin-layout/admin-pages.types'

// Rendered as the page's section headings AND as the page's sub-items in the
// admin sidebar, so the two cannot drift apart.
export const ACCESS_AND_SHARING_SECTIONS = [
  { id: 'access-settings', title: 'Access Settings' },
  { id: 'members', title: 'Members' },
  { id: 'admins', title: 'Admins' },
] as const satisfies readonly AdminPageSection[]

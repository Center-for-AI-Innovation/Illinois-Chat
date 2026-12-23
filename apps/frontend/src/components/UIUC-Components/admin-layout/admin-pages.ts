import {
  Bot,
  ChartColumnBig,
  FileSpreadsheet,
  House,
  LockOpen,
  MessageSquareCode,
  SquareTerminal,
  Wrench,
} from 'lucide-react'

import { ACCESS_AND_SHARING_SECTIONS } from '~/components/UIUC-Components/access-and-sharing/access-and-sharing.sections'
import { AI_MODELS_SECTIONS } from '~/components/UIUC-Components/ai-models/ai-models.sections'
import { PROMPTING_AND_BEHAVIOR_SECTIONS } from '~/components/UIUC-Components/prompting-and-behavior/prompting-and-behavior.sections'
import { PROJECT_DATA_SECTIONS } from '~/components/UIUC-Components/project-data/project-data.sections'
import { type AdminPage } from './admin-pages.types'

// Single registry for the admin sidebar. Only pages that exist today are
// listed; a page gains sidebar sub-items by exporting a `sections` list and
// rendering its headings from it (see ai-models.sections.ts).
export const ADMIN_HOME_PAGE: AdminPage = {
  title: 'Dashboard',
  icon: House,
  path: 'dashboard',
}

export const ADMIN_SETTINGS_PAGES: AdminPage[] = [
  {
    title: 'Project Data',
    icon: FileSpreadsheet,
    path: 'project-data',
    sections: PROJECT_DATA_SECTIONS,
  },
  // Project Identity goes here in its own PR, following the Figma sidebar order.
  {
    title: 'User Access and Sharing',
    icon: LockOpen,
    path: 'access-and-sharing',
    sections: ACCESS_AND_SHARING_SECTIONS,
  },
  {
    title: 'AI Models (LLMs)',
    icon: Bot,
    path: 'ai-models',
    sections: AI_MODELS_SECTIONS,
  },
  {
    title: 'Prompting and Behavior',
    icon: MessageSquareCode,
    path: 'prompting-and-behavior',
    sections: PROMPTING_AND_BEHAVIOR_SECTIONS,
  },
  { title: 'Tools', icon: Wrench, path: 'tools' },
  { title: 'Usage Analysis', icon: ChartColumnBig, path: 'analysis' },
  { title: 'API', icon: SquareTerminal, path: 'api' },
]

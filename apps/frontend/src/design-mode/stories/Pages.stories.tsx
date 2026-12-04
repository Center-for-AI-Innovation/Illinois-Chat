import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { http, HttpResponse } from 'msw'
import type { CSSProperties } from 'react'
import { SiteHeader } from '~/components/Layout/SiteHeader'
import {
  getSiteHeaderOffset,
  getSiteNavbarHeight,
} from '~/components/Layout/site-header-routes'
import ChatbotsHubPage from '~/pages/chatbots'
import CourseChatPage from '~/pages/[course_name]/chat'
import DashboardPage from '~/pages/[course_name]/dashboard'
import AnalysisPage from '~/pages/[course_name]/analysis'

/**
 * Whole pages, rendered with the same fixtures as `npm run design`. Use the
 * toolbar to switch the signed-in user and theme.
 */
const meta = {
  title: 'Pages',
  parameters: { layout: 'fullscreen' },
  decorators: [
    // The same layout tokens _app sets, so full-height pages size correctly.
    (Story, context) => {
      const pathname =
        (context.parameters.nextjs?.router?.pathname as string | undefined) ??
        '/'
      const layoutTokens = {
        '--navbar-height': getSiteNavbarHeight(pathname),
        '--page-viewport-height':
          'calc(var(--viewport-height) - var(--navbar-height))',
        '--site-header-offset': getSiteHeaderOffset(pathname),
      } as CSSProperties
      return (
        <div style={layoutTokens}>
          <SiteHeader />
          <Story />
        </div>
      )
    },
  ],
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const route = (pathname: string, query: Record<string, string> = {}) => ({
  nextjs: {
    router: {
      pathname,
      asPath: pathname.replace('[course_name]', query.course_name ?? ''),
      query,
    },
  },
})

export const ChatbotsHub: Story = {
  render: () => <ChatbotsHubPage />,
  parameters: route('/chatbots'),
}

export const ChatbotsHubEmpty: Story = {
  name: 'Chatbots hub (no chatbots)',
  render: () => <ChatbotsHubPage />,
  parameters: {
    ...route('/chatbots'),
    msw: {
      handlers: {
        empty: [
          http.get('*/api/UIUC-api/get*Chatbots', () =>
            HttpResponse.json({ results: [], total: 0 }),
          ),
        ],
      },
    },
  },
}

export const ProjectChat: Story = {
  render: () => <CourseChatPage />,
  parameters: route('/[course_name]/chat', { course_name: 'CS101' }),
}

export const ProjectChatModelError: Story = {
  name: 'Project chat (model error on send)',
  render: () => <CourseChatPage />,
  parameters: {
    ...route('/[course_name]/chat', { course_name: 'CS101' }),
    msw: {
      handlers: {
        chatError: [
          http.post('*/api/allNewRoutingChat', () =>
            HttpResponse.json(
              {
                title: "LLM Didn't Respond",
                message: 'The model is overloaded. Try again.',
              },
              { status: 503 },
            ),
          ),
        ],
      },
    },
  },
}

export const Dashboard: Story = {
  render: () => <DashboardPage />,
  parameters: route('/[course_name]/dashboard', { course_name: 'CS101' }),
}

export const DashboardNoDocuments: Story = {
  name: 'Dashboard (new chatbot, no documents)',
  render: () => <DashboardPage />,
  parameters: route('/[course_name]/dashboard', { course_name: 'Empty-Bot' }),
}

export const Analysis: Story = {
  render: () => <AnalysisPage />,
  parameters: route('/[course_name]/analysis', { course_name: 'CS101' }),
}

import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import ConversationsPerDayChart from './ConversationsPerDayChart'
import { makeConversationStats } from '~/design-mode/fixtures/analytics'

const meta = {
  title: 'Analytics/Conversations per day',
  component: ConversationsPerDayChart,
  parameters: { layout: 'padded' },
  args: {
    data: makeConversationStats().per_day,
    isLoading: false,
    error: null,
  },
} satisfies Meta<typeof ConversationsPerDayChart>

export default meta
type Story = StoryObj<typeof meta>

export const WithData: Story = {}
export const Loading: Story = { args: { isLoading: true, data: undefined } }
export const Empty: Story = { args: { data: {} } }
export const Error: Story = {
  args: { error: 'Could not load conversation stats.' },
}

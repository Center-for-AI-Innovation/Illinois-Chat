import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { ChatbotHubCard } from './ChatbotHubCard'
import { PROJECTS, toCard } from '~/design-mode/fixtures/projects'

const card = (name: string, email: string | null = 'owner@illinois.edu') =>
  toCard(name, PROJECTS[name]!, email)

const meta = {
  title: 'Chatbots hub/ChatbotHubCard',
  component: ChatbotHubCard,
  parameters: { layout: 'centered' },
  decorators: [
    (Story) => (
      <div style={{ width: 300 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChatbotHubCard>

export default meta
type Story = StoryObj<typeof meta>

export const Owner: Story = { args: card('CS101') }
export const Admin: Story = { args: card('ECE220') }
export const Member: Story = { args: card('ECE220', 'student@illinois.edu') }
export const PublicDepartmentBot: Story = { args: card('Housing-FAQ', null) }
export const LongTitle: Story = {
  args: {
    ...card('Research', null),
    title: 'Illinois Research Finder for Interdisciplinary Graduate Programs',
    description:
      'A deliberately long description to check how the card clamps text when someone writes a whole paragraph about their chatbot.',
  },
}

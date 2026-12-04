import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { IconArrowRight } from '@tabler/icons-react'
import { Button } from './button'

const meta = {
  title: 'Primitives/Button',
  component: Button,
  parameters: { layout: 'centered' },
  args: { children: 'Start Chatting' },
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default',
        'destructive',
        'outline',
        'secondary',
        'ghost',
        'link',
      ],
    },
    size: { control: 'select', options: ['default', 'sm', 'lg', 'icon'] },
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Outline: Story = { args: { variant: 'outline' } }
export const Destructive: Story = {
  args: { variant: 'destructive', children: 'Delete chatbot' },
}
export const WithIcon: Story = {
  args: {
    children: (
      <>
        Continue <IconArrowRight />
      </>
    ),
  },
}
export const AllVariants: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-3">
      {(
        [
          'default',
          'secondary',
          'outline',
          'ghost',
          'link',
          'destructive',
        ] as const
      ).map((variant) => (
        <Button key={variant} {...args} variant={variant}>
          {variant}
        </Button>
      ))}
    </div>
  ),
}

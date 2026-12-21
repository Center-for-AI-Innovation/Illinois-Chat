import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EngagementCard } from '../EngagementCard'

describe('EngagementCard', () => {
  it('shows the copy and the three averages', () => {
    render(
      <EngagementCard
        stats={{
          avg_conversations_per_user: 2.345,
          avg_messages_per_user: 10,
          avg_messages_per_conversation: 4.25,
        }}
      />,
    )
    expect(screen.getByText('Engagement')).toBeTruthy()
    expect(screen.getByText('Averages for the selected range.')).toBeTruthy()
    expect(screen.getByText('conversations per person')).toBeTruthy()
    expect(screen.getByText('2.3')).toBeTruthy()
    expect(screen.getByText('10')).toBeTruthy()
    expect(screen.getByText('4.3')).toBeTruthy()
  })

  it('renders 0 while there is no data', () => {
    render(<EngagementCard stats={undefined} />)
    expect(screen.getAllByText('0').length).toBe(3)
  })
})

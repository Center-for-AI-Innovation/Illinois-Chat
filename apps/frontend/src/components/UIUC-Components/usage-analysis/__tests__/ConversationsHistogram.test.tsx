import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ConversationsHistogram, slotLabel } from '../ConversationsHistogram'

describe('ConversationsHistogram', () => {
  it('renders the title and the daily subtitle', () => {
    render(
      <ConversationsHistogram
        bucket="day"
        slots={[
          { start: '2026-11-01', end: '2026-11-01', count: 2 },
          { start: '2026-11-02', end: '2026-11-02', count: 0 },
        ]}
      />,
    )
    expect(screen.getByText('Conversations over time')).toBeTruthy()
    expect(
      screen.getByText('Conversations started per day, Nov 1 – Nov 2.'),
    ).toBeTruthy()
  })

  it('uses a weekly subtitle for week buckets', () => {
    render(
      <ConversationsHistogram
        bucket="week"
        slots={[{ start: '2026-11-02', end: '2026-11-08', count: 1 }]}
      />,
    )
    expect(
      screen.getByText('Conversations started per week, Nov 2 – Nov 8.'),
    ).toBeTruthy()
  })

  it('labels a slot by its date or date span', () => {
    expect(
      slotLabel({ start: '2026-11-01', end: '2026-11-01', count: 1 }),
    ).toBe('Nov 1, 2026')
    expect(
      slotLabel({ start: '2026-11-02', end: '2026-11-08', count: 1 }),
    ).toBe('Nov 2, 2026 – Nov 8, 2026')
  })
})

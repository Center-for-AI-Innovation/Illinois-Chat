import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const flag = vi.hoisted(() => ({ enabled: false }))
vi.mock('../range-totals', () => ({
  get RANGE_TOTALS_ENABLED() {
    return flag.enabled
  },
}))

import { TotalsRow } from '../TotalsRow'

const base = {
  conversations: 12,
  people: 3,
  messages: 40,
  previous: { conversations: 10, people: 2, messages: 20 },
  period: '30 days',
  allTime: { conversations: 1284, people: 391, messages: 9602 },
  since: 'Aug 26, 2026',
}

afterEach(() => {
  flag.enabled = false
})

describe('TotalsRow', () => {
  it('shows the conversations delta and hides People and Messages deltas while range totals are off', () => {
    render(<TotalsRow {...base} />)
    expect(screen.getByText('↑ 20% vs. previous 30 days')).toBeTruthy()
    expect(screen.getAllByText(/previous 30 days/).length).toBe(1)
  })

  it('shows all three deltas when range totals are on', () => {
    flag.enabled = true
    render(<TotalsRow {...base} />)
    expect(screen.getAllByText(/previous 30 days/).length).toBe(3)
  })

  it('hides every delta for All time', () => {
    flag.enabled = true
    render(<TotalsRow {...base} previous={null} period={null} />)
    expect(screen.queryByText(/previous/)).toBeNull()
  })

  it('renders the all-time line with the since date', () => {
    render(<TotalsRow {...base} />)
    expect(
      screen.getByText(
        'All time: 1,284 conversations · 391 people · 9,602 messages since Aug 26, 2026',
      ),
    ).toBeTruthy()
  })

  it('renders 0, never a dash, and the empty all-time copy', () => {
    render(
      <TotalsRow
        {...base}
        conversations={0}
        people={0}
        messages={0}
        previous={{ conversations: 0 }}
        allTime={{ conversations: 0, people: 0, messages: 0 }}
        since={null}
      />,
    )
    expect(screen.getAllByText('0').length).toBe(3)
    expect(screen.queryByText('–')).toBeNull()
    expect(screen.queryByText('-')).toBeNull()
    expect(
      screen.getByText(
        'All time: 0. Totals start counting from the first conversation.',
      ),
    ).toBeTruthy()
  })
})

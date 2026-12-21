import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('~/hooks/queries/useFetchCourseMetadata', () => ({
  useFetchCourseMetadata: () => ({ data: { is_private: false } }),
}))
vi.mock('~/components/UIUC-Components/ShareSettingsModal', () => ({
  default: ({ opened }: { opened: boolean }) =>
    opened ? <div>share modal</div> : null,
}))

import { UsageEmptyState } from '../UsageEmptyState'

describe('UsageEmptyState', () => {
  it('shows the copy with the range and both actions', () => {
    const onShowAllTime = vi.fn()
    render(
      <UsageEmptyState
        courseName="bot"
        rangeTitle="last 30 days"
        isAllTime={false}
        onShowAllTime={onShowAllTime}
      />,
    )
    expect(
      screen.getByText('No conversations in the last 30 days'),
    ).toBeTruthy()
    expect(
      screen.getByText(
        'Engagement, trends, chat times and model use appear here once people start chatting. Share the chatbot, or pick a longer range.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Show all time' }))
    expect(onShowAllTime).toHaveBeenCalled()
  })

  it('opens the share modal', () => {
    render(
      <UsageEmptyState
        courseName="bot"
        rangeTitle="last 7 days"
        isAllTime={false}
        onShowAllTime={vi.fn()}
      />,
    )
    expect(screen.queryByText('share modal')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Share chatbot' }))
    expect(screen.getByText('share modal')).toBeTruthy()
  })

  it('hides Show all time on All time', () => {
    render(
      <UsageEmptyState
        courseName="bot"
        rangeTitle="range"
        isAllTime
        onShowAllTime={vi.fn()}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Show all time' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Share chatbot' })).toBeTruthy()
  })
})

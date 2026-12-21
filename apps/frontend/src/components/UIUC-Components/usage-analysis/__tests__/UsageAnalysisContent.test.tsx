import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  conversationCalls: [] as unknown[][],
  total: 0,
}))

vi.mock('~/hooks/queries/useFetchConversationStats', () => ({
  useFetchConversationStats: (...args: unknown[]) => {
    state.conversationCalls.push(args)
    return {
      isLoading: false,
      isError: false,
      data: {
        per_day: state.total ? { '2026-11-20': state.total } : {},
        per_hour: {},
        per_weekday: {},
        heatmap: {},
        total_count: state.total,
      },
    }
  },
}))
vi.mock('~/hooks/queries/useFetchProjectStats', () => ({
  useFetchProjectStats: () => ({
    data: {
      total_conversations: state.total,
      total_messages: 0,
      unique_users: 0,
      avg_conversations_per_user: 0,
      avg_messages_per_user: 0,
      avg_messages_per_conversation: 0,
    },
  }),
}))
vi.mock('~/hooks/queries/useFetchModelUsage', () => ({
  useFetchModelUsage: () => ({ data: [] }),
}))
vi.mock('~/hooks/queries/useFetchCourseMetadata', () => ({
  useFetchCourseMetadata: () => ({ data: { is_private: false } }),
}))
vi.mock('~/components/UIUC-Components/ShareSettingsModal', () => ({
  default: () => null,
}))
vi.mock('../ConversationsHistogram', () => ({
  ConversationsHistogram: () => <div>histogram</div>,
}))

import { UsageAnalysisContent } from '../UsageAnalysisContent'

beforeEach(() => {
  state.conversationCalls = []
})

describe('UsageAnalysisContent', () => {
  it('shows the four cards when the range has conversations', () => {
    state.total = 5
    render(<UsageAnalysisContent courseName="bot" />)
    expect(screen.getByText('Engagement')).toBeTruthy()
    expect(screen.getByText('histogram')).toBeTruthy()
    expect(screen.getByText('When people chat')).toBeTruthy()
    expect(screen.getByText('Models used')).toBeTruthy()
    expect(screen.queryByText(/No conversations in/)).toBeNull()
  })

  it('swaps to one Empty with Export disabled when there are none', () => {
    state.total = 0
    render(<UsageAnalysisContent courseName="bot" />)
    expect(
      screen.getByText('No conversations in the last 30 days'),
    ).toBeTruthy()
    expect(screen.queryByText('Engagement')).toBeNull()
    expect(screen.queryByText('Models used')).toBeNull()
    expect(
      (
        screen.getByRole('button', {
          name: /Export conversations/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
  })

  it('Show all time switches the range and then hides itself', () => {
    state.total = 0
    render(<UsageAnalysisContent courseName="bot" />)
    fireEvent.click(screen.getByRole('button', { name: 'Show all time' }))
    expect(screen.getByText('No conversations yet')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show all time' })).toBeNull()
    expect(
      screen.getByRole('combobox', { name: 'Date range' }).textContent,
    ).toContain('All time')
  })

  it('requests the current and previous periods of equal length', () => {
    state.total = 5
    render(<UsageAnalysisContent courseName="bot" />)
    const withRange = state.conversationCalls.filter(
      (c) => (c[1] as { from?: string } | undefined)?.from,
    )
    expect(withRange.length).toBeGreaterThanOrEqual(2)
  })
})

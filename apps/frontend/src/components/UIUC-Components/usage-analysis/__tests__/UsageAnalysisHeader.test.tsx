import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const download = vi.fn(async () => ({ message: 'ok' }))
vi.mock('~/utils/downloadConversationHistory', () => ({
  downloadConversationHistory: (...a: unknown[]) => download(...(a as [])),
}))
vi.mock('sonner', () => ({ toast: vi.fn() }))

import { UsageAnalysisHeader } from '../UsageAnalysisHeader'

function setup(
  count: number,
  onChange = vi.fn(),
  exportRange?: { from?: string; to?: string },
) {
  render(
    <UsageAnalysisHeader
      courseName="my-bot"
      selection={{ preset: 'last30' }}
      onSelectionChange={onChange}
      conversationCount={count}
      exportRange={exportRange}
    />,
  )
  return onChange
}

describe('UsageAnalysisHeader', () => {
  it('shows the title and subtitle', () => {
    setup(5)
    expect(screen.getByText('Usage Analysis')).toBeTruthy()
    expect(screen.getByText('How people use my-bot.')).toBeTruthy()
  })

  it('shows the selected range with no "This term" option', async () => {
    setup(5)
    const trigger = screen.getByRole('combobox', { name: 'Date range' })
    expect(trigger.textContent).toContain('Last 30 days')
    fireEvent.click(trigger)
    await waitFor(() => expect(screen.getAllByRole('option').length).toBe(4))
    expect(screen.queryByText(/this term/i)).toBeNull()
  })

  it('enables Export with conversations and exports all time', async () => {
    setup(5)
    const button = screen.getByRole('button', { name: /Export conversations/ })
    expect((button as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(button)
    await waitFor(() =>
      expect(download).toHaveBeenCalledWith('my-bot', undefined),
    )
  })

  it('exports only the selected range', async () => {
    const range = {
      from: '2026-03-01T00:00:00-06:00',
      to: '2026-03-30T00:00:00-05:00',
    }
    setup(5, vi.fn(), range)
    fireEvent.click(
      screen.getByRole('button', { name: /Export conversations/ }),
    )
    await waitFor(() => expect(download).toHaveBeenCalledWith('my-bot', range))
  })

  it('disables Export when the range has no conversations', () => {
    setup(0)
    const button = screen.getByRole('button', { name: /Export conversations/ })
    expect((button as HTMLButtonElement).disabled).toBe(true)
  })
})

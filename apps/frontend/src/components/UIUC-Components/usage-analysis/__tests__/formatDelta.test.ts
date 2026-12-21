import { describe, expect, it } from 'vitest'
import { formatDelta } from '../formatDelta'

describe('formatDelta', () => {
  it('formats an increase', () => {
    expect(formatDelta(118, 100, '30 days')).toEqual({
      tone: 'up',
      text: '↑ 18% vs. previous 30 days',
    })
  })
  it('formats a decrease', () => {
    expect(formatDelta(50, 100, '7 days')).toEqual({
      tone: 'down',
      text: '↓ 50% vs. previous 7 days',
    })
  })
  it('reports no change, including both periods at 0', () => {
    expect(formatDelta(10, 10, '30 days')?.text).toBe(
      'No change from the previous 30 days',
    )
    expect(formatDelta(0, 0, '30 days')?.text).toBe(
      'No change from the previous 30 days',
    )
  })
  it('handles a previous period of 0', () => {
    expect(formatDelta(4, 0, '12 days')?.text).toBe(
      '↑ Up from 0 in the previous 12 days',
    )
  })
  it('shows a drop to 0 as down 100%', () => {
    expect(formatDelta(0, 5, '7 days')?.text).toBe('↓ 100% vs. previous 7 days')
  })
  it('never rounds a real change to 0%', () => {
    expect(formatDelta(1001, 1000, '7 days')?.text).toBe(
      '↑ <1% vs. previous 7 days',
    )
  })
  it('is hidden for All time or without a previous value', () => {
    expect(formatDelta(5, null, null)).toBeNull()
    expect(formatDelta(5, 3, null)).toBeNull()
    expect(formatDelta(5, undefined, '7 days')).toBeNull()
  })
})

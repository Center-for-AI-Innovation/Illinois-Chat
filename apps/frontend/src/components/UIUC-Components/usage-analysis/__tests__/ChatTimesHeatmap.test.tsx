import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChatTimesHeatmap } from '../ChatTimesHeatmap'
import { heatmapMax, quantizeHeat } from '../heatmap-quantize'

describe('quantizeHeat', () => {
  it('uses the muted step for zero', () => {
    expect(quantizeHeat(0, 10)).toBe(0)
    expect(quantizeHeat(5, 0)).toBe(0)
  })
  it('splits the range into four steps above zero', () => {
    expect(quantizeHeat(1, 100)).toBe(1)
    expect(quantizeHeat(25, 100)).toBe(1)
    expect(quantizeHeat(26, 100)).toBe(2)
    expect(quantizeHeat(50, 100)).toBe(2)
    expect(quantizeHeat(51, 100)).toBe(3)
    expect(quantizeHeat(75, 100)).toBe(3)
    expect(quantizeHeat(76, 100)).toBe(4)
    expect(quantizeHeat(100, 100)).toBe(4)
  })
  it('finds the busiest cell', () => {
    expect(heatmapMax({ Monday: { '9': 3 }, Friday: { '14': 7 } })).toBe(7)
    expect(heatmapMax({})).toBe(0)
  })
})

describe('ChatTimesHeatmap', () => {
  it('renders 7 rows by 24 hours, the copy and the legend', () => {
    render(<ChatTimesHeatmap heatmap={{ Monday: { '9': 4, '10': 1 } }} />)
    expect(screen.getByText('When people chat')).toBeTruthy()
    expect(
      screen.getByText('Conversations by weekday and hour (Central time).'),
    ).toBeTruthy()
    expect(screen.getByText('Fewer')).toBeTruthy()
    expect(screen.getByText('More')).toBeTruthy()
    expect(screen.getByText('Mon')).toBeTruthy()
    expect(screen.getByText('Sun')).toBeTruthy()
    expect(screen.getByTestId('heat-Monday-9').getAttribute('data-level')).toBe(
      '4',
    )
    expect(
      screen.getByTestId('heat-Monday-10').getAttribute('data-level'),
    ).toBe('1')
    expect(
      screen.getByTestId('heat-Sunday-23').getAttribute('data-level'),
    ).toBe('0')
  })
})

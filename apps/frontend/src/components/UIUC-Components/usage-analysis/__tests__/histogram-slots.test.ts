import { describe, expect, it } from 'vitest'
import { buildHistogramSlots, histogramYMax, niceMax } from '../histogram-slots'

describe('buildHistogramSlots', () => {
  it('keeps an empty slot for every day', () => {
    const slots = buildHistogramSlots(
      { '2026-11-02': 3, '2026-11-04': 1 },
      '2026-11-01',
      '2026-11-07',
      'day',
    )
    expect(slots.map((s) => s.count)).toEqual([0, 3, 0, 1, 0, 0, 0])
    expect(slots[0]!.start).toBe('2026-11-01')
  })

  it('has 30 slots for a 30 day range', () => {
    expect(
      buildHistogramSlots({}, '2026-10-24', '2026-11-22', 'day'),
    ).toHaveLength(30)
  })

  it('drops keys outside the slots', () => {
    const slots = buildHistogramSlots(
      { '2026-10-31': 9, '2026-11-01': 2, '2026-11-09': 9 },
      '2026-11-01',
      '2026-11-02',
      'day',
    )
    expect(slots.map((s) => s.count)).toEqual([2, 0])
  })

  it('builds weekly slots starting Monday with partial edge weeks', () => {
    // 2026-11-04 is a Wednesday; 2026-11-22 a Sunday.
    const slots = buildHistogramSlots(
      {
        '2026-11-03': 100, // Tuesday before the range: dropped
        '2026-11-04': 1,
        '2026-11-08': 2, // Sunday of week 1
        '2026-11-09': 4, // Monday of week 2
        '2026-11-22': 8,
      },
      '2026-11-04',
      '2026-11-22',
      'week',
    )
    expect(slots.map((s) => [s.start, s.end, s.count])).toEqual([
      ['2026-11-04', '2026-11-08', 3],
      ['2026-11-09', '2026-11-15', 4],
      ['2026-11-16', '2026-11-22', 8],
    ])
  })

  it('returns no slots for an inverted range', () => {
    expect(buildHistogramSlots({}, '2026-11-05', '2026-11-01', 'day')).toEqual(
      [],
    )
  })
})

describe('niceMax', () => {
  it('rounds the busiest slot up to a tidy tick', () => {
    expect(niceMax(0)).toBe(1)
    expect(niceMax(3)).toBe(4)
    expect(niceMax(7)).toBe(10)
    expect(niceMax(11)).toBe(20)
    expect(niceMax(21)).toBe(25)
    expect(niceMax(26)).toBe(50)
    expect(niceMax(100)).toBe(100)
    expect(niceMax(101)).toBe(200)
  })

  it('computes the axis max from the slots', () => {
    expect(
      histogramYMax([
        { start: 'a', end: 'a', count: 12 },
        { start: 'b', end: 'b', count: 3 },
      ]),
    ).toBe(20)
    expect(histogramYMax([])).toBe(1)
  })
})

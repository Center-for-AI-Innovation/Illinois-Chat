import { describe, expect, it } from 'vitest'
import {
  USAGE_RANGE_OPTIONS,
  getUsageRange,
  usageRangeKey,
} from '../usage-range'

// 2026-11-22 15:00 UTC = 09:00 Central (CST, UTC-6)
const NOW = new Date('2026-11-22T15:00:00Z')

describe('getUsageRange', () => {
  it('has no "This term" option', () => {
    expect(USAGE_RANGE_OPTIONS.map((o) => o.label)).toEqual([
      'Last 7 days',
      'Last 30 days',
      'All time',
      'Custom',
    ])
  })

  it('builds Last 7 days ending today in Central time', () => {
    const r = getUsageRange({ preset: 'last7' }, NOW)
    expect(r.startDay).toBe('2026-11-16')
    expect(r.endDay).toBe('2026-11-22')
    expect(r.from).toBe('2026-11-16T00:00:00-06:00')
    expect(r.to).toBe('2026-11-22T00:00:00-06:00')
    expect(r.days).toBe(7)
    expect(r.label).toBe('7 days')
    expect(r.bucket).toBe('day')
  })

  it('builds Last 30 days with an equal-length previous period', () => {
    const r = getUsageRange({ preset: 'last30' }, NOW)
    expect(r.startDay).toBe('2026-10-24')
    expect(r.days).toBe(30)
    expect(r.previous?.startDay).toBe('2026-09-24')
    expect(r.previous?.endDay).toBe('2026-10-23')
    expect(r.label).toBe('30 days')
  })

  it('uses the Central date when UTC is already tomorrow', () => {
    const late = new Date('2026-11-23T02:00:00Z') // 20:00 Nov 22 Central
    expect(getUsageRange({ preset: 'last7' }, late).endDay).toBe('2026-11-22')
  })

  it('uses the DST offset on each edge', () => {
    // CDT ends 2026-11-01: ranges across it get -05:00 then -06:00.
    const r = getUsageRange(
      { preset: 'custom', customFrom: '2026-10-30', customTo: '2026-11-02' },
      NOW,
    )
    expect(r.from).toBe('2026-10-30T00:00:00-05:00')
    expect(r.to).toBe('2026-11-02T00:00:00-06:00')
    expect(r.days).toBe(4)
    expect(r.previous?.startDay).toBe('2026-10-26')
    expect(r.previous?.endDay).toBe('2026-10-29')
  })

  it('handles a custom range given in reverse order', () => {
    const r = getUsageRange(
      { preset: 'custom', customFrom: '2026-11-05', customTo: '2026-11-01' },
      NOW,
    )
    expect(r.startDay).toBe('2026-11-01')
    expect(r.endDay).toBe('2026-11-05')
  })

  it('requires both custom dates', () => {
    expect(() =>
      getUsageRange({ preset: 'custom', customFrom: '2026-11-01' }, NOW),
    ).toThrow()
  })

  it('switches to week buckets past 90 days', () => {
    const at90 = getUsageRange(
      { preset: 'custom', customFrom: '2026-08-25', customTo: '2026-11-22' },
      NOW,
    )
    expect(at90.days).toBe(90)
    expect(at90.bucket).toBe('day')
    const at91 = getUsageRange(
      { preset: 'custom', customFrom: '2026-08-24', customTo: '2026-11-22' },
      NOW,
    )
    expect(at91.days).toBe(91)
    expect(at91.bucket).toBe('week')
  })

  it('has no filter and no previous period for All time', () => {
    const r = getUsageRange({ preset: 'all' }, NOW)
    expect(r.from).toBeUndefined()
    expect(r.to).toBeUndefined()
    expect(r.previous).toBeNull()
    expect(r.days).toBeNull()
    expect(r.bucket).toBe('week')
  })
})

describe('usageRangeKey', () => {
  it('is stable for no range and includes the bounds otherwise', () => {
    expect(usageRangeKey()).toEqual([null, null])
    expect(usageRangeKey({ from: 'a', to: 'b' })).toEqual(['a', 'b'])
  })
})

import dayjs, { type Dayjs } from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(utc)
dayjs.extend(timezone)

// The backend buckets per_day and heatmap in this zone.
export const USAGE_TIMEZONE = 'America/Chicago'

export type UsageRangePreset = 'last7' | 'last30' | 'all' | 'custom'

export const USAGE_RANGE_OPTIONS: { value: UsageRangePreset; label: string }[] =
  [
    { value: 'last7', label: 'Last 7 days' },
    { value: 'last30', label: 'Last 30 days' },
    { value: 'all', label: 'All time' },
    { value: 'custom', label: 'Custom' },
  ]

export interface UsageRangeSelection {
  preset: UsageRangePreset
  /** Required for 'custom': calendar days (inclusive), as YYYY-MM-DD. */
  customFrom?: string
  customTo?: string
}

export interface UsageDateWindow {
  /** Central-time ISO timestamp of the first day's midnight. */
  from: string
  /** Central-time ISO timestamp of the last included day's midnight. */
  to: string
  /** First and last included calendar day, YYYY-MM-DD. */
  startDay: string
  endDay: string
}

export interface UsageRange {
  preset: UsageRangePreset
  /** Undefined for All time (no filter). */
  from?: string
  to?: string
  startDay?: string
  endDay?: string
  /** Number of calendar days in the range; null for All time. */
  days: number | null
  /** Previous period of equal length; null for All time. */
  previous: UsageDateWindow | null
  bucket: 'day' | 'week'
  /** Phrase for copy, e.g. "30 days" or "range". */
  label: string
  /** Phrase for the empty state title, e.g. "last 30 days". */
  title: string
}

export const WEEK_BUCKET_AFTER_DAYS = 90

const ISO_OFFSET_FORMAT = 'YYYY-MM-DDTHH:mm:ssZ'

function centralMidnight(day: string): Dayjs {
  return dayjs.tz(day, USAGE_TIMEZONE).startOf('day')
}

function toWindow(startDay: string, endDay: string): UsageDateWindow {
  return {
    from: centralMidnight(startDay).format(ISO_OFFSET_FORMAT),
    // The backend treats to_date as exclusive after adding one day, so
    // sending the last day's midnight includes that whole day.
    to: centralMidnight(endDay).format(ISO_OFFSET_FORMAT),
    startDay,
    endDay,
  }
}

function dayDiffInclusive(startDay: string, endDay: string): number {
  return dayjs.utc(endDay).diff(dayjs.utc(startDay), 'day') + 1
}

function shiftDay(day: string, delta: number): string {
  return dayjs.utc(day).add(delta, 'day').format('YYYY-MM-DD')
}

export function todayInUsageTimezone(now: Date = new Date()): string {
  return dayjs(now).tz(USAGE_TIMEZONE).format('YYYY-MM-DD')
}

export function getUsageRange(
  selection: UsageRangeSelection,
  now: Date = new Date(),
): UsageRange {
  const today = todayInUsageTimezone(now)

  if (selection.preset === 'all') {
    return {
      preset: 'all',
      days: null,
      previous: null,
      bucket: 'week',
      label: 'range',
      title: 'range',
    }
  }

  let startDay: string
  let endDay: string
  if (selection.preset === 'custom') {
    const { customFrom, customTo } = selection
    if (!customFrom || !customTo) {
      throw new Error('Custom range needs customFrom and customTo')
    }
    startDay = customFrom <= customTo ? customFrom : customTo
    endDay = customFrom <= customTo ? customTo : customFrom
  } else {
    const length = selection.preset === 'last7' ? 7 : 30
    endDay = today
    startDay = shiftDay(today, -(length - 1))
  }

  const days = dayDiffInclusive(startDay, endDay)
  const previousEnd = shiftDay(startDay, -1)
  const previousStart = shiftDay(previousEnd, -(days - 1))
  const window = toWindow(startDay, endDay)

  return {
    preset: selection.preset,
    from: window.from,
    to: window.to,
    startDay,
    endDay,
    days,
    previous: toWindow(previousStart, previousEnd),
    bucket: days > WEEK_BUCKET_AFTER_DAYS ? 'week' : 'day',
    label: `${days} days`,
    title:
      selection.preset === 'custom' ? 'selected range' : `last ${days} days`,
  }
}

/** Stable key part for React Query. */
export function usageRangeKey(range?: {
  from?: string
  to?: string
}): [string | null, string | null] {
  return [range?.from ?? null, range?.to ?? null]
}

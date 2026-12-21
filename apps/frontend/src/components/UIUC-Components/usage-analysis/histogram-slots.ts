import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'

dayjs.extend(utc)

export interface HistogramSlot {
  /** First day of the slot, YYYY-MM-DD (Central calendar day). */
  start: string
  /** Last day of the slot, YYYY-MM-DD. */
  end: string
  count: number
}

const fmt = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD')

/** Monday on or before the given day. */
function mondayOf(day: dayjs.Dayjs): dayjs.Dayjs {
  const offset = (day.day() + 6) % 7 // Mon=0 ... Sun=6
  return day.subtract(offset, 'day')
}

/**
 * One slot per day, or per week (starting Monday) for the week bucket.
 * Every slot exists even when empty. per_day keys outside the slots are
 * dropped; a partial first or last week only counts its own days in range.
 */
export function buildHistogramSlots(
  perDay: Record<string, number>,
  startDay: string,
  endDay: string,
  bucket: 'day' | 'week',
): HistogramSlot[] {
  const first = dayjs.utc(startDay)
  const last = dayjs.utc(endDay)
  if (last.isBefore(first)) return []

  const slots: HistogramSlot[] = []
  if (bucket === 'day') {
    for (let d = first; !d.isAfter(last); d = d.add(1, 'day')) {
      slots.push({ start: fmt(d), end: fmt(d), count: perDay[fmt(d)] ?? 0 })
    }
    return slots
  }

  for (let w = mondayOf(first); !w.isAfter(last); w = w.add(7, 'day')) {
    const slotStart = w.isBefore(first) ? first : w
    const weekEnd = w.add(6, 'day')
    const slotEnd = weekEnd.isAfter(last) ? last : weekEnd
    let count = 0
    for (let d = slotStart; !d.isAfter(slotEnd); d = d.add(1, 'day')) {
      count += perDay[fmt(d)] ?? 0
    }
    slots.push({ start: fmt(slotStart), end: fmt(slotEnd), count })
  }
  return slots
}

/** Rounds up to 1, 2, 2.5, 5 or 10 times a power of ten. */
export function niceMax(value: number): number {
  if (value <= 0) return 1
  if (value <= 4) return Math.max(4, Math.ceil(value)) // small counts: 4 whole ticks
  const magnitude = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (value <= step * magnitude) return step * magnitude
  }
  return 10 * magnitude
}

export function histogramYMax(slots: HistogramSlot[]): number {
  return niceMax(Math.max(0, ...slots.map((s) => s.count)))
}

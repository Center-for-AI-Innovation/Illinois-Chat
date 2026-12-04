const days = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

/** Deterministic pseudo-random numbers so charts look the same on every load. */
function wave(i: number, scale: number) {
  return Math.round(
    scale * (1 + Math.sin(i * 1.7) * 0.5 + ((i * 37) % 11) / 20),
  )
}

export function makeConversationStats() {
  const per_day: Record<string, number> = {}
  for (let i = 0; i < 60; i++) {
    const date = new Date(Date.UTC(2026, 9, 5) + i * 864e5)
      .toISOString()
      .slice(0, 10)
    per_day[date] = wave(i, 18)
  }
  const per_hour: Record<string, number> = {}
  for (let h = 0; h < 24; h++)
    per_hour[String(h)] = h < 7 ? wave(h, 2) : wave(h, 30)
  const per_weekday: Record<string, number> = {}
  days.forEach((d, i) => (per_weekday[d] = i < 5 ? wave(i, 140) : wave(i, 50)))
  const heatmap: Record<string, Record<string, number>> = {}
  days.forEach((d, di) => {
    heatmap[d] = {}
    for (let h = 0; h < 24; h++)
      heatmap[d]![String(h)] = h < 7 ? 0 : wave(di * 24 + h, di < 5 ? 6 : 2)
  })
  const total_count = Object.values(per_day).reduce((a, b) => a + b, 0)
  return { per_day, per_hour, per_weekday, heatmap, total_count }
}

export const PROJECT_STATS = {
  total_conversations: 1284,
  total_messages: 5310,
  unique_users: 342,
  total_users: 342,
  avg_conversations_per_user: 3.8,
  avg_messages_per_user: 15.5,
  avg_messages_per_conversation: 4.1,
}

export const WEEKLY_TRENDS = [
  {
    metric_name: 'Total Conversations',
    current_week_value: 112,
    previous_week_value: 96,
    percentage_change: 16.7,
  },
  {
    metric_name: 'Unique Users',
    current_week_value: 58,
    previous_week_value: 61,
    percentage_change: -4.9,
  },
  {
    metric_name: 'Total Messages',
    current_week_value: 470,
    previous_week_value: 401,
    percentage_change: 17.2,
  },
]

export const MODEL_USAGE = [
  { model_name: 'gpt-4o-mini', count: 820, percentage: 63.9 },
  { model_name: 'claude-sonnet-4-6', count: 310, percentage: 24.1 },
  { model_name: 'gpt-5', count: 154, percentage: 12.0 },
]

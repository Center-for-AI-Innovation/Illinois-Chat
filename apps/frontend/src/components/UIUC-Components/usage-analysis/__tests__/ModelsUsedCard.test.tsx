import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { groupTopModels } from '../groupTopModels'
import { ModelsUsedCard } from '../ModelsUsedCard'

const m = (name: string, count: number, percentage: number) => ({
  model_name: name,
  count,
  percentage,
})

describe('groupTopModels', () => {
  it('returns nothing without data', () => {
    expect(groupTopModels(undefined)).toEqual([])
    expect(groupTopModels([])).toEqual([])
  })

  it('keeps up to five models as they are, sorted by count', () => {
    const rows = groupTopModels([m('b', 2, 20), m('a', 8, 80)])
    expect(rows.map((r) => r.name)).toEqual(['a', 'b'])
    expect(
      groupTopModels([1, 2, 3, 4, 5].map((i) => m(`m${i}`, i, i))),
    ).toHaveLength(5)
  })

  it('folds everything past the top 4 into Other', () => {
    const rows = groupTopModels([
      m('m1', 50, 50),
      m('m2', 20, 20),
      m('m3', 10, 10),
      m('m4', 8, 8),
      m('m5', 7, 7),
      m('m6', 5, 5),
    ])
    expect(rows.map((r) => r.name)).toEqual(['m1', 'm2', 'm3', 'm4', 'Other'])
    expect(rows[4]).toEqual({ name: 'Other', count: 12, percentage: 12 })
  })
})

describe('ModelsUsedCard', () => {
  it('shows the caption and at most 5 rows with chart colours', () => {
    const models = Array.from({ length: 9 }, (_, i) =>
      m(`model-${i}`, 90 - i, 10),
    )
    render(<ModelsUsedCard models={models} />)
    expect(screen.getByText('Models used')).toBeTruthy()
    expect(screen.getByText('Share of conversations by model.')).toBeTruthy()
    expect(screen.getByText('Other')).toBeTruthy()
    expect(screen.getAllByTestId(/^model-bar-/)).toHaveLength(5)
    expect(screen.getByTestId('model-bar-0').dataset.chart).toBe('1')
    expect(screen.getByTestId('model-bar-4').dataset.chart).toBe('5')
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const search = vi.hoisted(() => vi.fn())
const debounce = vi.hoisted(() => vi.fn((v: string) => v))
vi.mock('~/hooks/queries/useSearchTags', () => ({ useSearchTags: search }))
vi.mock('~/hooks/useDebounce', () => ({ useDebounce: debounce }))

import { TagInput } from '../TagInput'

const popular = [
  { value: 'python', usage_count: 3 },
  { value: 'Physics', usage_count: 9 },
]

function renderInput(tags: string[] = []) {
  const onAdd = vi.fn()
  const onRemove = vi.fn()
  render(<TagInput tags={tags} onAdd={onAdd} onRemove={onRemove} />)
  return { onAdd, onRemove, input: screen.getByLabelText('Add a tag') }
}

beforeEach(() => {
  search.mockReturnValue({ data: popular })
  debounce.mockImplementation((v: string) => v)
})

describe('TagInput states', () => {
  it('empty: shows 0/5 and the helper text with the current rule', () => {
    renderInput()
    expect(screen.getByText('0/5')).toBeInTheDocument()
    expect(
      screen.getByText(/hyphens and underscores · up to 16 characters each/),
    ).toBeInTheDocument()
  })

  it('focused-empty: lists popular tags ranked by usage', async () => {
    const { input } = renderInput()
    await userEvent.click(input)
    expect(screen.getByText('Popular tags')).toBeInTheDocument()
    const opts = screen.getAllByRole('option')
    expect(opts[0]).toHaveTextContent('Physics')
  })

  it('typing: Enter picks the top match', async () => {
    const { input, onAdd } = renderInput()
    await userEvent.type(input, 'ph{Enter}')
    expect(onAdd).toHaveBeenCalledWith('Physics')
  })

  it('Enter before results arrive creates the typed tag, not a stale suggestion', async () => {
    // The debounced text still lags what was typed (previous results shown).
    debounce.mockImplementation(() => '')
    const { input, onAdd } = renderInput()
    await userEvent.type(input, 'brandnew{Enter}')
    expect(onAdd).toHaveBeenCalledWith('brandnew')
  })

  it('Enter while the new search is in flight (placeholder data) creates the typed tag', async () => {
    search.mockReturnValue({ data: popular, isPlaceholderData: true })
    const { input, onAdd } = renderInput()
    await userEvent.type(input, 'brandnew{Enter}')
    expect(onAdd).toHaveBeenCalledWith('brandnew')
  })

  it('ignores returned suggestions that do not match the typed prefix', async () => {
    const { input, onAdd } = renderInput()
    await userEvent.type(input, 'brandnew{Enter}')
    expect(onAdd).toHaveBeenCalledWith('brandnew')
  })

  it('no match: offers Create new tag last', async () => {
    search.mockReturnValue({ data: [] })
    const { input, onAdd } = renderInput()
    await userEvent.type(input, 'brandnew')
    expect(screen.getByText(/Create new tag/)).toBeInTheDocument()
    await userEvent.type(input, '{Enter}')
    expect(onAdd).toHaveBeenCalledWith('brandnew')
  })

  it('formatting matches existing: resolves to the existing casing', async () => {
    const { input, onAdd } = renderInput()
    await userEvent.type(input, 'physics')
    expect(screen.getByText('matches existing tag')).toBeInTheDocument()
    await userEvent.type(input, '{Enter}')
    expect(onAdd).toHaveBeenCalledWith('Physics')
  })

  it('already added: shows Added and is disabled', async () => {
    const { input } = renderInput(['Physics'])
    await userEvent.click(input)
    expect(screen.getByText('Added')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Physics/ })).toBeDisabled()
  })

  it('invalid characters: inline error, accepts hyphen and underscore', async () => {
    const { input, onAdd } = renderInput()
    await userEvent.type(input, 'a@b')
    expect(screen.getByRole('alert')).toHaveTextContent(/letters, numbers/i)
    await userEvent.type(input, '{Enter}')
    expect(onAdd).not.toHaveBeenCalled()
    await userEvent.clear(input)
    await userEvent.type(input, 'a-b_c')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('too long: error shows the current length', async () => {
    const { input } = renderInput()
    await userEvent.type(input, 'abcdefghijklmnopq')
    expect(screen.getByRole('alert')).toHaveTextContent('this one is 17')
  })

  it('limit reached: five general tags disable the input', () => {
    const { input } = renderInput(['a', 'b', 'c', 'd', 'e'])
    expect(screen.getByText('5/5')).toBeInTheDocument()
    expect(input).toBeDisabled()
  })

  it('counter sits with the helper text and counts only the given tags', () => {
    const { input } = renderInput(['a', 'b', 'c'])
    expect(screen.getByText('3/5')).toBeInTheDocument()
    expect(input).toBeEnabled()
  })

  it('clear (×) empties the input; remove chip calls onRemove', async () => {
    const { input, onRemove } = renderInput(['keep'])
    await userEvent.type(input, 'xyz')
    await userEvent.click(screen.getByLabelText('Clear input'))
    expect(input).toHaveValue('')
    await userEvent.click(screen.getByLabelText('Remove tag keep'))
    expect(onRemove).toHaveBeenCalledWith('keep')
  })
})

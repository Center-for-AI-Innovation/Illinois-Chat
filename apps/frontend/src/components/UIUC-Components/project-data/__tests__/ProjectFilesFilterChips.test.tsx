import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ProjectFilesFilterChips } from '../ProjectFilesFilterChips'

describe('ProjectFilesFilterChips', () => {
  it('renders nothing without active filters', () => {
    const { container } = render(
      <ProjectFilesFilterChips
        filters={{ url: '' }}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('shows one chip per filter with AND only between chips', () => {
    const { rerender } = render(
      <ProjectFilesFilterChips
        filters={{ url: 'edu' }}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
      />,
    )
    expect(screen.getByText('URL contains “edu”')).toBeInTheDocument()
    expect(screen.queryByText('AND')).toBeNull()

    rerender(
      <ProjectFilesFilterChips
        filters={{ readable_filename: 'a', url: 'edu', base_url: 'b' }}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
      />,
    )
    expect(screen.getAllByText('AND')).toHaveLength(2)
  })

  it('removes a single chip and clears all', async () => {
    const user = userEvent.setup()
    const onRemove = vi.fn()
    const onClearAll = vi.fn()
    render(
      <ProjectFilesFilterChips
        filters={{ readable_filename: 'a', url: 'edu' }}
        onRemove={onRemove}
        onClearAll={onClearAll}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Remove URL filter' }))
    expect(onRemove).toHaveBeenCalledWith('url')
    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(onClearAll).toHaveBeenCalled()
  })
})

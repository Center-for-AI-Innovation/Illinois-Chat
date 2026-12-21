import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '~/test-utils/renderWithProviders'

const hook = vi.hoisted(() => ({ mutate: vi.fn(), reset: vi.fn() }))

vi.mock('~/hooks/queries/useCreateDocumentGroup', () => ({
  useCreateDocumentGroup: () => ({
    mutate: hook.mutate,
    reset: hook.reset,
    isPending: false,
  }),
}))

import { NewDocGroupDialog } from '../NewDocGroupDialog'

function openAndSubmit(value: string) {
  fireEvent.click(screen.getByRole('button', { name: /new group/i }))
  fireEvent.change(screen.getByLabelText('Group name'), {
    target: { value },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create group' }))
}

describe('NewDocGroupDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates the group with the trimmed name and closes on success', async () => {
    hook.mutate.mockImplementation((_v, opts) => opts.onSuccess())
    renderWithProviders(
      <NewDocGroupDialog courseName="CS101" existingNames={['Week 1']} />,
    )
    openAndSubmit('  Week 2  ')
    expect(hook.mutate).toHaveBeenCalledWith(
      { doc_group_name: 'Week 2' },
      expect.any(Object),
    )
    await waitFor(() =>
      expect(screen.queryByLabelText('Group name')).toBeNull(),
    )
  })

  it('rejects an empty name', () => {
    renderWithProviders(
      <NewDocGroupDialog courseName="CS101" existingNames={[]} />,
    )
    openAndSubmit('   ')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name')
    expect(hook.mutate).not.toHaveBeenCalled()
  })

  it('rejects a name matching an existing group ignoring case', () => {
    renderWithProviders(
      <NewDocGroupDialog courseName="CS101" existingNames={['Week 1']} />,
    )
    openAndSubmit('week 1')
    expect(screen.getByRole('alert')).toHaveTextContent('already exists')
    expect(hook.mutate).not.toHaveBeenCalled()
  })

  it('shows a server error inline and keeps the dialog open', () => {
    hook.mutate.mockImplementation((_v, opts) =>
      opts.onError(
        new Error('Only project owners and admins can create document groups'),
      ),
    )
    renderWithProviders(
      <NewDocGroupDialog courseName="CS101" existingNames={[]} />,
    )
    openAndSubmit('Week 3')
    expect(screen.getByRole('alert')).toHaveTextContent('Only project owners')
    expect(screen.getByLabelText('Group name')).toBeInTheDocument()
  })
})

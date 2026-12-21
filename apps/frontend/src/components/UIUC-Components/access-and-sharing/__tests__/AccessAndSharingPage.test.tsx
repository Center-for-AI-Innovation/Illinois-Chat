import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const state = vi.hoisted(() => ({
  metadata: {} as Record<string, unknown>,
  isError: false,
  refetch: vi.fn(),
  maintainers: [] as unknown[],
  call: vi.fn(),
}))

vi.mock('~/hooks/queries/useFetchCourseMetadata', () => ({
  useFetchCourseMetadata: () => ({
    data: state.isError ? undefined : state.metadata,
    isError: state.isError,
    refetch: state.refetch,
  }),
}))
vi.mock('~/hooks/queries/useFetchMaintainerProfiles', () => ({
  useFetchMaintainerProfiles: () => ({ data: state.maintainers }),
}))
vi.mock('~/utils/apiUtils', () => ({ callSetCourseMetadata: state.call }))
vi.mock('~/utils/superAdmins', () => ({ superAdmins: ['sa@illinois.edu'] }))
vi.mock('~/utils/toastUtils', () => ({
  showSuccessToast: vi.fn(),
  showErrorToast: vi.fn(),
}))

import { AccessAndSharingPage } from '../AccessAndSharingPage'

const OWNER = 'owner@illinois.edu'

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AccessAndSharingPage courseName="CS101" />
    </QueryClientProvider>,
  )
}

// The section heading and the card title can share a name ("Members").
const card = (title: string) =>
  screen
    .getAllByText(title)
    .map((el) => el.closest('[data-slot="card"]'))
    .find(Boolean) as HTMLElement

describe('AccessAndSharingPage', () => {
  beforeEach(() => {
    state.isError = false
    state.refetch.mockReset().mockResolvedValue({})
    state.call.mockReset().mockResolvedValue(true)
    state.maintainers = [
      { email: OWNER, display_name: 'Olive Owner' },
      { email: 'a1@illinois.edu', display_name: 'Ada Admin' },
    ]
    state.metadata = {
      course_owner: OWNER,
      course_admins: ['a1@illinois.edu', 'sa@illinois.edu'],
      approved_emails_list: [
        OWNER,
        'm1@illinois.edu',
        'a1@illinois.edu',
        'x@gmail.com',
      ],
      is_private: true,
      allow_logged_in_users: false,
    }
    globalThis.__TEST_AUTH__ = {
      isAuthenticated: true,
      user: { profile: { email: 'a1@illinois.edu' } },
    }
  })

  it('shows the owner and admins, hides super admins and the owner/admins from Members', () => {
    renderPage()
    const admins = within(card('Administrators'))
    expect(admins.getByText('Olive Owner')).toBeInTheDocument()
    expect(admins.getByText('Owner')).toBeInTheDocument()
    expect(admins.getByText('Ada Admin')).toBeInTheDocument()
    expect(admins.queryByText('sa@illinois.edu')).not.toBeInTheDocument()
    expect(
      admins.queryByRole('button', { name: `Remove ${OWNER}` }),
    ).not.toBeInTheDocument()

    const members = within(card('Members'))
    expect(members.getByText('m1@illinois.edu')).toBeInTheDocument()
    expect(members.getByText('x@gmail.com')).toBeInTheDocument() // no name: email only
    expect(members.queryByText('Olive Owner')).not.toBeInTheDocument()
    expect(members.queryByText('Ada Admin')).not.toBeInTheDocument()
  })

  it('disables Update until something changes', async () => {
    renderPage()
    const members = within(card('Members'))
    expect(members.getByRole('button', { name: 'Update' })).toBeDisabled()
    await userEvent.type(
      members.getByLabelText('Add members by email'),
      'new@illinois.edu{Enter}',
    )
    expect(members.getByText('New')).toBeInTheDocument()
    expect(members.getByText('1 unsaved change')).toBeInTheDocument()
    expect(members.getByRole('button', { name: 'Update' })).toBeEnabled()
  })

  it('saves only the changed field, then refetches', async () => {
    renderPage()
    const members = within(card('Members'))
    await userEvent.type(
      members.getByLabelText('Add members by email'),
      'new@illinois.edu{Enter}',
    )
    await userEvent.click(members.getByRole('button', { name: 'Update' }))
    await waitFor(() => expect(state.call).toHaveBeenCalled())
    expect(state.call).toHaveBeenCalledWith('CS101', {
      approved_emails_list: [
        OWNER,
        'm1@illinois.edu',
        'a1@illinois.edu',
        'x@gmail.com',
        'new@illinois.edu',
      ],
    })
    await waitFor(() => expect(state.refetch).toHaveBeenCalled())
  })

  it('saves only the list whose Update was clicked', async () => {
    renderPage()
    const members = within(card('Members'))
    const admins = within(card('Administrators'))
    await userEvent.type(
      members.getByLabelText('Add members by email'),
      'new@illinois.edu{Enter}',
    )
    await userEvent.type(
      admins.getByLabelText('Add admins by email'),
      'boss@illinois.edu{Enter}',
    )
    await userEvent.click(admins.getByRole('button', { name: 'Update' }))
    await waitFor(() => expect(state.call).toHaveBeenCalled())
    expect(state.call.mock.calls[0]![1]).toEqual({
      course_admins: [
        'a1@illinois.edu',
        'sa@illinois.edu',
        'boss@illinois.edu',
      ],
    })
    await waitFor(() =>
      expect(admins.queryByText('1 unsaved change')).not.toBeInTheDocument(),
    )
    expect(members.getByText('1 unsaved change')).toBeInTheDocument()
  })

  it('does not save hidden member changes under logged-in access', async () => {
    const view = renderPage()
    await userEvent.type(
      within(card('Members')).getByLabelText('Add members by email'),
      'new@illinois.edu{Enter}',
    )
    state.metadata = { ...state.metadata, allow_logged_in_users: true }
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <AccessAndSharingPage courseName="CS101" />
      </QueryClientProvider>,
    )
    const admins = within(card('Administrators'))
    await userEvent.type(
      admins.getByLabelText('Add admins by email'),
      'boss@illinois.edu{Enter}',
    )
    await userEvent.click(admins.getByRole('button', { name: 'Update' }))
    await waitFor(() => expect(state.call).toHaveBeenCalled())
    expect(state.call.mock.calls[0]![1]).toEqual({
      course_admins: [
        'a1@illinois.edu',
        'sa@illinois.edu',
        'boss@illinois.edu',
      ],
    })
  })

  it('locks only the list being saved', async () => {
    let finish!: (ok: boolean) => void
    state.call.mockReturnValue(new Promise((r) => (finish = r)))
    renderPage()
    const members = within(card('Members'))
    const admins = within(card('Administrators'))
    await userEvent.type(
      members.getByLabelText('Add members by email'),
      'new@illinois.edu{Enter}',
    )
    await userEvent.click(members.getByRole('button', { name: 'Update' }))
    expect(members.getByLabelText('Add members by email')).toBeDisabled()
    expect(
      members.getByRole('button', { name: 'Remove m1@illinois.edu' }),
    ).toBeDisabled()
    expect(admins.getByLabelText('Add admins by email')).toBeEnabled()
    finish(true)
    await waitFor(() =>
      expect(members.getByLabelText('Add members by email')).toBeEnabled(),
    )
  })

  it('disables every save while one is running', async () => {
    let finish!: (ok: boolean) => void
    state.call.mockReturnValue(new Promise((r) => (finish = r)))
    renderPage()
    const members = within(card('Members'))
    const admins = within(card('Administrators'))
    await userEvent.type(
      members.getByLabelText('Add members by email'),
      'new@illinois.edu{Enter}',
    )
    await userEvent.type(
      admins.getByLabelText('Add admins by email'),
      'boss@illinois.edu{Enter}',
    )
    await userEvent.click(members.getByRole('button', { name: 'Update' }))
    expect(admins.getByRole('button', { name: 'Update' })).toBeDisabled()
    expect(screen.getByLabelText('Change access')).toBeDisabled()

    finish(true)
    await waitFor(() =>
      expect(admins.getByRole('button', { name: 'Update' })).toBeEnabled(),
    )
    expect(screen.getByLabelText('Change access')).toBeEnabled()
  })

  it('keeps the input and shows the reason for an invalid email', async () => {
    renderPage()
    const members = within(card('Members'))
    await userEvent.type(
      members.getByLabelText('Add members by email'),
      'nope{Enter}',
    )
    expect(members.getByRole('alert')).toHaveTextContent('isn’t a valid email')
    expect(members.getByLabelText('Add members by email')).toHaveValue('nope')
  })

  it('offers Make admin for a member and moves them', async () => {
    renderPage()
    const admins = within(card('Administrators'))
    await userEvent.type(
      admins.getByLabelText('Add admins by email'),
      'm1@illinois.edu{Enter}',
    )
    await userEvent.click(admins.getByRole('button', { name: 'Make admin' }))
    expect(admins.getByText('New')).toBeInTheDocument()
    expect(
      within(card('Members')).queryByText('m1@illinois.edu'),
    ).not.toBeInTheDocument()
  })

  it('asks for confirmation before removing yourself as admin', async () => {
    renderPage()
    const admins = within(card('Administrators'))
    await userEvent.click(
      admins.getByRole('button', { name: 'Remove a1@illinois.edu' }),
    )
    await userEvent.click(admins.getByRole('button', { name: 'Update' }))
    expect(
      await screen.findByText('Remove yourself as an admin?'),
    ).toBeInTheDocument()
    expect(state.call).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Remove myself' }))
    await waitFor(() => expect(state.call).toHaveBeenCalled())
    expect(state.call.mock.calls[0]![1]).toEqual({
      course_admins: ['sa@illinois.edu'],
    })
  })

  it('keeps pending changes and offers a retry when Update fails', async () => {
    state.call.mockResolvedValue(false)
    renderPage()
    const members = within(card('Members'))
    await userEvent.type(
      members.getByLabelText('Add members by email'),
      'new@illinois.edu{Enter}',
    )
    await userEvent.click(members.getByRole('button', { name: 'Update' }))
    expect(await members.findByText('Update failed')).toBeInTheDocument()
    expect(members.getByText('New')).toBeInTheDocument()
    expect(
      members.getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument()
  })

  it('hides Members under logged-in and public access', () => {
    state.metadata = { ...state.metadata, allow_logged_in_users: true }
    renderPage()
    expect(screen.getByRole('heading', { name: 'Members' })).toBeInTheDocument()
    expect(screen.queryByText('m1@illinois.edu')).not.toBeInTheDocument()
    expect(
      screen.getByText(/applies only when access is Private/),
    ).toBeVisible()
  })

  it('shows the current access level and the link', () => {
    renderPage()
    expect(screen.getByText('Private (only invited members)')).toBeVisible()
    expect(screen.getByLabelText('Chatbot link')).toHaveValue(
      `${window.location.origin}/CS101`,
    )
  })

  it('shows Retry when the page fails to load', async () => {
    state.isError = true
    renderPage()
    expect(screen.getByText('This page failed to load')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(state.refetch).toHaveBeenCalled()
  })
})

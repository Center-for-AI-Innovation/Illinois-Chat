import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  createTestQueryClient,
  renderWithProviders,
} from '~/test-utils/renderWithProviders'

// Return the same stand-in component for each tag. A new function per access
// makes React remount the modal on every re-render (e.g. when its metadata
// query resolves), detaching elements a test is about to click.
vi.mock('framer-motion', () => {
  const components = new Map<PropertyKey, (props: any) => any>()
  return {
    motion: new Proxy(
      {},
      {
        get: (_target, tag) => {
          if (!components.has(tag)) {
            components.set(tag, (props: any) =>
              React.createElement('div', props),
            )
          }
          return components.get(tag)
        },
      },
    ),
  }
})

// Base UI's DropdownMenu drives its open/close state off real CSS animations
// (animationend events), which jsdom never fires. That leaves the popup's
// mount/unmount timing nondeterministic in tests, closing itself moments
// after opening independent of any interaction. This app's tests only need
// to verify that selecting an access-level option calls the right handler,
// not that Base UI's floating popup positions/animates correctly (that's
// covered by Base UI's own test suite) — so render a minimal, always-open
// stand-in instead of the real popup.
vi.mock('@/components/shadcn/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) =>
    React.createElement(React.Fragment, null, children),
  DropdownMenuTrigger: ({ render }: any) => render,
  DropdownMenuContent: ({ children }: any) =>
    React.createElement('div', null, children),
  DropdownMenuRadioGroup: ({ children, onValueChange }: any) =>
    React.createElement(
      'div',
      null,
      React.Children.map(children, (child: any) =>
        React.cloneElement(child, {
          onClick: () => onValueChange(child.props.value),
        }),
      ),
    ),
  DropdownMenuRadioItem: ({ children, onClick }: any) =>
    React.createElement('div', { role: 'menuitemradio', onClick }, children),
  DropdownMenuShortcut: ({ children }: any) =>
    React.createElement('span', null, children),
}))

vi.mock('../EmailListAccordion', () => ({
  default: ({ is_for_admins, metadata, disabled, onSaved }: any) =>
    React.createElement(
      'div',
      { 'data-disabled': String(Boolean(disabled)) },
      is_for_admins
        ? `Admins accordion: ${(metadata?.course_admins ?? []).join(', ')}`
        : 'Members accordion',
      is_for_admins &&
        React.createElement('button', { onClick: onSaved }, 'Save admins'),
    ),
}))

vi.mock('~/utils/apiUtils', async (importOriginal) => {
  const actual: any = await importOriginal()
  return {
    ...actual,
    callSetCourseMetadata: vi.fn(async () => true),
    // The modal reads current settings from the shared query; serve a
    // private project unless a test overrides it.
    fetchCourseMetadata: vi.fn(async () => ({
      is_private: true,
      allow_logged_in_users: false,
    })),
  }
})

describe('ShareSettingsModal', () => {
  it('does not render when closed', async () => {
    const ShareSettingsModal = (await import('../ShareSettingsModal')).default
    renderWithProviders(
      <ShareSettingsModal
        opened={false}
        onClose={vi.fn()}
        projectName="CS101"
        metadata={{ is_private: true, allow_logged_in_users: false } as any}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )
    expect(screen.queryByText(/Share your chatbot/i)).not.toBeInTheDocument()
  })

  it('copies share link and changes access level', async () => {
    const user = userEvent.setup()
    const { callSetCourseMetadata } = await import('~/utils/apiUtils')
    const writeSpy = vi
      .spyOn((navigator as any).clipboard, 'writeText')
      .mockResolvedValue(undefined)

    const ShareSettingsModal = (await import('../ShareSettingsModal')).default
    const onClose = vi.fn()
    const queryClient = createTestQueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    renderWithProviders(
      <ShareSettingsModal
        opened={true}
        onClose={onClose}
        projectName="CS101"
        metadata={{ is_private: true, allow_logged_in_users: false } as any}
      />,
      { homeContext: { dispatch: vi.fn() }, queryClient },
    )

    await user.click(screen.getByRole('button', { name: /Copy share link/i }))
    expect(writeSpy).toHaveBeenCalled()

    // Change to public.
    await user.click(
      screen.getByRole('button', { name: /Change access|Access/i }),
    )
    await user.click(
      await screen.findByText(/Public \(anyone with the link\)/i),
    )

    await waitFor(() =>
      expect(callSetCourseMetadata as any).toHaveBeenCalledWith(
        'CS101',
        // Only the access fields; never the rest of the metadata.
        { is_private: false, allow_logged_in_users: false },
      ),
    )
    // Hub sections refetch so the bot moves section and badge.
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pagedChatbots'] }),
    )

    // Close button works.
    await user.click(screen.getByText('✕'))
    expect(onClose).toHaveBeenCalled()
  })

  it('shows member controls when transitioning back to invited access', async () => {
    const user = userEvent.setup()

    const ShareSettingsModal = (await import('../ShareSettingsModal')).default
    renderWithProviders(
      <ShareSettingsModal
        opened={true}
        onClose={vi.fn()}
        projectName="CS101"
        metadata={{ is_private: false, allow_logged_in_users: false } as any}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    await user.click(
      screen.getByRole('button', { name: /Change access|Access/i }),
    )
    await user.click(
      screen.getByRole('menuitemradio', {
        name: /Private \(only invited members\)/i,
      }),
    )

    await waitFor(() =>
      expect(screen.getByText(/Members accordion/i)).toBeInTheDocument(),
    )
    expect(screen.getByText(/Admins accordion/i)).toBeInTheDocument()
  })

  it('edits admins from fresh server data, not the stale prop', async () => {
    const { fetchCourseMetadata } = await import('~/utils/apiUtils')
    vi.mocked(fetchCourseMetadata).mockResolvedValueOnce({
      is_private: true,
      allow_logged_in_users: false,
      course_admins: [],
    } as any)

    const ShareSettingsModal = (await import('../ShareSettingsModal')).default
    renderWithProviders(
      <ShareSettingsModal
        opened={true}
        onClose={vi.fn()}
        projectName="CS101"
        // e.g. an old copy from the chatbot hub's list
        metadata={
          {
            is_private: true,
            allow_logged_in_users: false,
            course_admins: ['removed@example.com'],
          } as any
        }
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    // The stale copy is shown at first, with editing blocked.
    const admins = screen.getByText(/Admins accordion/i)
    expect(admins).toHaveTextContent('removed@example.com')
    expect(admins).toHaveAttribute('data-disabled', 'true')

    // Once fresh data arrives, the removed admin is gone and edits are allowed.
    await waitFor(() =>
      expect(screen.getByText(/Admins accordion/i)).not.toHaveTextContent(
        'removed@example.com',
      ),
    )
    expect(screen.getByText(/Admins accordion/i)).toHaveAttribute(
      'data-disabled',
      'false',
    )
  })

  it('stays read-only with an error when the fresh load fails', async () => {
    const { fetchCourseMetadata } = await import('~/utils/apiUtils')
    const original = vi.mocked(fetchCourseMetadata).getMockImplementation()
    vi.mocked(fetchCourseMetadata).mockRejectedValue(new Error('down'))
    try {
      const ShareSettingsModal = (await import('../ShareSettingsModal')).default
      renderWithProviders(
        <ShareSettingsModal
          opened={true}
          onClose={vi.fn()}
          projectName="CS101"
          metadata={
            {
              is_private: true,
              allow_logged_in_users: false,
              course_admins: ['removed@example.com'],
            } as any
          }
        />,
        { homeContext: { dispatch: vi.fn() } },
      )

      // The query retries once before failing.
      expect(
        await screen.findByRole('alert', {}, { timeout: 3000 }),
      ).toHaveTextContent(/Couldn't load the current sharing settings/)
      expect(screen.getByText(/Admins accordion/i)).toHaveAttribute(
        'data-disabled',
        'true',
      )
      expect(
        screen.getByRole('button', { name: /Change access|Access/i }),
      ).toBeDisabled()
    } finally {
      vi.mocked(fetchCourseMetadata).mockImplementation(original!)
    }
  })

  it('on reopen, a cached copy stays read-only until the reload finishes', async () => {
    const { fetchCourseMetadata } = await import('~/utils/apiUtils')
    let resolveFetch: (m: any) => void = () => {}
    vi.mocked(fetchCourseMetadata).mockImplementationOnce(
      () => new Promise((resolve) => (resolveFetch = resolve)),
    )

    // A copy cached by an earlier opening, now out of date.
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(['courseMetadata', 'CS101'], {
      is_private: true,
      allow_logged_in_users: false,
      course_admins: ['removed@example.com'],
    })

    const ShareSettingsModal = (await import('../ShareSettingsModal')).default
    renderWithProviders(
      <ShareSettingsModal
        opened={true}
        onClose={vi.fn()}
        projectName="CS101"
        metadata={{ is_private: true, allow_logged_in_users: false } as any}
      />,
      { homeContext: { dispatch: vi.fn() }, queryClient },
    )

    const admins = screen.getByText(/Admins accordion/i)
    expect(admins).toHaveTextContent('removed@example.com')
    expect(admins).toHaveAttribute('data-disabled', 'true')

    resolveFetch({
      is_private: true,
      allow_logged_in_users: false,
      course_admins: [],
    })

    await waitFor(() =>
      expect(screen.getByText(/Admins accordion/i)).toHaveAttribute(
        'data-disabled',
        'false',
      ),
    )
    expect(screen.getByText(/Admins accordion/i)).not.toHaveTextContent(
      'removed@example.com',
    )
  })

  it('refreshes the hub list after an admin or member list edit', async () => {
    const user = userEvent.setup()
    const ShareSettingsModal = (await import('../ShareSettingsModal')).default
    const queryClient = createTestQueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    renderWithProviders(
      <ShareSettingsModal
        opened={true}
        onClose={vi.fn()}
        projectName="CS101"
        metadata={{ is_private: true, allow_logged_in_users: false } as any}
      />,
      { homeContext: { dispatch: vi.fn() }, queryClient },
    )
    await waitFor(() =>
      expect(screen.getByText(/Admins accordion/i)).toHaveAttribute(
        'data-disabled',
        'false',
      ),
    )

    await user.click(screen.getByRole('button', { name: 'Save admins' }))

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['allCourseMetadata'],
    })
    // The hub card passes its pagedChatbots copy into this modal.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['pagedChatbots'] })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

import { ThemeProvider } from '~/contexts/ThemeContext'
import PromptingAndBehaviorPage from '~/pages/[course_name]/prompting-and-behavior'

vi.mock('~/hooks/queries/useFetchCourseMetadata', () => ({
  useFetchCourseMetadata: () => ({
    data: { course_owner: 'owner@example.com', course_admins: [] },
    isLoading: false,
    isError: false,
  }),
}))
vi.mock('~/components/UIUC-Components/navbars/Navbar', () => ({
  default: () => <div data-testid="navbar" />,
}))
vi.mock('~/hooks/queries/useFetchIsSuperAdmin', () => ({
  useFetchIsSuperAdmin: () => ({ data: false, isLoading: false }),
}))
vi.mock('~/components/UIUC-Components/MainPageBackground', () => ({
  LoadingPlaceholderForAdminPages: () => <div>Loading</div>,
}))
vi.mock('~/components/UIUC-Components/CannotEditGPT4', () => ({
  CannotEditGPT4Page: () => <div>cannot-edit-gpt4</div>,
}))
vi.mock(
  '~/components/UIUC-Components/prompting-and-behavior/PromptingAndBehaviorContent',
  () => ({ PromptingAndBehaviorContent: () => <div>prompting-body</div> }),
)
vi.mock(
  '~/components/UIUC-Components/prompting-and-behavior/usePromptingSettings',
  () => ({ usePromptingSettings: () => ({}) }),
)

function renderPage(courseName: string) {
  globalThis.__TEST_ROUTER__ = {
    isReady: true,
    query: { course_name: courseName },
    pathname: '/[course_name]/prompting-and-behavior',
    asPath: `/${courseName}/prompting-and-behavior`,
  }
  return render(
    <ThemeProvider>
      <PromptingAndBehaviorPage />
    </ThemeProvider>,
  )
}

describe('prompting-and-behavior page', () => {
  beforeEach(() => {
    globalThis.__TEST_AUTH__ = {
      isAuthenticated: true,
      user: { profile: { email: 'owner@example.com' } },
    }
  })
  afterEach(() => {
    globalThis.__TEST_AUTH__ = undefined
    globalThis.__TEST_ROUTER__ = undefined
  })

  it('shows CannotEditGPT4Page for special names', () => {
    renderPage('global')
    expect(screen.getByText('cannot-edit-gpt4')).toBeInTheDocument()
  })

  it('renders the body inside AdminLayout for the owner', () => {
    renderPage('CS101')
    expect(screen.getByText('prompting-body')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Skip to admin content' }),
    ).toBeInTheDocument()
  })

  it('does not render the body when access is refused', () => {
    globalThis.__TEST_AUTH__ = {
      isAuthenticated: true,
      user: { profile: { email: 'other@example.com' } },
    }
    renderPage('CS101')
    expect(screen.queryByText('prompting-body')).not.toBeInTheDocument()
  })
})

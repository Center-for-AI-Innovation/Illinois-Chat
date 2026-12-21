import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

const access = vi.hoisted(() => ({ allowed: true }))

vi.mock('~/components/UIUC-Components/admin-layout/AdminLayout', () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) =>
    access.allowed ? <div data-testid="admin-layout">{children}</div> : null,
}))
vi.mock('../UsageAnalysisContent', () => ({
  UsageAnalysisContent: ({ courseName }: { courseName: string }) => (
    <div data-testid="usage-body">{courseName}</div>
  ),
}))

import UsageAnalysisPage from '~/pages/[course_name]/usage-analysis'

afterEach(() => {
  access.allowed = true
  globalThis.__TEST_ROUTER__ = undefined
})

describe('usage-analysis page', () => {
  it('renders the body inside AdminLayout', () => {
    globalThis.__TEST_ROUTER__ = {
      isReady: true,
      query: { course_name: 'bot' },
    }
    render(<UsageAnalysisPage />)
    const body = screen.getByTestId('usage-body')
    expect(screen.getByTestId('admin-layout').contains(body)).toBe(true)
  })

  it('does not render the body when AdminLayout denies access', () => {
    access.allowed = false
    globalThis.__TEST_ROUTER__ = {
      isReady: true,
      query: { course_name: 'bot' },
    }
    render(<UsageAnalysisPage />)
    expect(screen.queryByTestId('usage-body')).toBeNull()
  })
})

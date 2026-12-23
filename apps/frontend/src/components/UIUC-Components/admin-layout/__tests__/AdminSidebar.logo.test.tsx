import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { SidebarProvider } from '@/components/shadcn/ui/sidebar'
import { ThemeProvider } from '~/contexts/ThemeContext'
import { AdminSidebar } from '../AdminSidebar'

const fetchPresignedUrl = vi.hoisted(() => vi.fn())
vi.mock('~/utils/apiUtils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('~/utils/apiUtils')>()),
  fetchPresignedUrl,
}))

const DEFAULT_LOGO = '/media/logo_illinois.png'

// jsdom never loads images, and AvatarImage renders only once its src loads.
class LoadedImage {
  complete = true
  naturalWidth = 1
  src = ''
}

function sidebar(logoKey?: string) {
  return (
    <ThemeProvider>
      <SidebarProvider>
        <AdminSidebar courseName="CS101" logoKey={logoKey} />
      </SidebarProvider>
    </ThemeProvider>
  )
}

function renderSidebar(logoKey?: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(sidebar(logoKey), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

const logoSrc = (container: HTMLElement) =>
  container.querySelector('[data-slot="avatar"] img')?.getAttribute('src')

describe('AdminSidebar logo', () => {
  beforeEach(() => {
    globalThis.__TEST_ROUTER__ = { pathname: '/[course_name]/dashboard' }
    vi.stubGlobal('Image', LoadedImage)
    fetchPresignedUrl.mockReset()
    fetchPresignedUrl.mockImplementation((key: string) =>
      Promise.resolve(`https://s3.test/${key}`),
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    globalThis.__TEST_ROUTER__ = undefined
  })

  it('shows the default logo when the project has none', () => {
    const { container } = renderSidebar('')

    expect(logoSrc(container)).toBe(DEFAULT_LOGO)
    expect(fetchPresignedUrl).not.toHaveBeenCalled()
  })

  it('follows the project logo as it is uploaded, replaced and removed', async () => {
    const { container, rerender } = renderSidebar('')

    rerender(sidebar('old.png'))
    await waitFor(() =>
      expect(logoSrc(container)).toBe('https://s3.test/old.png'),
    )
    expect(fetchPresignedUrl).toHaveBeenCalledWith('old.png', 'CS101')

    rerender(sidebar('new.png'))
    await waitFor(() =>
      expect(logoSrc(container)).toBe('https://s3.test/new.png'),
    )

    rerender(sidebar(''))
    expect(logoSrc(container)).toBe(DEFAULT_LOGO)
  })

  it('falls back to the default logo when the project logo cannot be fetched', async () => {
    fetchPresignedUrl.mockResolvedValue(null)
    const { container } = renderSidebar('gone.png')

    expect(logoSrc(container)).toBeUndefined()
    await waitFor(() => expect(logoSrc(container)).toBe(DEFAULT_LOGO), {
      timeout: 2000,
    })
  })
})

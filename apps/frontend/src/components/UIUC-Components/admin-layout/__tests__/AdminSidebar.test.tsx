import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { SidebarProvider, useSidebar } from '@/components/shadcn/ui/sidebar'
import { ThemeProvider } from '~/contexts/ThemeContext'
import { AdminSidebar } from '../AdminSidebar'
import { ADMIN_SETTINGS_PAGES } from '../admin-pages'

function renderSidebar(pathname: string, replace = vi.fn()) {
  globalThis.__TEST_ROUTER__ = { pathname, replace }
  return render(
    <ThemeProvider>
      <SidebarProvider>
        <AdminSidebar courseName="CS101" />
        {/* Stand-in for AdminLayout's scrolling content. */}
        <main id="admin-panel-content">
          <h2 id="default-model">Set the Default Model</h2>
          <h2 id="commercial">Commercial LLMs</h2>
        </main>
      </SidebarProvider>
    </ThemeProvider>,
  )
}

describe('AdminSidebar', () => {
  // jsdom has no scrolling; vitest.setup stubs these on HTMLElement.prototype.
  let scrollIntoView: ReturnType<typeof vi.spyOn>
  let scrollTo: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    scrollIntoView = vi
      .spyOn(HTMLElement.prototype, 'scrollIntoView')
      .mockImplementation(() => {})
    scrollTo = vi
      .spyOn(HTMLElement.prototype, 'scrollTo')
      .mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
    globalThis.__TEST_ROUTER__ = undefined
    window.location.hash = ''
  })

  it('lists Project Identity then User Access and Sharing after Project Data, with its sections as sub-items', () => {
    const paths = ADMIN_SETTINGS_PAGES.map((p) => p.path)
    expect(paths.slice(0, 3)).toEqual([
      'project-data',
      'project-identity',
      'access-and-sharing',
    ])
    expect(paths.indexOf('ai-models')).toBe(3)
    const accessPage = ADMIN_SETTINGS_PAGES.find(
      (p) => p.path === 'access-and-sharing',
    )
    expect(accessPage).toMatchObject({ title: 'User Access and Sharing' })
    expect(accessPage!.sections?.map((s) => s.id)).toEqual([
      'access-settings',
      'members',
      'admins',
    ])
  })

  it('lists every registered page with a course-scoped link', () => {
    renderSidebar('/[course_name]/dashboard')

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/CS101/dashboard',
    )
    for (const page of ADMIN_SETTINGS_PAGES) {
      expect(screen.getByRole('link', { name: page.title })).toHaveAttribute(
        'href',
        `/CS101/${page.path}`,
      )
    }
    expect(screen.getByRole('link', { name: 'Go to Chat' })).toHaveAttribute(
      'href',
      '/CS101/chat',
    )
  })

  it("renders the active page's sections as sub-items, first one active", () => {
    renderSidebar('/[course_name]/ai-models')

    const first = screen.getByRole('link', { name: 'Set the Default Model' })
    expect(first).toHaveAttribute('href', '/CS101/ai-models#default-model')
    expect(first).toHaveAttribute('data-active')
    expect(
      screen.getByRole('link', { name: 'Commercial LLMs' }),
    ).not.toHaveAttribute('data-active')
    expect(
      screen.getByRole('link', { name: 'AI Models (LLMs)' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('follows the URL hash', () => {
    renderSidebar('/[course_name]/ai-models')

    act(() => {
      window.location.hash = '#commercial'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })

    expect(
      screen.getByRole('link', { name: 'Commercial LLMs' }),
    ).toHaveAttribute('data-active')
    expect(
      screen.getByRole('link', { name: 'Set the Default Model' }),
    ).not.toHaveAttribute('data-active')
  })

  it('highlights a page without sections when it is current', () => {
    renderSidebar('/[course_name]/tools')

    const tools = screen.getByRole('link', { name: 'Tools' })
    expect(tools).toHaveAttribute('data-active')
    expect(tools).toHaveAttribute('aria-current', 'page')
  })

  it('leaves a section link to the router, without scrolling itself', () => {
    renderSidebar('/[course_name]/ai-models')
    const link = screen.getByRole('link', { name: 'Commercial LLMs' })
    let handlerPrevented: boolean | undefined
    document.addEventListener(
      'click',
      (e) => {
        handlerPrevented = e.defaultPrevented
        e.preventDefault()
      },
      { once: true },
    )
    link.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
    )

    expect(handlerPrevented).toBe(false)
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('moves the highlight as the reader scrolls, without touching the URL', async () => {
    renderSidebar('/[course_name]/ai-models')
    const main = document.getElementById('admin-panel-content') as HTMLElement
    const rect = (top: number) => ({ top }) as DOMRect
    vi.spyOn(main, 'getBoundingClientRect').mockReturnValue(rect(0))
    vi.spyOn(
      document.getElementById('default-model') as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue(rect(-300))
    vi.spyOn(
      document.getElementById('commercial') as HTMLElement,
      'getBoundingClientRect',
    ).mockReturnValue(rect(40))
    const before = window.location.href

    act(() => {
      main.dispatchEvent(new Event('scroll'))
    })

    await vi.waitFor(() =>
      expect(
        screen.getByRole('link', { name: 'Commercial LLMs' }),
      ).toHaveAttribute('data-active'),
    )
    expect(
      screen.getByRole('link', { name: 'Set the Default Model' }),
    ).not.toHaveAttribute('data-active')
    expect(window.location.href).toBe(before)
  })

  it('highlights the current page only while its section list is closed', async () => {
    const user = userEvent.setup()
    renderSidebar('/[course_name]/ai-models')
    const page = screen.getByRole('link', { name: 'AI Models (LLMs)' })
    expect(page).not.toHaveAttribute('data-active')

    await user.click(
      screen.getByRole('button', { name: 'Toggle AI Models (LLMs) sections' }),
    )
    expect(page).toHaveAttribute('data-active')
  })

  it('scrolls back to the top and clears the hash through the router when the current page item is clicked', async () => {
    const user = userEvent.setup()
    const replace = vi.fn()
    window.location.hash = '#commercial'
    renderSidebar('/[course_name]/ai-models', replace)

    await user.click(screen.getByRole('link', { name: 'AI Models (LLMs)' }))

    expect(scrollTo.mock.contexts[0]).toBe(
      document.getElementById('admin-panel-content'),
    )
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
    expect(replace).toHaveBeenCalledWith('/CS101/ai-models', undefined, {
      shallow: true,
      scroll: false,
    })
  })

  it('only scrolls when the current page item is clicked and there is no hash', async () => {
    const user = userEvent.setup()
    const replace = vi.fn()
    window.location.hash = ''
    renderSidebar('/[course_name]/ai-models', replace)

    await user.click(screen.getByRole('link', { name: 'AI Models (LLMs)' }))

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
    expect(replace).not.toHaveBeenCalled()
  })

  it('lets links to other pages navigate normally, without preventDefault', () => {
    renderSidebar('/[course_name]/tools')
    const link = screen.getByRole('link', { name: 'AI Models (LLMs)' })
    // Runs after React's handlers (document is above the root). Record what
    // they did, then cancel so jsdom does not attempt a real navigation.
    let handlerPrevented: boolean | undefined
    document.addEventListener(
      'click',
      (e) => {
        handlerPrevented = e.defaultPrevented
        e.preventDefault()
      },
      { once: true },
    )
    link.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
    )
    expect(handlerPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('changes the theme with the toggle group', async () => {
    const user = userEvent.setup()
    renderSidebar('/[course_name]/ai-models')

    await user.click(screen.getByRole('button', { name: 'Dark' }))

    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('keeps section lists as the user left them after a rail toggle', async () => {
    const user = userEvent.setup()
    renderSidebar('/[course_name]/project-data')
    const toggle = (title: string) =>
      screen.getByRole('button', { name: `Toggle ${title} sections` })

    await user.click(toggle('AI Models (LLMs)'))
    await user.click(toggle('Project Data'))
    await user.keyboard('{Control>}b{/Control}')
    await user.keyboard('{Control>}b{/Control}')

    expect(toggle('AI Models (LLMs)')).toHaveAttribute('aria-expanded', 'true')
    expect(toggle('Project Data')).toHaveAttribute('aria-expanded', 'false')
  })

  it.each(['AI Models (LLMs)', 'Tools', 'Go to Chat'])(
    'keeps focus on the %s link through a rail toggle',
    async (name) => {
      const user = userEvent.setup()
      renderSidebar('/[course_name]/ai-models')
      const link = screen.getByRole('link', { name })
      act(() => link.focus())

      await user.keyboard('{Control>}b{/Control}')
      expect(screen.getByLabelText('Project settings')).toHaveAttribute(
        'data-collapsible',
        'icon',
      )
      expect(link).toHaveFocus()

      await user.keyboard('{Control>}b{/Control}')
      expect(link).toHaveFocus()
    },
  )

  it('hands focus between the two theme controls on a rail toggle', async () => {
    localStorage.setItem('theme', 'dark')
    const user = userEvent.setup()
    renderSidebar('/[course_name]/tools')
    act(() => screen.getByRole('button', { name: 'Dark' }).focus())

    await user.keyboard('{Control>}b{/Control}')
    expect(
      screen.getByRole('button', { name: 'Theme: Dark. Switch to Default' }),
    ).toHaveFocus()

    await user.keyboard('{Control>}b{/Control}')
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveFocus()
  })

  it('does not move focus to the theme control when focus is elsewhere', async () => {
    const user = userEvent.setup()
    renderSidebar('/[course_name]/tools')
    act(() => screen.getByRole('button', { name: 'Dark' }).focus())
    act(() => screen.getByRole('link', { name: 'Tools' }).focus())

    await user.keyboard('{Control>}b{/Control}')

    expect(screen.getByRole('link', { name: 'Tools' })).toHaveFocus()
  })

  describe('collapsed to a rail', () => {
    function renderRail(pathname = '/[course_name]/tools') {
      globalThis.__TEST_ROUTER__ = { pathname }
      return render(
        <ThemeProvider>
          <SidebarProvider defaultOpen={false}>
            <AdminSidebar courseName="CS101" />
          </SidebarProvider>
        </ThemeProvider>,
      )
    }

    it('stays reachable instead of hiding', () => {
      renderRail()

      const sidebar = screen.getByLabelText('Project settings')
      expect(sidebar).not.toHaveAttribute('inert')
      expect(sidebar).toHaveAttribute('data-collapsible', 'icon')
      expect(screen.getByRole('link', { name: 'Go to Chat' })).toHaveAttribute(
        'href',
        '/CS101/chat',
      )
      expect(screen.getByRole('link', { name: 'Tools' })).toHaveAttribute(
        'href',
        '/CS101/tools',
      )
      expect(
        screen.getByRole('link', { name: 'AI Models (LLMs)' }),
      ).toHaveAttribute('href', '/CS101/ai-models')
    })

    it('shows a tooltip with the page name on hover', async () => {
      const user = userEvent.setup()
      renderRail()

      await user.hover(screen.getByRole('link', { name: 'Tools' }))

      expect(
        await screen.findByText('Tools', {
          selector: '[data-slot="tooltip-content"]',
        }),
      ).toBeInTheDocument()
    })

    it('keeps the current page active', () => {
      renderRail('/[course_name]/tools')

      const tools = screen.getByRole('link', { name: 'Tools' })
      expect(tools).toHaveAttribute('data-active')
      expect(tools).toHaveAttribute('aria-current', 'page')
    })

    it('shows a tooltip on hover and links straight to a page with sections', async () => {
      const user = userEvent.setup()
      renderRail()
      const link = screen.getByRole('link', { name: 'AI Models (LLMs)' })

      expect(link).toHaveAttribute('href', '/CS101/ai-models')
      await user.hover(link)

      expect(
        await screen.findByText('AI Models (LLMs)', {
          selector: '[data-slot="tooltip-content"]',
        }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: 'Set the Default Model' }),
      ).not.toBeInTheDocument()
    })

    it('cycles the theme on each click of the footer icon', async () => {
      localStorage.setItem('theme', 'light')
      const user = userEvent.setup()
      renderRail()

      await user.click(
        screen.getByRole('button', { name: 'Theme: Light. Switch to Dark' }),
      )
      expect(document.documentElement).toHaveClass('dark')
      await user.click(
        screen.getByRole('button', { name: 'Theme: Dark. Switch to Default' }),
      )
      await user.click(
        screen.getByRole('button', { name: 'Theme: Default. Switch to Light' }),
      )
      expect(
        screen.getByRole('button', { name: 'Theme: Light. Switch to Dark' }),
      ).toBeInTheDocument()
    })

    it('ignores the collapsed state in the mobile sheet', async () => {
      vi.stubGlobal('innerWidth', 500)
      globalThis.__TEST_ROUTER__ = { pathname: '/[course_name]/ai-models' }
      function OpenSheet() {
        const { setOpenMobile } = useSidebar()
        return <button onClick={() => setOpenMobile(true)}>open sheet</button>
      }
      const user = userEvent.setup()
      render(
        <ThemeProvider>
          <SidebarProvider defaultOpen={false}>
            <OpenSheet />
            <AdminSidebar courseName="CS101" />
          </SidebarProvider>
        </ThemeProvider>,
      )

      await user.click(screen.getByRole('button', { name: 'open sheet' }))

      expect(await screen.findByText('CS101')).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Go to Chat' }),
      ).toHaveTextContent('Go to Chat')
      expect(screen.getByText('Project Settings')).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Set the Default Model' }),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument()
      expect(document.querySelector('[data-collapsible="icon"]')).toBeNull()
    })
  })
})

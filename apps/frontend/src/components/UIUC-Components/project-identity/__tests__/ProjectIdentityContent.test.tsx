import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'

const api = vi.hoisted(() => ({
  callSetCourseMetadata: vi.fn(async () => true),
  uploadToS3: vi.fn(async () => 'logos/new.png'),
  fetchPresignedUrl: vi.fn(async (k: string) => `https://s3/${k}`),
}))
vi.mock('~/utils/apiUtils', () => api)
vi.mock('~/utils/toastUtils', () => ({
  showSuccessToast: vi.fn(),
  showErrorToast: vi.fn(),
}))
vi.mock('~/hooks/queries/useSearchTags', () => ({
  useSearchTags: () => ({ data: [] }),
}))

import { createTestQueryClient } from '~/test-utils/renderWithProviders'
import { useFetchCourseMetadata } from '~/hooks/queries/useFetchCourseMetadata'
import { ProjectIdentityContent } from '../ProjectIdentityContent'
import { PROJECT_IDENTITY_SECTIONS } from '../project-identity.sections'
import { ADMIN_SETTINGS_PAGES } from '~/components/UIUC-Components/admin-layout/admin-pages'
import { type CourseMetadata } from '~/types/courseMetadata'

const base = {
  project_description: 'desc',
  course_intro_message: 'hello',
  example_questions: ['Q1'],
  banner_image_s3: undefined,
  tags: [
    { category: 'projectType', value: 'Course' },
    { category: 'general', value: 'math' },
  ],
} as unknown as CourseMetadata

function Body() {
  const { data } = useFetchCourseMetadata({ courseName: 'CS101' })
  return <ProjectIdentityContent projectName="CS101" courseMetadata={data} />
}

function mount(meta: CourseMetadata = base) {
  const qc = createTestQueryClient()
  qc.setQueryData(['courseMetadataWithAccess', 'CS101'], {
    courseMetadata: meta,
    lastAccessedAt: null,
  })
  qc.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } })
  const view = render(
    <QueryClientProvider client={qc}>
      <Body />
    </QueryClientProvider>,
  )
  const refetchTo = (changes: Partial<CourseMetadata>) =>
    act(async () => {
      qc.setQueryData(['courseMetadataWithAccess', 'CS101'], {
        courseMetadata: { ...meta, ...changes },
        lastAccessedAt: null,
      })
      // React Query notifies observers on the next macrotask.
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  return { ...view, refetchTo }
}

const updateBtn = (title: string) =>
  screen.getByRole('button', { name: `Update ${title}` })

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  delete (globalThis as any).__TEST_ROUTER__
})

describe('ProjectIdentityContent', () => {
  it('renders the three section headings and registers them in the sidebar', () => {
    mount()
    for (const s of PROJECT_IDENTITY_SECTIONS) {
      expect(
        screen.getByRole('heading', { level: 2, name: s.title }),
      ).toBeInTheDocument()
    }
    const page = ADMIN_SETTINGS_PAGES.find((p) => p.path === 'project-identity')
    expect(page?.sections).toBe(PROJECT_IDENTITY_SECTIONS)
  })

  it('opens a section link at its heading once the page has loaded', async () => {
    const scrollIntoView = vi
      .spyOn(HTMLElement.prototype, 'scrollIntoView')
      .mockImplementation(() => {})
    window.location.hash = '#example-questions'
    mount()
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    expect(scrollIntoView.mock.contexts[0]).toBe(
      screen.getByRole('heading', { level: 2, name: 'Example Questions' }),
    )
    scrollIntoView.mockRestore()
    window.location.hash = ''
  })

  it('description: saves on Update, keeps the value, disables Update again', async () => {
    mount()
    expect(updateBtn('Project Description')).toBeDisabled()
    const ta = screen.getByLabelText('Project Description')
    await userEvent.clear(ta)
    await userEvent.type(ta, 'new desc')
    expect(api.callSetCourseMetadata).not.toHaveBeenCalled()
    await userEvent.click(updateBtn('Project Description'))
    expect(api.callSetCourseMetadata).toHaveBeenCalledTimes(1)
    expect(api.callSetCourseMetadata).toHaveBeenCalledWith('CS101', {
      project_description: 'new desc',
    })
    await waitFor(() => expect(updateBtn('Project Description')).toBeDisabled())
    expect(screen.getByLabelText('Project Description')).toHaveValue('new desc')
  })

  it('greeting saves course_intro_message', async () => {
    mount()
    const ta = screen.getByLabelText('Set a greeting')
    await userEvent.type(ta, '!')
    await userEvent.click(updateBtn('Greeting'))
    expect(api.callSetCourseMetadata).toHaveBeenCalledWith('CS101', {
      course_intro_message: 'hello!',
    })
    await waitFor(() => expect(updateBtn('Greeting')).toBeDisabled())
    expect(ta).toHaveValue('hello!')
  })

  it('example questions batch until Update and drop blank rows', async () => {
    mount()
    await userEvent.click(screen.getByRole('button', { name: /Add question/ }))
    await userEvent.click(screen.getByRole('button', { name: /Add question/ }))
    await userEvent.type(screen.getByLabelText('Example question 2'), 'Q2')
    expect(api.callSetCourseMetadata).not.toHaveBeenCalled()
    await userEvent.click(updateBtn('Example Questions'))
    expect(api.callSetCourseMetadata).toHaveBeenCalledTimes(1)
    expect(api.callSetCourseMetadata).toHaveBeenCalledWith('CS101', {
      example_questions: ['Q1', 'Q2'],
    })
    await waitFor(() => expect(updateBtn('Example Questions')).toBeDisabled())
  })

  it('tags: batched add + remove, one call with locked tags kept', async () => {
    mount()
    const input = screen.getByLabelText('Add a tag')
    await userEvent.type(input, 'chem{Enter}')
    await userEvent.click(screen.getByLabelText('Remove tag math'))
    expect(api.callSetCourseMetadata).not.toHaveBeenCalled()
    await userEvent.click(updateBtn('Tags'))
    expect(api.callSetCourseMetadata).toHaveBeenCalledTimes(1)
    expect(api.callSetCourseMetadata).toHaveBeenCalledWith('CS101', {
      tags: [
        { category: 'projectType', value: 'Course' },
        { category: 'general', value: 'chem' },
      ],
    })
    await waitFor(() => expect(updateBtn('Tags')).toBeDisabled())
    expect(screen.getByLabelText('Remove tag chem')).toBeInTheDocument()
  })

  const coAdminSave = {
    project_description: 'theirs',
    course_intro_message: 'their greeting',
    example_questions: ['Their Q'],
    tags: [{ category: 'general', value: 'physics' }],
  } as Partial<CourseMetadata>

  it("untouched cards follow a co-admin's save and stay clean", async () => {
    const { refetchTo } = mount()
    await refetchTo(coAdminSave)
    expect(screen.getByLabelText('Project Description')).toHaveValue('theirs')
    expect(screen.getByLabelText('Set a greeting')).toHaveValue(
      'their greeting',
    )
    expect(screen.getByLabelText('Example question 1')).toHaveValue('Their Q')
    expect(screen.getByLabelText('Remove tag physics')).toBeInTheDocument()
    expect(screen.queryByLabelText('Remove tag math')).not.toBeInTheDocument()
    for (const t of [
      'Project Description',
      'Greeting',
      'Tags',
      'Example Questions',
    ])
      expect(updateBtn(t)).toBeDisabled()
  })

  it('a card with only a blank row added still follows newer saves', async () => {
    const { refetchTo } = mount()
    await userEvent.click(screen.getByRole('button', { name: /Add question/ }))
    expect(screen.getByLabelText('Example question 2')).toHaveValue('')
    expect(updateBtn('Example Questions')).toBeDisabled()
    await refetchTo(coAdminSave)
    expect(screen.getByLabelText('Example question 1')).toHaveValue('Their Q')
    expect(
      screen.queryByLabelText('Example question 2'),
    ).not.toBeInTheDocument()
    expect(updateBtn('Example Questions')).toBeDisabled()
  })

  it('a refetch keeps edits in progress', async () => {
    const { refetchTo } = mount()
    await userEvent.type(screen.getByLabelText('Project Description'), '!')
    await userEvent.type(screen.getByLabelText('Example question 1'), '!')
    await userEvent.type(screen.getByLabelText('Add a tag'), 'chem{Enter}')
    await refetchTo(coAdminSave)
    expect(screen.getByLabelText('Project Description')).toHaveValue('desc!')
    expect(screen.getByLabelText('Example question 1')).toHaveValue('Q1!')
    expect(screen.getByLabelText('Remove tag chem')).toBeInTheDocument()
    expect(updateBtn('Project Description')).toBeEnabled()
  })

  it('cards follow refetches again after a save', async () => {
    const { refetchTo } = mount()
    await userEvent.type(screen.getByLabelText('Project Description'), '!')
    await userEvent.type(screen.getByLabelText('Example question 1'), '!')
    await userEvent.type(screen.getByLabelText('Add a tag'), 'chem{Enter}')
    for (const t of ['Project Description', 'Example Questions', 'Tags']) {
      await userEvent.click(updateBtn(t))
      await waitFor(() => expect(updateBtn(t)).toBeDisabled())
    }
    await refetchTo(coAdminSave)
    expect(screen.getByLabelText('Project Description')).toHaveValue('theirs')
    expect(screen.getByLabelText('Example question 1')).toHaveValue('Their Q')
    expect(screen.queryByLabelText('Remove tag chem')).not.toBeInTheDocument()
  })

  it('a failed save keeps the edit', async () => {
    mount()
    api.callSetCourseMetadata.mockResolvedValueOnce(false as any)
    await userEvent.type(screen.getByLabelText('Project Description'), '!')
    await userEvent.click(updateBtn('Project Description'))
    await waitFor(() => expect(updateBtn('Project Description')).toBeEnabled())
    expect(screen.getByLabelText('Project Description')).toHaveValue('desc!')
  })

  it('locks a card while its save is running, then unlocks it', async () => {
    mount()
    let finish!: (ok: boolean) => void
    api.callSetCourseMetadata.mockReturnValueOnce(
      new Promise<boolean>((resolve) => (finish = resolve)),
    )
    await userEvent.type(screen.getByLabelText('Add a tag'), 'chem{Enter}')
    await userEvent.click(updateBtn('Tags'))
    expect(screen.getByLabelText('Remove tag chem')).toBeDisabled()
    expect(screen.getByLabelText('Project Description')).toBeEnabled()
    await act(async () => finish(true))
    await waitFor(() =>
      expect(screen.getByLabelText('Remove tag chem')).toBeEnabled(),
    )
  })

  it('tags card does not clip the suggestions dropdown', () => {
    mount()
    const card = screen
      .getByLabelText('Add a tag')
      .closest('[data-slot="card"]')
    expect(card).toHaveClass('overflow-visible')
    expect(card).not.toHaveClass('overflow-hidden')
  })

  it('locked chips are labelled and do not consume the 5-tag limit', () => {
    mount({
      ...base,
      tags: [
        { category: 'projectType', value: 'Course' },
        { category: 'organization', value: 'Grainger Engineering' },
        { category: 'general', value: 'a' },
        { category: 'general', value: 'b' },
        { category: 'general', value: 'c' },
      ],
    } as CourseMetadata)
    expect(screen.getByText('Project type: Course')).toBeInTheDocument()
    expect(
      screen.getByText('Organization: Grainger Engineering'),
    ).toBeInTheDocument()
    expect(screen.getByText('Your tags')).toBeInTheDocument()
    expect(screen.getByText('3/5')).toBeInTheDocument()
    expect(screen.getByLabelText('Add a tag')).toBeEnabled()
  })

  it('shows one empty question row when none are saved', () => {
    mount({ ...base, example_questions: [] } as CourseMetadata)
    expect(screen.getByLabelText('Example question 1')).toHaveValue('')
    expect(updateBtn('Example Questions')).toBeDisabled()
  })

  it('locked chips: no remove button; row hidden when none exist', () => {
    const { unmount } = mount()
    expect(
      screen.getByText('Set when the chatbot was created'),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Remove tag Course')).not.toBeInTheDocument()
    unmount()
    mount({ ...base, tags: [] } as CourseMetadata)
    expect(
      screen.queryByText('Set when the chatbot was created'),
    ).not.toBeInTheDocument()
  })

  it('logo: rejects wrong type and >2MB without uploading', async () => {
    mount()
    const input = screen.getByTestId('logo-input')
    const gif = new File(['x'], 'a.gif', { type: 'image/gif' })
    await userEvent.upload(input, gif, { applyAccept: false })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Use a PNG or JPG file.',
    )
    const big = new File([new Uint8Array(3 * 1024 * 1024)], 'b.png', {
      type: 'image/png',
    })
    await userEvent.upload(input, big)
    expect(screen.getByRole('alert')).toHaveTextContent(/limit is 2MB/)
    expect(api.uploadToS3).not.toHaveBeenCalled()
  })

  it('logo: uploads a PNG, shows it, and Remove clears it', async () => {
    mount()
    expect(
      screen.queryByRole('button', { name: 'Remove' }),
    ).not.toBeInTheDocument()
    await userEvent.upload(
      screen.getByTestId('logo-input'),
      new File(['x'], 'a.png', { type: 'image/png' }),
    )
    expect(api.callSetCourseMetadata).toHaveBeenCalledWith('CS101', {
      banner_image_s3: 'logos/new.png',
    })
    const img = await screen.findByAltText('Current logo')
    expect(img).toHaveAttribute('src', 'https://s3/logos/new.png')
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(api.callSetCourseMetadata).toHaveBeenLastCalledWith('CS101', {
      banner_image_s3: '',
    })
    await waitFor(() =>
      expect(screen.queryByAltText('Current logo')).not.toBeInTheDocument(),
    )
  })

  it('logo: upload failure and save failure show distinct errors and allow retry', async () => {
    mount()
    const input = screen.getByTestId('logo-input')
    const png = () => new File(['x'], 'a.png', { type: 'image/png' })
    api.uploadToS3.mockResolvedValueOnce(undefined as any)
    await userEvent.upload(input, png())
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not upload the file',
    )
    expect(api.callSetCourseMetadata).not.toHaveBeenCalled()
    api.callSetCourseMetadata.mockResolvedValueOnce(false as any)
    await userEvent.upload(input, png())
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'uploaded, but saving the logo failed',
      ),
    )
    // The input can be used again.
    await userEvent.upload(input, png())
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
    )
    expect(await screen.findByAltText('Current logo')).toBeInTheDocument()
  })

  it('shows the design copy for titles, descriptions and placeholders', () => {
    mount()
    expect(screen.getByText('Upload your logo')).toBeInTheDocument()
    expect(screen.getByText('Set a greeting')).toBeInTheDocument()
    expect(screen.getByText('Set example questions')).toBeInTheDocument()
    expect(
      screen.getByText('Shown before users send their first chat.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Add a tag')).toHaveAttribute(
      'placeholder',
      'Add a tag and press Enter',
    )
  })

  it('does not carry drafts over to another chatbot (keyed by course)', async () => {
    const qc = createTestQueryClient()
    for (const [n, d] of [
      ['A', 'desc A'],
      ['B', 'desc B'],
    ] as const) {
      qc.setQueryData(['courseMetadataWithAccess', n], {
        courseMetadata: { ...base, project_description: d },
        lastAccessedAt: null,
      })
    }
    function Page({ name }: { name: string }) {
      const { data } = useFetchCourseMetadata({ courseName: name })
      return (
        <ProjectIdentityContent
          key={name}
          projectName={name}
          courseMetadata={data}
        />
      )
    }
    const ui = (n: string) => (
      <QueryClientProvider client={qc}>
        <Page name={n} />
      </QueryClientProvider>
    )
    const { rerender } = render(ui('A'))
    await userEvent.type(
      screen.getByLabelText('Project Description'),
      ' edited',
    )
    rerender(ui('B'))
    expect(screen.getByLabelText('Project Description')).toHaveValue('desc B')
    expect(updateBtn('Project Description')).toBeDisabled()
  })

  it('leave guard: dialog lists dirty cards; Keep editing keeps drafts; Discard navigates', async () => {
    const handlers = new Set<(u: string) => void>()
    const push = vi.fn(() => Promise.resolve(true))
    ;(globalThis as any).__TEST_ROUTER__ = {
      push,
      events: {
        on: (_: string, h: (u: string) => void) => handlers.add(h),
        off: (_: string, h: (u: string) => void) => handlers.delete(h),
        emit: vi.fn(),
      },
      beforePopState: vi.fn(),
    }
    mount()
    expect(handlers.size).toBe(0)
    await userEvent.type(screen.getByLabelText('Set a greeting'), '!')
    await userEvent.type(screen.getByLabelText('Add a tag'), 'zz{Enter}')
    await waitFor(() => expect(handlers.size).toBe(1))
    act(() => {
      try {
        ;[...handlers][0]!('/other')
      } catch {
        /* navigation aborted */
      }
    })
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(
      'You have 2 unsaved changes to Tags and Greeting.',
    )
    await userEvent.click(within(dialog).getByText('Keep editing'))
    expect(screen.getByLabelText('Set a greeting')).toHaveValue('hello!')
    act(() => {
      try {
        ;[...handlers][0]!('/other')
      } catch {
        /* aborted */
      }
    })
    await userEvent.click(await screen.findByText('Discard and leave'))
    expect(push).toHaveBeenCalledWith('/other')
  })

  it('releases the guard after Update', async () => {
    const handlers = new Set<(u: string) => void>()
    ;(globalThis as any).__TEST_ROUTER__ = {
      events: {
        on: (_: string, h: (u: string) => void) => handlers.add(h),
        off: (_: string, h: (u: string) => void) => handlers.delete(h),
        emit: vi.fn(),
      },
      beforePopState: vi.fn(),
    }
    mount()
    await userEvent.type(screen.getByLabelText('Set a greeting'), '!')
    await waitFor(() => expect(handlers.size).toBe(1))
    await userEvent.click(updateBtn('Greeting'))
    await waitFor(() => expect(handlers.size).toBe(0))
  })
})

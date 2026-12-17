import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'

import { server } from '~/test-utils/server'
import { renderWithProviders } from '~/test-utils/renderWithProviders'

vi.mock('~/utils/toastUtils', () => ({
  showToast: vi.fn(),
  showSuccessToast: vi.fn(),
  showErrorToast: vi.fn(),
  showWarningToast: vi.fn(),
  showInfoToast: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    delete: vi.fn(async () => ({})),
    post: vi.fn(async () => ({ data: {} })),
    get: vi.fn(async () => ({ data: {} })),
  },
}))

vi.mock('@/hooks/queries/useFetchDocumentGroups', () => ({
  useFetchDocumentGroups: () => ({
    data: [
      { id: 1, name: 'Group A', doc_count: 1, enabled: true },
      { id: 2, name: 'Group B', doc_count: 0, enabled: true },
    ],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

const appendToDocGroupMutate = vi.fn(async () => undefined)
vi.mock('@/hooks/queries/useAppendToDocGroup', () => ({
  useAppendToDocGroup: () => ({
    mutate: appendToDocGroupMutate,
    isPending: false,
  }),
}))

const removeFromDocGroupMutate = vi.fn(async () => undefined)
vi.mock('@/hooks/queries/useDeleteFromDocGroup', () => ({
  useDeleteFromDocGroup: () => ({
    mutate: removeFromDocGroupMutate,
    isPending: false,
  }),
}))

vi.mock('~/utils/apiUtils', async (importOriginal) => {
  const actual: any = await importOriginal()
  return {
    ...actual,
    fetchPresignedUrl: vi.fn(async () => 'http://localhost/presigned'),
  }
})

describe('ProjectFilesTable', () => {
  it('renders success tab, filters/sorts, assigns groups, views and deletes documents, and keeps Export hidden', async () => {
    const user = userEvent.setup()
    vi.spyOn(console, 'debug').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})

    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    server.use(
      http.get(
        '*/api/materialsTable/fetchProjectMaterials*',
        async ({ request }) => {
          const url = new URL(request.url)
          const filterKey = Object.keys(
            JSON.parse(url.searchParams.get('filters') ?? '{}'),
          ).join(',')
          const filterValue = ''
          const sortDir = url.searchParams.get('sort_direction') ?? 'desc'

          return HttpResponse.json({
            final_docs: [
              {
                id: 1,
                course_name: 'CS101',
                readable_filename: `file1-${filterKey}-${filterValue}-${sortDir}.txt`,
                url: '',
                s3_path: 'cs101/file1.txt',
                base_url: 'http://base',
                created_at: new Date('2024-01-01T00:00:00.000Z').toISOString(),
                doc_groups: ['Group A'],
              },
            ],
            total_count: 1,
          })
        },
      ),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () => {
        return HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        })
      }),
    )

    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/dashboard' }

    const { ProjectFilesTable } = await import('../ProjectFilesTable')

    const onTabChange = vi.fn()
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={onTabChange}
        setFailedCount={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    expect(await screen.findByText(/Success/i)).toBeInTheDocument()
    expect(await screen.findByText(/file1-/i)).toBeInTheDocument()

    // Row-level document group change path: open the in-cell combobox and
    // pick the other group.
    const rowGroupCombobox = screen.getByRole('combobox', {
      name: 'Assign document groups',
    })
    await user.click(rowGroupCombobox)
    await user.click(await screen.findByRole('option', { name: 'Group B' }))

    await waitFor(() => expect(appendToDocGroupMutate).toHaveBeenCalled())

    // Close the combobox popup: Base UI marks the rest of the page
    // `aria-hidden` while it is open, which hides the header from `getByRole`.
    await user.keyboard('{Escape}')

    // Filter (updates queryKey and triggers refetch). The input lives behind
    // the column's funnel-icon popover.
    await user.click(
      screen.getByRole('button', { name: 'Filter by File Name' }),
    )
    await user.type(await screen.findByLabelText('File Name'), 'hello')
    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([url]) =>
          /filters=%7B%22readable_filename%22%3A%22hello%22%7D/.test(
            String(url),
          ),
        ),
      ).toBe(true),
    )

    // Close the filter popover before going after the sort control, so its
    // overlay is not sitting on top of the header row.
    await user.keyboard('{Escape}')

    // Sort (updates queryKey and triggers refetch) — the sort button, not
    // the filter popover's trigger, which is named "Filter by File Name".
    await user.click(screen.getByRole('button', { name: /^File Name/ }))
    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([url]) =>
          /sort_direction=asc|sort_direction=desc/.test(String(url)),
        ),
      ).toBe(true),
    )

    // View action uses presigned URL and window.open.
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    await user.click(screen.getByRole('button', { name: /view document/i }))
    await waitFor(() => expect(openSpy).toHaveBeenCalled())

    // Select the row: the selection bar appears, and its picker opens in a
    // popover anchored to "Add to groups".
    expect(
      screen.queryByRole('toolbar', { name: 'Selected documents' }),
    ).toBeNull()
    await user.click(screen.getByRole('checkbox', { name: /select document/i }))
    const selectionBar = screen.getByRole('toolbar', {
      name: 'Selected documents',
    })
    expect(selectionBar).toHaveTextContent('1 selected')
    await user.click(screen.getByRole('button', { name: 'Add to groups' }))
    const bulkGroupCombobox = await screen.findByRole('combobox', {
      name: 'Add selected documents to groups',
    })
    await user.click(bulkGroupCombobox)
    await user.click(await screen.findByRole('option', { name: 'Group B' }))

    // Delete action opens modal.
    await user.click(screen.getByRole('button', { name: /Delete document/i }))
    expect(
      await screen.findByText(/Please confirm your action/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Delete$/ }))

    const axiosMod = await import('axios')
    await waitFor(() =>
      expect((axiosMod as any).default.delete).toHaveBeenCalled(),
    )

    // Export is hidden on purpose (needs a follow-up issue).
    expect(screen.queryByRole('button', { name: /export/i })).toBeNull()
  }, 20_000)

  it('shows a toast when attempting to delete more than 100 selected records', async () => {
    const user = userEvent.setup()
    const { showToast } = await import('~/utils/toastUtils')
    ;(showToast as any).mockClear()

    const manyDocs = Array.from({ length: 101 }).map((_, i) => ({
      id: i + 1,
      readable_filename: `f${i + 1}.txt`,
      s3_path: `cs101/f${i + 1}.txt`,
      url: '',
      base_url: '',
      created_at: new Date().toISOString(),
      doc_groups: [],
    }))

    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () => {
        return HttpResponse.json({ final_docs: manyDocs, total_count: 101 })
      }),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () => {
        return HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        })
      }),
    )

    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/dashboard' }

    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        setFailedCount={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    await screen.findByText('f1.txt')

    await user.click(
      screen.getByRole('checkbox', {
        name: /select all documents on this page/i,
      }),
    )

    const deleteButton = await screen.findByRole('button', {
      name: /Delete 101 selected records/i,
    })
    await user.click(deleteButton)

    expect(showToast as any).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Selection Limit Exceeded' }),
    )
  }, 20_000)

  it('keeps the selection after a refetch hands back freshly built records', async () => {
    // react-query returns new objects on every refetch, so selection tracked by
    // object identity silently desyncs from the checkboxes the first time the
    // table refreshes.
    const user = userEvent.setup()

    const docs = [
      {
        id: 1,
        readable_filename: 'alpha.txt',
        s3_path: 'cs101/alpha.txt',
        url: '',
        base_url: '',
        created_at: new Date().toISOString(),
        doc_groups: [],
      },
      {
        id: 2,
        readable_filename: 'beta.txt',
        s3_path: 'cs101/beta.txt',
        url: '',
        base_url: '',
        created_at: new Date().toISOString(),
        doc_groups: [],
      },
    ]

    server.use(
      // Each response is re-serialised, so the rows arrive as new objects.
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () =>
        HttpResponse.json({ final_docs: docs, total_count: 2 }),
      ),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () =>
        HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        }),
      ),
    )

    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/dashboard' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        setFailedCount={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    await screen.findByText('alpha.txt')

    const rowCheckbox = screen.getByRole('checkbox', {
      name: /select document 1/i,
    })
    await user.click(rowCheckbox)
    await screen.findByRole('button', { name: /Delete 1 selected record/i })

    await user.click(
      screen.getByRole('button', { name: /refresh documents table/i }),
    )

    // The row is still checked and the count has not drifted.
    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', { name: /select document 1/i }),
      ).toBeChecked()
    })
    expect(
      screen.getByRole('button', { name: /Delete 1 selected record/i }),
    ).toBeInTheDocument()

    // Unchecking must still clear it rather than append a duplicate.
    await user.click(
      screen.getByRole('checkbox', { name: /select document 1/i }),
    )
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /Delete \d+ selected record/i }),
      ).not.toBeInTheDocument()
    })
  }, 20_000)

  it('marks the header checkbox indeterminate when only some rows are selected', async () => {
    const user = userEvent.setup()

    const docs = [1, 2].map((id) => ({
      id,
      readable_filename: `doc${id}.txt`,
      s3_path: `cs101/doc${id}.txt`,
      url: '',
      base_url: '',
      created_at: new Date().toISOString(),
      doc_groups: [],
    }))

    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () =>
        HttpResponse.json({ final_docs: docs, total_count: 2 }),
      ),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () =>
        HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        }),
      ),
    )

    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/dashboard' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        setFailedCount={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    await screen.findByText('doc1.txt')

    const selectAll = screen.getByRole('checkbox', {
      name: /select all documents on this page/i,
    })
    expect(selectAll).toHaveAttribute('aria-checked', 'false')

    await user.click(
      screen.getByRole('checkbox', { name: /select document 1/i }),
    )

    // Partial selection must not read as "all selected" — to a screen reader or
    // visually, where a lone check mark is indistinguishable from fully checked.
    await waitFor(() => {
      expect(selectAll).toHaveAttribute('aria-checked', 'mixed')
    })
    expect(selectAll).toHaveAttribute('data-indeterminate')
    // jsdom does not evaluate Tailwind, so assert the swap is wired rather than
    // which glyph paints: a distinct minus exists and the check is class-hidden
    // whenever the root is indeterminate.
    expect(selectAll.querySelector('.lucide-minus')).toBeInTheDocument()
    expect(selectAll.querySelector('.lucide-check')).toHaveClass(
      'group-data-indeterminate:hidden',
    )

    await user.click(
      screen.getByRole('checkbox', { name: /select document 2/i }),
    )
    await waitFor(() => {
      expect(selectAll).toHaveAttribute('aria-checked', 'true')
    })
  }, 20_000)

  it('renders failed tab and shows error details modal via "Read more"', async () => {
    const user = userEvent.setup()

    const scrollHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'scrollHeight',
    )
    const clientHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientHeight',
    )
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 100,
    })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 1,
    })

    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () => {
        return HttpResponse.json({
          final_docs: [],
          total_count: 0,
        })
      }),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () => {
        return HttpResponse.json({
          final_docs: [
            {
              id: 10,
              course_name: 'CS101',
              readable_filename: 'bad.pdf',
              url: '',
              s3_path: 'cs101/bad.pdf',
              base_url: '',
              created_at: new Date('2024-01-01T00:00:00.000Z').toISOString(),
              error: 'This is a long error that should overflow in the UI.',
              doc_groups: [],
            },
          ],
          total_count: 1,
          recent_fail_count: 1,
        })
      }),
    )

    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/dashboard' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="failed"
        onTabChange={vi.fn()}
        setFailedCount={vi.fn()}
        failedCount={1}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    await user.click(await screen.findByText(/Read more/i))
    expect(await screen.findByText(/Error Details/i)).toBeInTheDocument()

    if (scrollHeight)
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', scrollHeight)
    else delete (HTMLElement.prototype as any).scrollHeight
    if (clientHeight)
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', clientHeight)
    else delete (HTMLElement.prototype as any).clientHeight
  }, 20_000)

  it('refreshes both queries when the refresh button is clicked', async () => {
    const user = userEvent.setup()

    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const countCalls = (pattern: RegExp) =>
      fetchSpy.mock.calls.filter(([url]) => pattern.test(String(url))).length

    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () => {
        return HttpResponse.json({ final_docs: [], total_count: 0 })
      }),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () => {
        return HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        })
      }),
    )

    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/dashboard' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        setFailedCount={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    await screen.findByText(/Success/i)

    const materialsBefore = countCalls(/fetchProjectMaterials/)
    const failedBefore = countCalls(/fetchFailedDocuments/)
    await user.click(
      screen.getByRole('button', { name: /refresh documents table/i }),
    )
    await waitFor(() => {
      expect(countCalls(/fetchProjectMaterials/)).toBeGreaterThan(
        materialsBefore,
      )
      expect(countCalls(/fetchFailedDocuments/)).toBeGreaterThan(failedBefore)
    })
  }, 20_000)

  it('renders an error-state table when document fetch fails', async () => {
    const { showErrorToast } = await import('~/utils/toastUtils')

    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () => {
        return new HttpResponse(null, { status: 500 })
      }),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () => {
        return HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        })
      }),
    )

    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/dashboard' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')

    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        setFailedCount={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )

    await waitFor(() =>
      expect(showErrorToast as any).toHaveBeenCalledWith(
        'Failed to fetch documents',
        'Error',
      ),
    )
    expect(
      await screen.findByText(
        /Ah! We hit a wall when fetching your documents/i,
      ),
    ).toBeInTheDocument()
  })
})

describe('ProjectFilesTable filters, tabs and paging', () => {
  async function setup(opts: { tabValue?: string; total?: number } = {}) {
    const user = userEvent.setup()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const docs = [1, 2].map((id) => ({
      id,
      readable_filename: `doc${id}.txt`,
      s3_path: `cs101/doc${id}.txt`,
      url: '',
      base_url: '',
      created_at: new Date().toISOString(),
      doc_groups: [],
    }))
    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () =>
        HttpResponse.json({ final_docs: docs, total_count: opts.total ?? 2 }),
      ),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () =>
        HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 3,
        }),
      ),
    )
    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/project-data' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    const Harness = () => {
      const [tab, setTab] = React.useState(opts.tabValue ?? 'success')
      return (
        <ProjectFilesTable
          course_name="CS101"
          tabValue={tab}
          onTabChange={setTab}
          failedCount={3}
        />
      )
    }
    renderWithProviders(<Harness />, { homeContext: { dispatch: vi.fn() } })
    await screen.findByText('doc1.txt')
    return { user, fetchSpy }
  }

  async function filterBy(user: any, label: string, text: string) {
    await user.click(screen.getByRole('button', { name: `Filter by ${label}` }))
    await user.type(await screen.findByLabelText(label), text)
    await user.keyboard('{Escape}')
  }

  it('sends name AND URL filters together and shows chips joined by AND', async () => {
    const { user, fetchSpy } = await setup()
    await filterBy(user, 'File Name', 'notes')
    await filterBy(user, 'URL', 'edu')

    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([u]) => {
          const raw = new URL(String(u), 'http://x').searchParams.get('filters')
          return (
            raw !== null &&
            JSON.stringify(JSON.parse(raw)) ===
              JSON.stringify({ readable_filename: 'notes', url: 'edu' })
          )
        }),
      ).toBe(true),
    )
    const row = screen.getByTestId('filtering-by')
    expect(row).toHaveTextContent('File Name contains “notes”')
    expect(row).toHaveTextContent('URL contains “edu”')
    expect(row).toHaveTextContent('AND')

    await user.click(screen.getByRole('button', { name: 'Remove URL filter' }))
    expect(screen.getByTestId('filtering-by')).not.toHaveTextContent('AND')
    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(screen.queryByTestId('filtering-by')).toBeNull()
  }, 20_000)

  it('sends one request after typing stops, not one per keystroke', async () => {
    const { user, fetchSpy } = await setup()
    const nameFilters = () =>
      fetchSpy.mock.calls
        .map(([u]) =>
          new URL(String(u), 'http://x').searchParams.get('filters'),
        )
        .filter((raw) => raw?.includes('readable_filename'))
    await filterBy(user, 'File Name', 'syllabus')

    await waitFor(() => expect(nameFilters()).toHaveLength(1))
    expect(nameFilters()[0]).toBe(
      JSON.stringify({ readable_filename: 'syllabus' }),
    )
  }, 20_000)

  it('keeps a deleted row hidden while the backend is still deleting it', async () => {
    // setup's server keeps returning doc1, like a delete still running in the background.
    const { user, fetchSpy } = await setup()
    const materialsCalls = () =>
      fetchSpy.mock.calls.filter(([u]) =>
        String(u).includes('fetchProjectMaterials'),
      ).length
    const callsBefore = materialsCalls()

    await user.click(
      screen.getAllByRole('button', { name: 'Delete document' })[0]!,
    )
    await user.click(await screen.findByRole('button', { name: /^Delete$/ }))
    await waitFor(() => expect(screen.queryByText('doc1.txt')).toBeNull())

    // Longer than the 500 ms delayed refetch that used to bring the row back.
    await new Promise((resolve) => setTimeout(resolve, 800))
    expect(screen.queryByText('doc1.txt')).toBeNull()
    expect(materialsCalls()).toBe(callsBefore)
  }, 20_000)

  it('renders the selection actions into the container the page provides', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () =>
        HttpResponse.json({
          final_docs: [
            {
              id: 1,
              readable_filename: 'doc1.txt',
              s3_path: 'cs101/doc1.txt',
              url: '',
              base_url: '',
              created_at: new Date().toISOString(),
              doc_groups: [],
            },
          ],
          total_count: 1,
        }),
      ),
    )
    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/project-data' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    const slot = document.createElement('div')
    document.body.appendChild(slot)
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        selectionActionsContainer={slot}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )
    await screen.findByText('doc1.txt')

    await user.click(screen.getByRole('checkbox', { name: /select document/i }))
    expect(slot).toContainElement(
      screen.getByRole('toolbar', { name: 'Selected documents' }),
    )
    slot.remove()
  }, 20_000)

  it("keeps each tab's filters separate and badges only Failed", async () => {
    const { user } = await setup()
    await filterBy(user, 'File Name', 'notes')
    expect(await screen.findByTestId('filtering-by')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Failed/ }))
    await waitFor(() => expect(screen.queryByTestId('filtering-by')).toBeNull())
    await user.click(screen.getByRole('button', { name: /^Success/ }))
    expect(await screen.findByTestId('filtering-by')).toHaveTextContent(
      'File Name contains “notes”',
    )
    // Only the Failed toggle carries the count badge.
    const badge = screen.getByText('3')
    expect(badge.parentElement).toContainElement(
      screen.getByRole('button', { name: /^Failed/ }),
    )
    expect(screen.getAllByText('3')).toHaveLength(1)
  }, 20_000)

  it('returns to page 1 on tab switch so Failed never shows a stale page', async () => {
    const user = userEvent.setup()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const failedFromValues: string[] = []
    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', async () =>
        HttpResponse.json({
          final_docs: [
            {
              id: 1,
              readable_filename: 'ok.txt',
              s3_path: 'a',
              url: '',
              base_url: '',
              created_at: new Date().toISOString(),
              doc_groups: [],
            },
          ],
          total_count: 250,
        }),
      ),
      http.get(
        '*/api/materialsTable/fetchFailedDocuments*',
        async ({ request }) => {
          const from = new URL(request.url).searchParams.get('from') ?? ''
          failedFromValues.push(from)
          return HttpResponse.json({
            final_docs:
              from === '0'
                ? [
                    {
                      id: 9,
                      readable_filename: 'bad.pdf',
                      s3_path: 'b',
                      url: '',
                      base_url: '',
                      created_at: new Date().toISOString(),
                      error: 'boom',
                      doc_groups: [],
                    },
                  ]
                : [],
            total_count: 1,
            recent_fail_count: 1,
          })
        },
      ),
    )
    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/project-data' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    const Harness = () => {
      const [tab, setTab] = React.useState('success')
      return (
        <ProjectFilesTable
          course_name="CS101"
          tabValue={tab}
          onTabChange={setTab}
          failedCount={1}
        />
      )
    }
    renderWithProviders(<Harness />, { homeContext: { dispatch: vi.fn() } })
    await screen.findByText('ok.txt')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText(/101 - 200 of 250/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Failed/ }))
    expect(await screen.findByText('bad.pdf')).toBeInTheDocument()
    expect(screen.getByText('1 - 1 of 1')).toBeInTheDocument()
    expect(failedFromValues.every((from) => from === '0')).toBe(true)
    expect(fetchSpy).toHaveBeenCalled()
  }, 20_000)

  it('pulls the real page back when the total shrinks below it', async () => {
    const user = userEvent.setup()
    let total = 250
    server.use(
      http.get(
        '*/api/materialsTable/fetchProjectMaterials*',
        async ({ request }) => {
          const from = Number(new URL(request.url).searchParams.get('from'))
          return HttpResponse.json({
            final_docs:
              from < total
                ? [
                    {
                      id: from + 1,
                      readable_filename: `row-${from}.txt`,
                      s3_path: `p${from}`,
                      url: '',
                      base_url: '',
                      created_at: new Date().toISOString(),
                      doc_groups: [],
                    },
                  ]
                : [],
            total_count: total,
          })
        },
      ),
      http.get('*/api/materialsTable/fetchFailedDocuments*', async () =>
        HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        }),
      ),
    )
    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/project-data' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )
    await screen.findByText('row-0.txt')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('row-200.txt')).toBeInTheDocument()

    // Rows vanish (e.g. deleted elsewhere); the refresh button refetches.
    total = 50
    await user.click(
      screen.getByRole('button', { name: /refresh documents table/i }),
    )
    expect(await screen.findByText('row-0.txt')).toBeInTheDocument()
    expect(screen.getByText('1 - 50 of 50')).toBeInTheDocument()
  }, 20_000)

  it('creates and assigns a new group when a new name is typed in the row', async () => {
    const { user } = await setup()
    appendToDocGroupMutate.mockClear()
    const [rowCombobox] = screen.getAllByRole('combobox', {
      name: 'Assign document groups',
    })
    await user.click(rowCombobox!)
    await user.type(rowCombobox!, 'Brand New Group')
    await user.click(
      await screen.findByRole('option', {
        name: '+ Create "Brand New Group"',
      }),
    )
    await waitFor(() =>
      expect(appendToDocGroupMutate).toHaveBeenCalledWith(
        expect.objectContaining({ appendedGroup: 'Brand New Group' }),
      ),
    )
  }, 20_000)

  it('shows the x - y of n caption with Previous/Next', async () => {
    const { user, fetchSpy } = await setup({ total: 250 })
    expect(screen.getByText('1 - 100 of 250')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('101 - 200 of 250')).toBeInTheDocument()
    expect(
      fetchSpy.mock.calls.some(([u]) => /from=100&to=199/.test(String(u))),
    ).toBe(true)
  }, 20_000)
})

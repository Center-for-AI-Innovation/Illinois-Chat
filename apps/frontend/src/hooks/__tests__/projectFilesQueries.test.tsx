import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { useFetchProjectMaterials } from '../queries/useFetchProjectMaterials'
import { useFetchFailedDocuments } from '../queries/useFetchFailedDocuments'
import { useAppendToDocGroup } from '../queries/useAppendToDocGroup'
import { useDeleteFromDocGroup } from '../queries/useDeleteFromDocGroup'
import type { CourseDocument } from '~/types/courseMaterials'

vi.mock('react-oidc-context', () => ({
  useAuth: () => ({ user: { profile: { sub: 'user-123' } } }),
}))

const course = 'CS101'

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}
function wrapper(client: QueryClient) {
  return function W({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}
function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
const baseParams = {
  course_name: course,
  page: 2,
  filters: {},
  sortColumn: 'created_at',
  sortDirection: 'desc' as const,
}

afterEach(() => vi.restoreAllMocks())

describe.each([
  [
    'useFetchProjectMaterials',
    useFetchProjectMaterials,
    'documents',
    'fetchProjectMaterials',
  ],
  [
    'useFetchFailedDocuments',
    useFetchFailedDocuments,
    'failedDocuments',
    'fetchFailedDocuments',
  ],
] as const)('%s', (_name, useHook, keyPrefix, endpoint) => {
  async function run(params: typeof baseParams & { filters: object }) {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ final_docs: [], total_count: 0, recent_fail_count: 4 }),
      )
    const client = makeClient()
    const { result } = renderHook(() => useHook(params as any), {
      wrapper: wrapper(client),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const url = new URL(String(spy.mock.calls[0]![0]), 'http://localhost')
    return { client, url, data: result.current.data }
  }

  it('keeps the documented query key shape', async () => {
    const { client } = await run({
      ...baseParams,
      filters: { url: 'a', base_url: '' },
    })
    const keys = client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey)
    expect(keys).toEqual([
      [keyPrefix, course, 2, { url: 'a' }, 'created_at', 'desc'],
    ])
  })

  it('sends several filters as one JSON param and drops empty values', async () => {
    const { url } = await run({
      ...baseParams,
      filters: { readable_filename: 'notes', url: 'edu', base_url: '' },
    })
    expect(url.pathname).toBe(`/api/materialsTable/${endpoint}`)
    expect(JSON.parse(url.searchParams.get('filters')!)).toEqual({
      readable_filename: 'notes',
      url: 'edu',
    })
    expect(url.searchParams.get('from')).toBe('100')
    expect(url.searchParams.get('to')).toBe('199')
    expect(url.searchParams.get('sort_column')).toBe('created_at')
    expect(url.searchParams.get('filter_key')).toBeNull()
    expect(url.searchParams.get('filter_value')).toBeNull()
  })

  it('omits the filters param when nothing is set', async () => {
    const { url } = await run({ ...baseParams, filters: {} })
    expect(url.searchParams.has('filters')).toBe(false)
  })

  it('sends wildcard characters as typed', async () => {
    const { url } = await run({ ...baseParams, filters: { url: '100%_draft' } })
    expect(JSON.parse(url.searchParams.get('filters')!)).toEqual({
      url: '100%_draft',
    })
  })

  it('returns the response, including recent_fail_count', async () => {
    const { data } = await run({ ...baseParams, filters: {} })
    expect(data?.recent_fail_count).toBe(4)
  })
})

describe('doc group mutations update the real documents query', () => {
  const record = {
    id: 'd1',
    course_name: course,
    readable_filename: 'a',
    url: 'https://x/a',
    s3_path: '',
    doc_groups: ['old'],
  } as unknown as CourseDocument
  const key = ['documents', course, 1, { url: 'x' }, 'created_at', 'desc']

  it('append: chips change on the filtered/sorted page and roll back on error', async () => {
    let rejectFetch!: (r: Response) => void
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise<Response>((res) => (rejectFetch = res)),
    )
    const client = makeClient()
    client.setQueryData(key, { final_docs: [record], total_count: 1 })
    const { result } = renderHook(() => useAppendToDocGroup(course, client), {
      wrapper: wrapper(client),
    })
    const p = result.current.mutateAsync({ record, appendedGroup: 'new' })
    await waitFor(() =>
      expect(
        (client.getQueryData(key) as any).final_docs[0].doc_groups,
      ).toEqual(['old', 'new']),
    )
    rejectFetch(new Response('no', { status: 403 }))
    await expect(p).rejects.toThrow()
    await waitFor(() =>
      expect(
        (client.getQueryData(key) as any).final_docs[0].doc_groups,
      ).toEqual(['old']),
    )
  })

  it('remove: chip disappears optimistically', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ ok: true }))
    const client = makeClient()
    client.setQueryData(key, { final_docs: [record], total_count: 1 })
    const { result } = renderHook(() => useDeleteFromDocGroup(course, client), {
      wrapper: wrapper(client),
    })
    const p = result.current.mutateAsync({ record, removedGroup: 'old' })
    await waitFor(() =>
      expect(
        (client.getQueryData(key) as any).final_docs[0].doc_groups,
      ).toEqual([]),
    )
    await p
  })
})

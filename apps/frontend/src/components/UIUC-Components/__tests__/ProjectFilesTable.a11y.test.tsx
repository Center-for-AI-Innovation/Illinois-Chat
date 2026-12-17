import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { axe, toHaveNoViolations } from 'jest-axe'

import { server } from '~/test-utils/server'
import { renderWithProviders } from '~/test-utils/renderWithProviders'

expect.extend(toHaveNoViolations)

vi.mock('~/utils/toastUtils', () => ({
  showToast: vi.fn(),
  showSuccessToast: vi.fn(),
  showErrorToast: vi.fn(),
  showWarningToast: vi.fn(),
  showInfoToast: vi.fn(),
}))

describe('ProjectFilesTable - accessibility', () => {
  it('has no axe violations with rows rendered', async () => {
    server.use(
      http.get('*/api/materialsTable/fetchProjectMaterials*', () =>
        HttpResponse.json({
          final_docs: [
            {
              id: 1,
              course_name: 'CS101',
              readable_filename: 'a.txt',
              url: '',
              s3_path: 'cs101/a.txt',
              base_url: '',
              created_at: new Date().toISOString(),
              doc_groups: [],
            },
          ],
          total_count: 1,
        }),
      ),
      http.get('*/api/materialsTable/fetchFailedDocuments*', () =>
        HttpResponse.json({
          final_docs: [],
          total_count: 0,
          recent_fail_count: 0,
        }),
      ),
      http.post('*/api/documentGroups', () =>
        HttpResponse.json({ success: true, documents: [] }),
      ),
    )
    globalThis.__TEST_ROUTER__ = { asPath: '/CS101/project-data' }
    const { ProjectFilesTable } = await import('../ProjectFilesTable')
    const { container } = renderWithProviders(
      <ProjectFilesTable
        course_name="CS101"
        tabValue="success"
        onTabChange={vi.fn()}
        failedCount={0}
      />,
      { homeContext: { dispatch: vi.fn() } },
    )
    await screen.findByText('a.txt')
    expect(await axe(container)).toHaveNoViolations()
  }, 20_000)
})

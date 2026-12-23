import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

vi.mock('../DocumentUploadSection', () => ({
  DocumentUploadSection: ({ courseMetadata }: { courseMetadata?: unknown }) => (
    <div data-testid="upload-section">
      {courseMetadata ? 'dropzone' : 'skeleton'}
    </div>
  ),
}))

vi.mock('../IntegrationsSection', () => ({
  IntegrationsSection: () => <div data-testid="integrations-section" />,
  IntegrationsLayoutToggle: () => <div data-testid="integrations-toggle" />,
}))

vi.mock('../../DocGroupsTable', () => ({
  DocGroupsTable: ({ course_name }: { course_name: string }) => (
    <div data-testid="doc-groups-table">{course_name}</div>
  ),
}))

vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))

vi.mock('../../UploadNotification', () => ({ default: () => null }))

import { ProjectDataContent } from '../ProjectDataContent'
import { PROJECT_DATA_SECTIONS } from '../project-data.sections'
import { type CourseMetadata } from '~/types/courseMetadata'

describe('ProjectDataContent', () => {
  it('renders the header and one heading per section', () => {
    render(<ProjectDataContent projectName="CS101" />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Project Data' }),
    ).toBeInTheDocument()
    for (const s of PROJECT_DATA_SECTIONS) {
      const h = screen.getByRole('heading', { level: 2, name: s.title })
      expect(h).toHaveAttribute('id', s.id)
    }
  })

  it('renders the upload section inside the document-upload section', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const section = screen
      .getByRole('heading', { level: 2, name: 'Document Upload' })
      .closest('section')
    expect(section).toContainElement(screen.getByTestId('upload-section'))
  })

  it('renders the integrations section under the integrations heading', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const section = screen
      .getByRole('heading', { level: 2, name: 'Integrations' })
      .closest('section')
    expect(section).toContainElement(screen.getByTestId('integrations-section'))
  })

  it('renders the document groups table under the Document Groups heading', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const section = screen
      .getByRole('heading', { level: 2, name: 'Document Groups' })
      .closest('section')
    expect(section).toContainElement(screen.getByTestId('doc-groups-table'))
    expect(screen.getByTestId('doc-groups-table')).toHaveTextContent('CS101')
  })

  it('opens a section link at its heading once the metadata has loaded', async () => {
    const scrollIntoView = vi
      .spyOn(HTMLElement.prototype, 'scrollIntoView')
      .mockImplementation(() => {})
    window.location.hash = '#document-groups'
    render(
      <ProjectDataContent
        projectName="CS101"
        courseMetadata={{} as CourseMetadata}
      />,
    )
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
    expect(scrollIntoView.mock.contexts[0]).toBe(
      screen.getByRole('heading', { level: 2, name: 'Document Groups' }),
    )
    scrollIntoView.mockRestore()
    window.location.hash = ''
  })

  it('puts the layout toggle in the Integrations heading row', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const row = screen.getByRole('heading', {
      level: 2,
      name: 'Integrations',
    }).parentElement
    expect(row).toContainElement(screen.getByTestId('integrations-toggle'))
  })
})

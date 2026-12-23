import { createPortal } from 'react-dom'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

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

vi.mock('../../ProjectFilesTable', () => ({
  ProjectFilesTable: (props: {
    course_name: string
    tabValue: string
    showToolbarControls?: boolean
    selectionActionsContainer?: HTMLElement | null
  }) => (
    <div
      data-testid="project-files-table"
      data-tab={props.tabValue}
      data-own-controls={String(props.showToolbarControls ?? true)}
    >
      {props.course_name}
      {props.selectionActionsContainer &&
        createPortal(
          <span data-testid="selection-actions" />,
          props.selectionActionsContainer,
        )}
    </div>
  ),
}))

vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))

vi.mock('../../UploadNotification', () => ({ default: () => null }))

import { ProjectDataContent } from '../ProjectDataContent'
import { PROJECT_DATA_SECTIONS } from '../project-data.sections'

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

  it('renders the project files table under the Project Files heading', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const section = screen
      .getByRole('heading', { level: 2, name: 'Project Files' })
      .closest('section')
    expect(section).toContainElement(screen.getByTestId('project-files-table'))
  })

  it('puts the layout toggle in the Integrations heading row', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const row = screen.getByRole('heading', {
      level: 2,
      name: 'Integrations',
    }).parentElement
    expect(row).toContainElement(screen.getByTestId('integrations-toggle'))
  })

  it('puts refresh, then the Success/Failed toggle, in the Project Files heading row', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const row = screen.getByRole('heading', {
      level: 2,
      name: 'Project Files',
    }).parentElement
    const table = screen.getByTestId('project-files-table')
    const refresh = screen.getByRole('button', {
      name: 'Refresh documents table',
    })
    const toggle = screen.getByRole('group', { name: 'Project files status' })
    expect(row).toContainElement(refresh)
    expect(row).toContainElement(toggle)
    expect(
      refresh.compareDocumentPosition(toggle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(table).toHaveAttribute('data-own-controls', 'false')

    fireEvent.click(screen.getByRole('button', { name: 'Failed' }))
    expect(table).toHaveAttribute('data-tab', 'failed')
  })

  it('gives the table a slot for its selection actions in the Project Files heading row', () => {
    render(<ProjectDataContent projectName="CS101" />)
    const row = screen.getByRole('heading', {
      level: 2,
      name: 'Project Files',
    }).parentElement
    expect(row).toContainElement(screen.getByTestId('selection-actions'))
  })
})

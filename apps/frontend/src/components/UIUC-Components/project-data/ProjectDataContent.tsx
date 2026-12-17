import { useQueryClient } from '@tanstack/react-query'
import { Fragment, useState, type ReactNode } from 'react'
import { FileSpreadsheet } from 'lucide-react'

import { Separator } from '@/components/shadcn/ui/separator'
import { type CourseMetadata } from '~/types/courseMetadata'
import UploadNotification from '../UploadNotification'
import { useUploadNotifications } from '~/hooks/useUploadNotifications'
import { DocGroupsTable } from '../DocGroupsTable'
import { ProjectFilesTable } from '../ProjectFilesTable'
import { DocumentUploadSection } from './DocumentUploadSection'
import { ProjectFilesRefreshButton } from './ProjectFilesRefreshButton'
import { ProjectFilesStatusToggle } from './ProjectFilesStatusToggle'
import {
  IntegrationsLayoutToggle,
  IntegrationsSection,
  type IntegrationsLayout,
} from './IntegrationsSection'
import { PROJECT_DATA_SECTIONS } from './project-data.sections'

// Page shell: header plus the four sections.
export function ProjectDataContent({
  projectName,
  courseMetadata,
}: {
  projectName: string
  courseMetadata?: CourseMetadata
}) {
  // Lives here so later section bodies (integrations) share the same list.
  const { uploadFiles, setUploadFiles, closeNotification } =
    useUploadNotifications()
  const queryClient = useQueryClient()
  // Local only: the choice is not persisted.
  const [integrationsLayout, setIntegrationsLayout] =
    useState<IntegrationsLayout>('gallery')
  const [filesTab, setFilesTab] = useState('success')
  const [failedCount, setFailedCount] = useState(0)
  // The table portals its selection actions here, into the heading row.
  const [selectionSlot, setSelectionSlot] = useState<HTMLElement | null>(null)

  const sectionBodies: Partial<Record<string, ReactNode>> = {
    'document-upload': (
      <DocumentUploadSection
        projectName={projectName}
        courseMetadata={courseMetadata}
        uploadFiles={uploadFiles}
        setUploadFiles={setUploadFiles}
      />
    ),
    integrations: (
      <IntegrationsSection
        layout={integrationsLayout}
        projectName={projectName}
        uploadFiles={uploadFiles}
        setUploadFiles={setUploadFiles}
        queryClient={queryClient}
      />
    ),
    'document-groups': <DocGroupsTable course_name={projectName} />,
    'project-files': (
      <ProjectFilesTable
        course_name={projectName}
        tabValue={filesTab}
        onTabChange={setFilesTab}
        failedCount={failedCount}
        setFailedCount={setFailedCount}
        showToolbarControls={false}
        selectionActionsContainer={selectionSlot}
      />
    ),
  }

  const sectionActions: Partial<Record<string, ReactNode>> = {
    integrations: (
      <IntegrationsLayoutToggle
        layout={integrationsLayout}
        onLayoutChange={setIntegrationsLayout}
      />
    ),
    'project-files': (
      <div className="flex items-center gap-2">
        <ProjectFilesRefreshButton courseName={projectName} />
        <ProjectFilesStatusToggle
          value={filesTab}
          onChange={setFilesTab}
          failedCount={failedCount}
        />
      </div>
    ),
  }

  return (
    <div
      className="flex flex-col"
      data-project={projectName}
      data-metadata-loaded={courseMetadata ? 'true' : 'false'}
    >
      <div className="flex items-center gap-2.5 pt-10 pr-14 pb-5 pl-10">
        <FileSpreadsheet aria-hidden="true" className="size-6" />
        <h1 className="text-foreground text-2xl leading-none font-semibold">
          Project Data
        </h1>
      </div>

      <div className="flex flex-col px-10 pt-6 pb-8">
        {PROJECT_DATA_SECTIONS.map((section, index) => (
          <Fragment key={section.id}>
            {index > 0 && <Separator className="my-10" />}
            <section
              aria-labelledby={section.id}
              className="flex flex-col gap-5"
            >
              {/* Under 768px the selection slot drops to its own row. */}
              <div className="@container grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-3">
                <h2
                  id={section.id}
                  className="text-foreground col-start-1 row-start-1 scroll-mt-6 text-lg leading-7 font-semibold"
                >
                  {section.title}
                </h2>
                {section.id === 'project-files' && (
                  <div
                    ref={setSelectionSlot}
                    className="col-span-3 row-start-2 empty:hidden @3xl:col-span-1 @3xl:col-start-2 @3xl:row-start-1"
                  />
                )}
                <div className="col-start-3 row-start-1">
                  {sectionActions[section.id]}
                </div>
              </div>
              {sectionBodies[section.id]}
            </section>
          </Fragment>
        ))}
      </div>
      <UploadNotification
        files={uploadFiles}
        onClose={closeNotification}
        projectName={projectName}
      />
    </div>
  )
}

import { type CourseMetadata } from '~/types/courseMetadata'
import { type ReportDraft } from './project-identity.types'
import { TextSettingCard } from './TextSettingCard'

export function ProjectDescriptionCard(props: {
  courseName: string
  courseMetadata: CourseMetadata
  onDraftChange: ReportDraft
}) {
  return (
    <TextSettingCard
      {...props}
      field="project_description"
      title="Project Description"
      label="Project Description"
      description="Describe your project, goals, expected impact etc..."
      placeholder="Describe your project, goals, expected impact, etc."
    />
  )
}

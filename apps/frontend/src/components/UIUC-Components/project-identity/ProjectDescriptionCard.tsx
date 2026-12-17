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
      description="Describe what this chatbot is for. It helps people find and understand it."
      placeholder="e.g. Answers questions about the CS 101 syllabus and lectures"
    />
  )
}

import { type CourseMetadata } from '~/types/courseMetadata'
import { type ReportDraft } from './project-identity.types'
import { TextSettingCard } from './TextSettingCard'

export function GreetingCard(props: {
  courseName: string
  courseMetadata: CourseMetadata
  onDraftChange: ReportDraft
}) {
  return (
    <TextSettingCard
      {...props}
      field="course_intro_message"
      title="Set a greeting"
      label="Greeting"
      description="Shown before users send their first chat."
      placeholder="Enter a greeting to help users get started with your bot"
    />
  )
}

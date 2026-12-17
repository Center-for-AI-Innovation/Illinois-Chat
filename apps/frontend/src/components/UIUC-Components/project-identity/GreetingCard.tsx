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
      title="Greeting"
      description="The first message people see when they open the chatbot."
      placeholder="Hi! Ask me anything about this course."
    />
  )
}

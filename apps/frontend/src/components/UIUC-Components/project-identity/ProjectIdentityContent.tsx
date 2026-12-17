import { PaintbrushVertical } from 'lucide-react'
import { Fragment, useCallback, useState, type ReactNode } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/shadcn/ui/alert-dialog'
import { Separator } from '@/components/shadcn/ui/separator'
import { useUnsavedChangesGuard } from '~/hooks/useUnsavedChangesGuard'
import { type CourseMetadata } from '~/types/courseMetadata'
import { ExampleQuestionsCard } from './ExampleQuestionsCard'
import { GreetingCard } from './GreetingCard'
import { LogoUploadCard } from './LogoUploadCard'
import { ProjectDescriptionCard } from './ProjectDescriptionCard'
import { PROJECT_IDENTITY_SECTIONS } from './project-identity.sections'
import { type DraftState } from './project-identity.types'
import { TagsCard } from './TagsCard'

const CARD_ORDER = [
  'Project Description',
  'Tags',
  'Greeting',
  'Example Questions',
]

function joinNames(names: string[]) {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export function ProjectIdentityContent({
  projectName,
  courseMetadata,
}: {
  projectName: string
  courseMetadata?: CourseMetadata
}) {
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({})
  const onDraftChange = useCallback((title: string, state: DraftState) => {
    setDrafts((prev) => {
      const old = prev[title]
      if (
        old?.isDirty === state.isDirty &&
        old?.changeCount === state.changeCount
      ) {
        return prev
      }
      return { ...prev, [title]: state }
    })
  }, [])

  // Cards in the order they appear on the page.
  const dirty = CARD_ORDER.flatMap((title) =>
    drafts[title]?.isDirty ? [[title, drafts[title]] as const] : [],
  )
  const isDirty = dirty.length > 0
  const changeCount = dirty.reduce((n, [, d]) => n + d.changeCount, 0)
  const guard = useUnsavedChangesGuard(isDirty)

  const cardProps = courseMetadata
    ? { courseName: projectName, courseMetadata, onDraftChange }
    : null

  const sectionBodies: Record<string, ReactNode> = cardProps
    ? {
        'branding-and-description': (
          <>
            <ProjectDescriptionCard {...cardProps} />
            <LogoUploadCard
              courseName={cardProps.courseName}
              courseMetadata={cardProps.courseMetadata}
            />
            <TagsCard {...cardProps} />
          </>
        ),
        greetings: <GreetingCard {...cardProps} />,
        'example-questions': <ExampleQuestionsCard {...cardProps} />,
      }
    : {}

  return (
    <div className="flex flex-col" data-project={projectName}>
      <div className="flex items-center gap-2.5 pt-10 pr-14 pb-5 pl-10">
        <PaintbrushVertical aria-hidden="true" className="size-6" />
        <h1 className="text-foreground text-2xl leading-none font-semibold">
          Project Identity
        </h1>
      </div>

      <div className="flex flex-col px-10 pt-6 pb-8">
        {PROJECT_IDENTITY_SECTIONS.map((section, index) => (
          <Fragment key={section.id}>
            {index > 0 && <Separator className="my-10" />}
            <section
              aria-labelledby={section.id}
              className="flex flex-col gap-5"
            >
              <h2
                id={section.id}
                className="text-foreground scroll-mt-6 text-lg leading-7 font-semibold"
              >
                {section.title}
              </h2>
              {sectionBodies[section.id]}
            </section>
          </Fragment>
        ))}
      </div>

      <AlertDialog
        open={guard.pendingUrl !== null}
        onOpenChange={(o) => !o && guard.keepEditing()}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have {changeCount} unsaved{' '}
              {changeCount === 1 ? 'change' : 'changes'} to{' '}
              {joinNames(dirty.map(([title]) => title))}. If you leave this page
              now, they won’t be saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={guard.discardAndLeave}
            >
              Discard and leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

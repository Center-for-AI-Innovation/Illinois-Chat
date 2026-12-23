import { type NextPage } from 'next'
import Head from 'next/head'
import React from 'react'
import { useRouter } from 'next/router'

import { CannotEditGPT4Page } from '~/components/UIUC-Components/CannotEditGPT4'
import { AdminLayout } from '~/components/UIUC-Components/admin-layout/AdminLayout'
import { ProjectIdentityContent } from '~/components/UIUC-Components/project-identity/ProjectIdentityContent'
import { useFetchCourseMetadata } from '~/hooks/queries/useFetchCourseMetadata'

// Access (signed in, chatbot exists, owner or admin) is decided by
// AdminLayout; this page only keeps the legacy special-name check.
const ProjectIdentityPage: NextPage = () => {
  const router = useRouter()
  const raw = router.query.course_name
  const courseName = (Array.isArray(raw) ? raw[0] : raw) as string | undefined

  if (!router.isReady || courseName == null) return null
  // Don't edit certain special pages (no context allowed)
  if (['gpt4', 'global', 'extreme'].includes(courseName.toLowerCase())) {
    return <CannotEditGPT4Page course_name={courseName} />
  }

  return (
    <AdminLayout courseName={courseName}>
      <Head>
        <title>{`${courseName} — Project Identity — Illinois Chat`}</title>
      </Head>
      <ProjectIdentityBody courseName={courseName} />
    </AdminLayout>
  )
}

// Rendered inside AdminLayout, so its data hooks only run for the owner and
// admins. Same query key as AdminLayout, so this is served from the cache.
function ProjectIdentityBody({ courseName }: { courseName: string }) {
  const { data: courseMetadata } = useFetchCourseMetadata({ courseName })
  return (
    <ProjectIdentityContent
      key={courseName} // drafts must not carry over to another chatbot
      projectName={courseName}
      courseMetadata={courseMetadata}
    />
  )
}

export default ProjectIdentityPage

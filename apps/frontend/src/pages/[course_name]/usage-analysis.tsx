import { type NextPage } from 'next'
import Head from 'next/head'
import React from 'react'
import { useRouter } from 'next/router'

import { CannotEditGPT4Page } from '~/components/UIUC-Components/CannotEditGPT4'
import { AdminLayout } from '~/components/UIUC-Components/admin-layout/AdminLayout'
import { UsageAnalysisContent } from '~/components/UIUC-Components/usage-analysis/UsageAnalysisContent'

// Replaces /[course_name]/analysis; AdminLayout does the access check.
const UsageAnalysisPage: NextPage = () => {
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
        <title>{`${courseName} — Usage Analysis — Illinois Chat`}</title>
      </Head>
      <UsageAnalysisContent key={courseName} courseName={courseName} />
    </AdminLayout>
  )
}

export default UsageAnalysisPage

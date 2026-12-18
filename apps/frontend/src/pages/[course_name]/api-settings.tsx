import { type NextPage } from 'next'
import Head from 'next/head'
import React from 'react'
import { useRouter } from 'next/router'

import { CannotEditGPT4Page } from '~/components/UIUC-Components/CannotEditGPT4'
import { AdminLayout } from '~/components/UIUC-Components/admin-layout/AdminLayout'
import { ApiSettingsContent } from '~/components/UIUC-Components/api-settings/ApiSettingsContent'

// Temporary route next to the legacy /[course_name]/api. The cleanup PR that
// swaps the legacy admin routes renames this to `api`. AdminLayout does the
// access check.
const ApiSettingsPage: NextPage = () => {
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
        <title>{`${courseName} — API — Illinois Chat`}</title>
      </Head>
      <ApiSettingsContent key={courseName} courseName={courseName} />
    </AdminLayout>
  )
}

export default ApiSettingsPage

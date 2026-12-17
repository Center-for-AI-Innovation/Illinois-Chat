import { type NextPage } from 'next'
import Head from 'next/head'
import React from 'react'
import { useRouter } from 'next/router'
import { useAuth } from 'react-oidc-context'

import { CannotEditGPT4Page } from '~/components/UIUC-Components/CannotEditGPT4'
import { AdminLayout } from '~/components/UIUC-Components/admin-layout/AdminLayout'
import { PromptingAndBehaviorContent } from '~/components/UIUC-Components/prompting-and-behavior/PromptingAndBehaviorContent'
import { usePromptingSettings } from '~/components/UIUC-Components/prompting-and-behavior/usePromptingSettings'

// Replaces /[course_name]/prompt; AdminLayout does the access check.
const PromptingAndBehaviorPage: NextPage = () => {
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
        <title>{`${courseName} — Prompting and Behavior — Illinois Chat`}</title>
      </Head>
      <PromptingBody key={courseName} courseName={courseName} />
    </AdminLayout>
  )
}

// Inside AdminLayout so settings are fetched only after the access check.
function PromptingBody({ courseName }: { courseName: string }) {
  const auth = useAuth()
  const settings = usePromptingSettings(courseName)
  return (
    <PromptingAndBehaviorContent
      courseName={courseName}
      settings={settings}
      userEmail={auth.user?.profile?.email}
    />
  )
}

export default PromptingAndBehaviorPage

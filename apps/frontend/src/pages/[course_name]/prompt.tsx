// src/pages/[course_name]/prompt.tsx
'use client'
import { type NextPage } from 'next'
import Head from 'next/head'
import { useRouter } from 'next/router'
import React, { useEffect, useState } from 'react'

import { Card } from '@/components/shadcn/ui/card'
import { useAuth } from 'react-oidc-context'
import {
  PermissionGate,
  getPermissionGateError,
  type PermissionGateErrorType,
} from '~/components/UIUC-Components/PermissionGate'
import { CannotEditGPT4Page } from '~/components/UIUC-Components/CannotEditGPT4'
import { LoadingSpinner } from '~/components/UIUC-Components/LoadingSpinner'
import {
  LoadingPlaceholderForAdminPages,
  MainPageBackground,
} from '~/components/UIUC-Components/MainPageBackground'

import { Montserrat } from 'next/font/google'
import SettingsLayout, {
  getInitialCollapsedState,
} from '~/components/Layout/SettingsLayout'
import PromptEditor from '~/components/UIUC-Components/PromptEditor'
import { useResponsiveCardWidth } from '~/utils/responsiveGrid'
import GlobalFooter from '../../components/UIUC-Components/GlobalFooter'
import { type CourseMetadata } from '~/types/courseMetadata'
import { useChatbotDisplayName } from '~/hooks/queries/useChatbotDisplayName'
import { fetchCourseMetadata } from '~/utils/apiUtils'
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '~/utils/app/const'

const montserrat = Montserrat({
  weight: '700',
  subsets: ['latin'],
})

const CourseMain: NextPage = () => {
  const router = useRouter()

  const getCurrentPageName = () => {
    const raw = router.query.course_name
    return typeof raw === 'string'
      ? raw
      : Array.isArray(raw)
        ? raw[0]
        : undefined
  }
  const courseName = getCurrentPageName() as string
  const displayName = useChatbotDisplayName(courseName)

  const auth = useAuth()
  const isLoaded = !auth.isLoading
  const isSignedIn = auth.isAuthenticated
  const user = auth.user
  const [courseExists, setCourseExists] = useState<boolean | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    getInitialCollapsedState(),
  )
  const [errorType, setErrorType] = useState<PermissionGateErrorType | null>(
    null,
  )
  const [errorRequestId, setErrorRequestId] = useState<string>()

  const cardWidthClasses = useResponsiveCardWidth(sidebarCollapsed)

  useEffect(() => {
    if (!router.isReady || auth.isLoading) return
    const fetchCourseData = async () => {
      setIsLoading(true)
      const response = await fetch(
        `/api/UIUC-api/getCourseExists?course_name=${courseName}`,
      )
      const data = await response.json()
      setCourseExists(data)
      try {
        const fetchedMetadata: CourseMetadata = (await fetchCourseMetadata(
          courseName,
        )) as CourseMetadata
        if (fetchedMetadata === null) {
          setErrorType(404)
          return
        }
      } catch (error) {
        console.error(error)

        const gateError = getPermissionGateError(error)
        if (gateError) {
          setErrorType(gateError.errorType)
          setErrorRequestId(gateError.requestId)
        }
      } finally {
        setIsLoading(false)
      }
    }
    fetchCourseData()
  }, [router.isReady, auth.isLoading, courseName])

  if (!isLoaded || isLoading) {
    return <LoadingPlaceholderForAdminPages />
  }

  if (!isSignedIn) {
    console.log('User not logged in', isSignedIn, isLoaded, courseName)
    return <PermissionGate course_name={courseName} />
  }

  const user_emails = user?.profile?.email ? [user.profile.email] : []

  if (user_emails.length == 0) {
    return (
      <MainPageBackground>
        <h3
          className={`heading-h3 mt-16 bg-[linear-gradient(50deg,gold,white)] bg-clip-text p-8 text-transparent ${montserrat.className}`}
        >
          You&apos;ve encountered a software bug!<br></br>Your account has no
          email address. Please send us an email so we can fix it for you:{' '}
          <a className="goldUnderline" href={SUPPORT_MAILTO}>
            {SUPPORT_EMAIL}
          </a>
        </h3>
      </MainPageBackground>
    )
  }

  // Don't edit certain special pages (no context allowed)
  if (
    courseName &&
    (courseName.toLowerCase() == 'gpt4' ||
      courseName.toLowerCase() == 'global' ||
      courseName.toLowerCase() == 'extreme')
  ) {
    return <CannotEditGPT4Page course_name={courseName as string} />
  }

  if (courseExists === null) {
    return (
      <MainPageBackground>
        <LoadingSpinner />
      </MainPageBackground>
    )
  }

  if (errorType !== null) {
    return (
      <PermissionGate
        course_name={courseName ? (courseName as string) : 'new'}
        errorType={errorType}
        requestId={errorRequestId}
      />
    )
  }

  return (
    <SettingsLayout
      course_name={courseName}
      sidebarCollapsed={sidebarCollapsed}
      setSidebarCollapsed={setSidebarCollapsed}
    >
      <Head>
        <title>{`${displayName} — Prompt Settings — Illinois Chat`}</title>
      </Head>
      <main
        id="main-content"
        tabIndex={-1}
        className="course-page-main flex min-h-(--page-viewport-height) w-full flex-col items-center"
      >
        <h1 className="sr-only">{displayName} Prompt Settings</h1>
        <div className="items-left flex w-full flex-col justify-center py-0">
          <div className="flex w-full flex-col items-center">
            <Card
              className={`mt-[2%] gap-0 rounded-2xl border border-(--dashboard-border) bg-(--background) py-0 ${cardWidthClasses}`}
            >
              <PromptEditor
                project_name={courseName}
                isEmbedded={false}
                showHeader={true}
                userEmail={user?.profile?.email as string}
              />
            </Card>
          </div>
        </div>
      </main>

      <GlobalFooter />
    </SettingsLayout>
  )
}

export default CourseMain

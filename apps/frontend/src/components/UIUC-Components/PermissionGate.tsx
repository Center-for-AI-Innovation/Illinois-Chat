import React from 'react'
import Link from 'next/link'
import Head from 'next/head'
import { useAuth } from 'react-oidc-context'
import { Button } from '@/components/shadcn/ui/button'
import { montserrat_heading } from 'fonts'
import { initiateSignIn } from '~/utils/authHelpers'
import { withRequestRef } from '~/utils/requestRef'

// Text colors come from the theme tokens so the label stays readable in dark and light mode, also on hover.
const GATE_BUTTON_CLASS =
  'h-auto min-h-12 bg-(--button) text-(--button-text-color) hover:bg-(--button-hover) hover:text-(--button-hover-text-color)'

/** 'unavailable': the project settings could not be loaded (a 5xx or no response at all). */
export type PermissionGateErrorType = 401 | 403 | 404 | 'unavailable'

/**
 * Picks the gate screen for a failed project metadata load, or null to keep
 * the page as it is. Takes the error thrown by fetchCourseMetadata, or a plain
 * { status, requestId } built from a fetch response.
 */
export function getPermissionGateError(
  error: unknown,
): { errorType: PermissionGateErrorType; requestId?: string } | null {
  const { status, requestId, cancelled } = (error ?? {}) as {
    status?: unknown
    requestId?: unknown
    cancelled?: unknown
  }
  // A cancelled Next.js route change (router.replace interrupted by another
  // navigation) is not a failed load: keep the page as it is.
  if (cancelled === true) return null
  const ref = typeof requestId === 'string' ? requestId : undefined
  if (status === 401 || status === 403 || status === 404) {
    return { errorType: status, requestId: ref }
  }
  // No status means no answer from the server (for example a network error).
  if (typeof status !== 'number' || status >= 500) {
    return { errorType: 'unavailable', requestId: ref }
  }
  return null
}

export const PermissionGate = ({
  course_name,
  errorType,
  requestId,
}: {
  course_name: string
  errorType?: PermissionGateErrorType | null
  requestId?: string | null
}) => {
  const auth = useAuth()

  const handleSignIn = () => {
    void initiateSignIn(
      auth,
      course_name === 'new' ? '/new' : `/${course_name}/dashboard`,
    )
  }

  const getErrorMessage = () => {
    switch (errorType) {
      case 401:
        return 'You must sign in to access this chatbot.'
      case 403:
        return "You don't have sufficient permissions to access this chatbot."
      case 404:
        return 'This chatbot does not exist.'
      case 'unavailable':
        return withRequestRef(
          'The project settings could not be loaded. Try again in a minute.',
          requestId,
        )
      default:
        return 'You must sign in to access this chatbot.'
    }
  }

  const getTitle = () => {
    switch (errorType) {
      case 401:
        return 'Sign in required'
      case 403:
        return "You don't have sufficient permissions"
      case 404:
        return 'Chatbot not found'
      case 'unavailable':
        return 'This chatbot cannot be loaded right now'
      default:
        return 'Sign in required'
    }
  }

  const showSignIn =
    errorType !== 404 && errorType !== 403 && errorType !== 'unavailable'

  return (
    <>
      <Head>
        <title>{getTitle()} — Illinois Chat</title>
      </Head>
      <main
        id="main-content"
        tabIndex={-1}
        className="course-page-main flex min-h-(--page-viewport-height) flex-col items-center justify-center"
      >
        <div className="container flex flex-col items-center justify-center gap-8 px-4 py-8">
          <Link href="/">
            <h1
              className={`text-5xl font-extrabold tracking-tight text-white sm:text-[5rem] ${montserrat_heading.variable} font-montserratHeading`}
            >
              {' '}
              <span className="${inter.style.fontFamily} mr-2 text-(--illinois-orange)">
                Illinois
              </span>
              <span className="${inter.style.fontFamily} text-(--foreground)">
                Chat
              </span>{' '}
            </h1>
          </Link>
        </div>
        <div className="items-left container flex flex-col justify-center gap-2 py-0">
          <div className="flex flex-col items-center justify-center">
            <h2
              className={`${montserrat_heading.variable} font-montserratHeading p-8 text-4xl font-bold text-(--foreground)`}
            >
              {' '}
              {getTitle()}
            </h2>
            <p
              className={`${montserrat_heading.variable} font-montserratHeading p-4 text-center text-lg text-(--foreground)`}
            >
              {getErrorMessage()}
            </p>
            {errorType === 403 && (
              <Link href="/chatbots">
                <Button
                  className={GATE_BUTTON_CLASS}
                  style={{ fontSize: '24px' }}
                >
                  My Chatbots →
                </Button>
              </Link>
            )}
            {errorType === 404 && (
              <Link
                href={
                  course_name !== 'new'
                    ? `/new?course_name=${encodeURIComponent(course_name)}`
                    : '/new'
                }
              >
                <Button
                  className={GATE_BUTTON_CLASS}
                  style={{ fontSize: '24px' }}
                >
                  Create New →
                </Button>
              </Link>
            )}
            {errorType === 'unavailable' && (
              <Button
                className={GATE_BUTTON_CLASS}
                style={{ fontSize: '24px' }}
                onClick={() => window.location.reload()}
              >
                Try again
              </Button>
            )}
            {showSignIn && (
              <Link href="/sign-in">
                <Button
                  className={`login-btn ${GATE_BUTTON_CLASS}`}
                  style={{ fontSize: '24px' }}
                  onClick={handleSignIn}
                >
                  Sign in →
                </Button>
              </Link>
            )}
          </div>
        </div>
      </main>
    </>
  )
}

import Head from 'next/head'
import { useRouter } from 'next/router'

import { CannotEditGPT4Page } from '~/components/UIUC-Components/CannotEditGPT4'
import { AccessAndSharingPage } from '~/components/UIUC-Components/access-and-sharing/AccessAndSharingPage'
import { AdminLayout } from '~/components/UIUC-Components/admin-layout/AdminLayout'

// Access is checked by AdminLayout (owner, admin or super admin); this page
// adds no auth code of its own.
export default function AccessAndSharing() {
  const router = useRouter()
  const courseName = router.query.course_name as string | undefined

  if (!courseName) return null

  // Don't edit certain special pages (no context allowed)
  if (['gpt4', 'global', 'extreme'].includes(courseName.toLowerCase())) {
    return <CannotEditGPT4Page course_name={courseName} />
  }

  return (
    <AdminLayout courseName={courseName}>
      <Head>
        <title>{courseName} — User Access and Sharing — Illinois Chat</title>
      </Head>
      <AccessAndSharingPage courseName={courseName} />
    </AdminLayout>
  )
}

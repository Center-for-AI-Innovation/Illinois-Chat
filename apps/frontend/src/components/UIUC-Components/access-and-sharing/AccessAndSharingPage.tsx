import { useMemo, useState } from 'react'
import { LockOpen } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from 'react-oidc-context'

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/shadcn/ui/alert'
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
import { Button } from '@/components/shadcn/ui/button'
import { Separator } from '@/components/shadcn/ui/separator'
import { useFetchCourseMetadata } from '~/hooks/queries/useFetchCourseMetadata'
import { useFetchMaintainerProfiles } from '~/hooks/queries/useFetchMaintainerProfiles'
import { superAdmins } from '~/utils/superAdmins'
import { showErrorToast, showSuccessToast } from '~/utils/toastUtils'
import { ACCESS_AND_SHARING_SECTIONS } from './access-and-sharing.sections'
import {
  AccessControlCard,
  ACCESS_OPTIONS,
  type AccessLevel,
  accessLevelOf,
} from './AccessControlCard'
import { ChatbotLinkCard } from './ChatbotLinkCard'
import { PeopleListCard } from './PeopleListCard'
import { saveCourseFields } from './saveAccessLists'
import { type ListKind } from './access-and-sharing.types'
import { useAccessListDraft } from './useAccessListDraft'
import { useUnsavedChangesGuard } from '~/hooks/useUnsavedChangesGuard'

const EMPTY: string[] = []

const sectionTitle = (id: string) =>
  ACCESS_AND_SHARING_SECTIONS.find((s) => s.id === id)!.title

export function AccessAndSharingPage({ courseName }: { courseName: string }) {
  const queryClient = useQueryClient()
  const auth = useAuth()
  const myEmail = auth.user?.profile?.email?.toLowerCase() ?? ''

  const metadataQuery = useFetchCourseMetadata({ courseName })
  const metadata = metadataQuery.data
  const loaded = !!metadata

  // Names are a nicety: when the lookup fails the rows show emails only.
  const maintainers = useFetchMaintainerProfiles(courseName, {
    enabled: loaded,
  })
  const names = useMemo(() => {
    const m = new Map<string, string>()
    for (const p of maintainers.data ?? [])
      if (p.display_name) m.set(p.email.toLowerCase(), p.display_name)
    return m
  }, [maintainers.data])

  const draft = useAccessListDraft({
    owner: metadata?.course_owner ?? '',
    members: metadata?.approved_emails_list ?? EMPTY,
    admins: metadata?.course_admins ?? EMPTY,
    superAdmins,
  })
  const guard = useUnsavedChangesGuard(draft.isDirty)

  // Any save disables every Update: parallel saves overwrite each other's fields.
  const [saving, setSaving] = useState<ListKind | 'access' | null>(null)
  const [failedFrom, setFailedFrom] = useState<ListKind | null>(null)
  const [highlight, setHighlight] = useState<
    { kind: ListKind; email: string } | undefined
  >()
  const [confirmSelfRemoval, setConfirmSelfRemoval] = useState<ListKind | null>(
    null,
  )

  const refetch = () => metadataQuery.refetch()

  const changeAccess = async (level: AccessLevel) => {
    const fields = ACCESS_OPTIONS.find((o) => o.level === level)!.fields
    setSaving('access')
    const ok = await saveCourseFields({
      courseName,
      fields,
      refetch,
      queryClient,
    })
    setSaving(null)
    if (ok) showSuccessToast('Access updated', 'Access updated')
    return ok
  }

  const save = async (from: ListKind) => {
    setConfirmSelfRemoval(null)
    setSaving(from)
    setFailedFrom(null)
    const ok = await saveCourseFields({
      courseName,
      fields: draft.payloadFor(from),
      refetch,
      queryClient,
    })
    setSaving(null)
    if (ok) {
      draft.reset(from)
      showSuccessToast('Access lists updated', 'Saved')
    } else {
      setFailedFrom(from)
      showErrorToast('Could not save the access lists.', 'Update failed')
    }
  }

  const update = (from: ListKind) => {
    const removesMe =
      from === 'admins' &&
      !!myEmail &&
      myEmail !== metadata?.course_owner?.toLowerCase() &&
      (metadata?.course_admins ?? []).some(
        (e) => e.toLowerCase() === myEmail,
      ) &&
      !draft.finalAdmins.includes(myEmail)
    if (removesMe) setConfirmSelfRemoval(from)
    else void save(from)
  }

  const level = metadata ? accessLevelOf(metadata) : 'private'
  const failedLoad = metadataQuery.isError && !loaded

  const peopleProps = (kind: ListKind) => ({
    kind,
    names,
    rows: draft.rows(kind),
    changeCount: draft.changeCount(kind),
    saving: saving === kind,
    busy: saving !== null,
    saveFailed: failedFrom === kind,
    highlight: highlight?.email,
    unavailable: !loaded,
    onAdd: (text: string) => {
      const r = draft.add(kind, text)
      setHighlight(r.highlight)
      return r
    },
    onRemove: (email: string) => draft.remove(kind, email),
    onUndo: (email: string) => draft.undo(kind, email),
    onUpdate: () => update(kind),
  })

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2.5 px-10 pt-10 pb-5">
        <LockOpen className="size-6" aria-hidden />
        <h1 className="text-2xl leading-none font-semibold">
          User Access and Sharing
        </h1>
      </div>

      <div className="flex flex-col gap-6 px-10 pt-6 pb-8">
        {failedLoad && (
          <Alert variant="destructive">
            <AlertTitle>This page failed to load</AlertTitle>
            <AlertDescription>
              We couldn’t load the access settings.
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => void metadataQuery.refetch()}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <section
          id="access-settings"
          aria-labelledby="access-settings-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="access-settings-heading" className="text-lg font-semibold">
            {sectionTitle('access-settings')}
          </h2>
          <ChatbotLinkCard courseName={courseName} />
          {loaded && (
            <AccessControlCard
              level={level}
              onChange={changeAccess}
              busy={saving !== null}
            />
          )}
        </section>

        <Separator />

        <section
          id="members"
          aria-labelledby="members-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="members-heading" className="text-lg font-semibold">
            {sectionTitle('members')}
          </h2>
          {level === 'private' || !loaded ? (
            <PeopleListCard
              {...peopleProps('members')}
              title="Members"
              description="Only these email addresses can access the content."
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              The member list applies only when access is Private. Your pending
              member changes are kept.
            </p>
          )}
        </section>

        <Separator />

        <section
          id="admins"
          aria-labelledby="admins-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="admins-heading" className="text-lg font-semibold">
            {sectionTitle('admins')}
          </h2>
          <PeopleListCard
            {...peopleProps('admins')}
            title="Administrators"
            description="Admins have full edit permissions."
            onPromote={draft.promote}
          />
        </section>
      </div>

      <AlertDialog
        open={confirmSelfRemoval !== null}
        onOpenChange={(o) => !o && setConfirmSelfRemoval(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove yourself as an admin?</AlertDialogTitle>
            <AlertDialogDescription>
              You will lose edit access to this chatbot unless someone adds you
              back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void save(confirmSelfRemoval ?? 'admins')}
            >
              Remove myself
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={guard.pendingUrl !== null}
        onOpenChange={(o) => !o && guard.keepEditing()}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave with unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Your changes to the access lists haven’t been saved.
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

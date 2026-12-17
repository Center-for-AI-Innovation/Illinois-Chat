import { ImageUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/shadcn/ui/button'
import { type CourseMetadata } from '~/types/courseMetadata'
import { fetchPresignedUrl, uploadToS3 } from '~/utils/apiUtils'
import { useUpdateCourseMetadataFields } from '~/hooks/queries/useUpdateCourseMetadataFields'
import { showErrorToast } from '~/utils/toastUtils'
import { IdentitySettingCard } from './IdentitySettingCard'

export const MAX_LOGO_BYTES = 2 * 1024 * 1024
const ACCEPTED_TYPES = ['image/png', 'image/jpeg']

/** Returns an error message, or null when the file can be uploaded. */
export function validateLogoFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Use a PNG or JPG file.'
  if (file.size > MAX_LOGO_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1)
    return `This file is ${mb} MB; the limit is 2MB.`
  }
  return null
}

// Saves as soon as a file is picked (or removed); no Update button.
export function LogoUploadCard({
  courseName,
  courseMetadata,
}: {
  courseName: string
  courseMetadata: CourseMetadata
}) {
  const mutation = useUpdateCourseMetadataFields(courseName)
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [thumbUrl, setThumbUrl] = useState<string | null>(null)
  const logoKey = courseMetadata.banner_image_s3

  useEffect(() => {
    let cancelled = false
    setThumbUrl(null)
    if (logoKey) {
      void fetchPresignedUrl(logoKey, courseName).then((url) => {
        if (!cancelled) setThumbUrl(url)
      })
    }
    return () => {
      cancelled = true
    }
  }, [logoKey, courseName])

  const onPick = async (file: File | undefined) => {
    if (!file) return
    const problem = validateLogoFile(file)
    setError(problem)
    if (problem) {
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    setUploading(true)
    try {
      const key = await uploadToS3(file, '', courseName, 'document-group')
      if (!key) {
        setError('Could not upload the file. Please try again.')
        showErrorToast('Could not upload the logo')
        return
      }
      try {
        await mutation.mutateAsync({ banner_image_s3: key })
      } catch {
        setError(
          'The file uploaded, but saving the logo failed. Please try again.',
        )
        showErrorToast('Could not save the logo')
      }
    } catch {
      setError('Could not upload the file. Please try again.')
      showErrorToast('Could not upload the logo')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onRemove = async () => {
    setError(null)
    try {
      await mutation.mutateAsync({ banner_image_s3: '' })
    } catch {
      showErrorToast('Could not remove the logo')
    }
  }

  const busy = uploading || mutation.isPending

  return (
    <IdentitySettingCard
      title="Upload your logo"
      description="This logo will appear in the header of the chat page."
      hideUpdate
    >
      <div className="flex items-center gap-4">
        <div className="border-border flex size-16 items-center justify-center overflow-hidden rounded-lg border border-dashed">
          {logoKey && thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbUrl}
              alt="Current logo"
              className="size-full object-contain"
            />
          ) : (
            <ImageUp aria-hidden="true" className="size-6 opacity-50" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              id="project-identity-logo"
              data-testid="logo-input"
              aria-label="Logo file"
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={(e) => void onPick(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? 'Uploading…' : 'Choose file'}
            </Button>
            {logoKey && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void onRemove()}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            PNG or JPG, up to 2MB.
          </p>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </div>
      </div>
    </IdentitySettingCard>
  )
}

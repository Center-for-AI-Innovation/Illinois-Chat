import Link from 'next/link'
import { KeyRound, Loader2 } from 'lucide-react'

import { Badge } from '@/components/shadcn/ui/badge'
import { Button, buttonVariants } from '@/components/shadcn/ui/button'
import { Card } from '@/components/shadcn/ui/card'
import { Input } from '@/components/shadcn/ui/input'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { useFetchApiKey } from '~/hooks/queries/useFetchApiKey'
import { useGenerateApiKey } from '~/hooks/queries/useGenerateApiKey'
import { showErrorToast, showSuccessToast } from '~/utils/toastUtils'
import { CopyButton } from './CopyButton'

// Keys look like `uc_<32 hex>`; show the prefix and the last 4 characters.
export function maskApiKey(key: string): string {
  const prefix = key.startsWith('uc_') ? 'uc_' : ''
  return `${prefix}${'•'.repeat(24)}${key.slice(-4)}`
}

// Placeholder until the Account settings page exists; it is repointed then.
export const manageKeyHref = (courseName: string) =>
  `/${encodeURIComponent(courseName)}/api`

// Read-only alias of the user's account-level key (Figma "API / Key alias card").
export function ApiKeyAliasCard({ courseName }: { courseName: string }) {
  const { data: apiKey, isLoading, isError } = useFetchApiKey({ courseName })
  const generate = useGenerateApiKey(courseName)

  const handleGenerate = async () => {
    try {
      await generate.mutateAsync()
      showSuccessToast('API key generated successfully.', 'Success')
    } catch {
      showErrorToast('Failed to generate API key.', 'Error')
    }
  }

  return (
    <Card className="bg-muted/50 border-dashed shadow-none" size="sm">
      <div className="flex flex-col gap-4 px-(--card-spacing)">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4" aria-hidden="true" />
          <h3 className="text-sm leading-5 font-semibold">Your API key</h3>
          <Badge variant="outline">Account setting</Badge>
        </div>

        {isLoading ? (
          <Skeleton className="h-9 w-full" />
        ) : isError ? (
          <p role="alert" className="text-destructive text-sm">
            Could not load your API key.
          </p>
        ) : apiKey ? (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                readOnly
                aria-label="Your API key (masked)"
                value={maskApiKey(apiKey)}
                className="font-mono"
              />
              <CopyButton text={apiKey} label="Copy" ariaLabel="Copy API key" />
              <Link
                href={manageKeyHref(courseName)}
                className={buttonVariants({ variant: 'outline' })}
              >
                Manage in Account settings
              </Link>
            </div>
            <p className="text-muted-foreground text-sm">
              To rotate or delete this key, go to Account settings. Changes
              there apply to all your chatbots.
            </p>
          </>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <Button
              type="button"
              onClick={handleGenerate}
              disabled={generate.isPending}
            >
              {generate.isPending && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              Generate API key
            </Button>
            <p className="text-muted-foreground text-sm">
              Creates one key for your account. You can then use it with any
              chatbot you can access, and manage it in Account settings.
            </p>
          </div>
        )}
      </div>
    </Card>
  )
}

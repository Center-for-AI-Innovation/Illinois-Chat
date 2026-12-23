import Link from 'next/link'
import { ArrowUpRight, KeyRound, Loader2, UserRound } from 'lucide-react'

import { Badge } from '@/components/shadcn/ui/badge'
import { Button, buttonVariants } from '@/components/shadcn/ui/button'
import { Card } from '@/components/shadcn/ui/card'
import { Input } from '@/components/shadcn/ui/input'
import { Skeleton } from '@/components/shadcn/ui/skeleton'
import { cn } from '@/components/shadcn/lib/utils'
import { useFetchApiKey } from '~/hooks/queries/useFetchApiKey'
import { useGenerateApiKey } from '~/hooks/queries/useGenerateApiKey'
import { showErrorToast, showSuccessToast } from '~/utils/toastUtils'
import { CopyButton } from './CopyButton'

// Keys look like `uc_<32 hex>`. Show the prefix and the last 4 characters, but
// only when the key is long enough that those 4 do not give it away.
export function maskApiKey(key: string): string {
  const prefix = key.startsWith('uc_') ? 'uc_' : ''
  const suffix = key.length > 12 ? key.slice(-4) : ''
  return `${prefix}${'•'.repeat(24)}${suffix}`
}

// Placeholder until the Account settings page exists; it is repointed then.
export const manageKeyHref = (courseName: string) =>
  `/${encodeURIComponent(courseName)}/api`

// Read-only alias of the user's account-level key (Figma "API / Key alias card").
export function ApiKeyAliasCard({ courseName }: { courseName: string }) {
  const {
    data: apiKey,
    isLoading,
    isError,
    refetch,
  } = useFetchApiKey({ courseName })
  const generate = useGenerateApiKey(courseName)

  const handleGenerate = async () => {
    try {
      await generate.mutateAsync()
      showSuccessToast('API key generated successfully.', 'Success')
    } catch (error) {
      showErrorToast(
        error instanceof Error && error.message
          ? error.message
          : 'Failed to generate API key.',
        'Error',
      )
    }
  }

  return (
    <Card
      aria-label="Your API key"
      className="bg-muted gap-5 border-dashed p-6 shadow-none"
    >
      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <KeyRound className="size-[18px]" aria-hidden="true" />
            <h2 className="text-lg leading-7 font-semibold">Your API key</h2>
            <Badge variant="outline" className="bg-background">
              <UserRound aria-hidden="true" />
              Account setting
            </Badge>
          </div>
          <p className="text-muted-foreground max-w-[560px] text-sm leading-5">
            One key for your whole account. It works with every chatbot you own
            or administer, not just this one.
          </p>
        </div>
        <Link
          href={manageKeyHref(courseName)}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            'bg-background h-7 shrink-0',
          )}
        >
          Manage in Account settings
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <Skeleton className="h-8 w-full" />
      ) : isError && !apiKey ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span className="text-destructive">Could not load your API key.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        </div>
      ) : apiKey ? (
        <>
          <div className="flex items-center gap-2">
            <Input
              readOnly
              aria-label="Your API key (masked)"
              value={maskApiKey(apiKey)}
              className="h-8 flex-1 font-mono"
            />
            <CopyButton
              text={apiKey}
              label="Copy"
              ariaLabel="Copy API key"
              size="sm"
            />
          </div>
          {isError && (
            <div role="alert" className="flex items-center gap-3 text-sm">
              <span className="text-destructive">
                Couldn&apos;t refresh your API key. It may be out of date.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          <p className="text-muted-foreground text-sm leading-5">
            To rotate or delete this key, go to Account settings. Changes there
            apply to all your chatbots.
          </p>
        </>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-base">You don&apos;t have an API key yet.</p>
          <Button
            type="button"
            onClick={handleGenerate}
            disabled={generate.isPending}
          >
            {generate.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound aria-hidden="true" />
            )}
            Generate API key
          </Button>
          <p className="text-muted-foreground max-w-[640px] text-sm leading-5">
            Creates one key for your account. You can then use it with any
            chatbot you own or administer, and manage it in Account settings.
          </p>
        </div>
      )}
    </Card>
  )
}

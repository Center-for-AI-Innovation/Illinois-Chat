import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'

import { Button } from '@/components/shadcn/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/shadcn/ui/dialog'
import { Input } from '@/components/shadcn/ui/input'
import { Label } from '@/components/shadcn/ui/label'
import { useCreateDocumentGroup } from '~/hooks/queries/useCreateDocumentGroup'

// Names are unique per project ignoring case; the server enforces the same
// rule, this check just gives instant feedback.
export function NewDocGroupDialog({
  courseName,
  existingNames,
}: {
  courseName: string
  existingNames: string[]
}) {
  const queryClient = useQueryClient()
  const createGroup = useCreateDocumentGroup(courseName, queryClient)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setName('')
    setError(null)
    createGroup.reset()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Enter a name for the group.')
      return
    }
    if (existingNames.some((n) => n.toLowerCase() === trimmed.toLowerCase())) {
      setError(`A document group named "${trimmed}" already exists.`)
      return
    }
    setError(null)
    createGroup.mutate(
      { doc_group_name: trimmed },
      {
        onSuccess: () => {
          setOpen(false)
          reset()
        },
        onError: (err) => setError(err.message),
      },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
    >
      <DialogTrigger
        render={<Button type="button" size="sm" className="rounded-lg" />}
      >
        <Plus aria-hidden="true" />
        New Group
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>New document group</DialogTitle>
            <DialogDescription>
              Groups let you turn sets of documents on or off for the chatbot.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-doc-group-name">Group name</Label>
            <Input
              id="new-doc-group-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'new-doc-group-error' : undefined}
              autoComplete="off"
            />
            {error && (
              <p
                id="new-doc-group-error"
                role="alert"
                className="text-destructive text-sm"
              >
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={createGroup.isPending}>
              Create group
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

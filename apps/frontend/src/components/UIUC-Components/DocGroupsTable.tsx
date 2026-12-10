'use client'

import { Input } from '@/components/shadcn/ui/input'
import { ScrollArea } from '@/components/shadcn/ui/scroll-area'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/shadcn/ui/table'
import { Switch } from '@/components/shadcn/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/shadcn/ui/tooltip'
import { IconHelp, IconSearch } from '@tabler/icons-react'
import { useMemo, useState } from 'react'

import { useFetchDocumentGroups } from '@/hooks/queries/useFetchDocumentGroups'
import { useUpdateDocGroup } from '@/hooks/queries/useUpdateDocGroup'
import { NewDocGroupDialog } from '~/components/UIUC-Components/project-data/NewDocGroupDialog'
import { useQueryClient } from '@tanstack/react-query'

export function DocGroupsTable({ course_name }: { course_name: string }) {
  const queryClient = useQueryClient()
  const [documentGroupSearch, setDocumentGroupSearch] = useState('')

  const updateDocGroup = useUpdateDocGroup(course_name, queryClient)

  const {
    data: documentGroups,
    isLoading: isLoadingDocumentGroups,
    isError: isErrorDocumentGroups,
    refetch: refetchDocumentGroups,
  } = useFetchDocumentGroups(course_name)

  // Logic to filter doc_groups based on the search query
  const filteredDocumentGroups = useMemo(() => {
    if (!documentGroups) {
      return []
    }

    return [...documentGroups].filter((doc_group_obj) =>
      doc_group_obj.name
        ?.toLowerCase()
        .includes(documentGroupSearch?.toLowerCase()),
    )
  }, [documentGroups, documentGroupSearch])

  // Handle doc_group search change
  const handleDocumentGroupSearchChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setDocumentGroupSearch(event.target.value)
  }

  return (
    <>
      <div className="flex w-full flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <div className="relative w-full max-w-[373px]">
            <IconSearch
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              placeholder="Search by Document Group"
              aria-label="Search by Document Group"
              value={documentGroupSearch}
              onChange={handleDocumentGroupSearchChange}
              className="rounded-lg pl-10 text-sm"
            />
          </div>
          <NewDocGroupDialog
            courseName={course_name}
            existingNames={(documentGroups ?? []).map((g) => g.name)}
          />
        </div>
        <ScrollArea className="border-border max-h-[calc(80vh-16rem)] overflow-hidden rounded-lg border">
          <Table aria-label="Document groups" className="table-fixed">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-muted-foreground w-[50%] px-4 font-medium sm:w-[60%] md:w-[70%]">
                  Document Group
                </TableHead>
                <TableHead className="text-muted-foreground w-[30%] font-medium sm:w-[25%] md:w-[15%]">
                  Number of Docs
                </TableHead>
                <TableHead className="text-muted-foreground w-[20%] text-center font-medium sm:w-[15%]">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <span className="flex items-center justify-center whitespace-nowrap" />
                      }
                    >
                      <span className="hidden sm:inline">Enabled</span>
                      <IconHelp size={16} aria-hidden="true" className="ml-1" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-[220px] text-wrap">
                      If a document is included in ANY enabled group, it will be
                      included in chatbot results. Enabled groups take
                      precedence over disabled groups.
                    </TooltipContent>
                  </Tooltip>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDocumentGroups.map((doc_group_obj) => (
                <TableRow key={doc_group_obj.name}>
                  <TableCell className="px-4 break-words whitespace-normal">
                    {doc_group_obj.name}
                  </TableCell>
                  <TableCell className="px-2">
                    {doc_group_obj.doc_count}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-center">
                      <Switch
                        aria-label={`${doc_group_obj.name} enabled`}
                        checked={doc_group_obj.enabled}
                        onCheckedChange={(checked) =>
                          updateDocGroup.mutate({
                            doc_group_obj,
                            enabled: checked,
                          })
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filteredDocumentGroups.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3}>
                    <span className="text-muted-foreground block text-center">
                      No document groups found
                    </span>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </div>
    </>
  )
}

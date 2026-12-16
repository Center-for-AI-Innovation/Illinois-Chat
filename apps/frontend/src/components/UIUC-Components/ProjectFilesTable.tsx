'use client'

import {
  IconArrowsSort,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconCopy,
  IconEye,
  IconFilter,
  IconRefresh,
  IconTrash,
  IconX,
} from '@tabler/icons-react'
import axios from 'axios'
import { cva } from 'class-variance-authority'
import { createRef, useEffect, useRef, useState } from 'react'

import { Badge } from '@/components/shadcn/ui/badge'
import { Button } from '@/components/shadcn/ui/button'
import { Checkbox } from '@/components/shadcn/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/shadcn/ui/dialog'
import { Input } from '@/components/shadcn/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/shadcn/ui/popover'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/shadcn/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/shadcn/ui/tooltip'

import { useMediaQuery } from '@/components/shadcn/hooks/use-media-query'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useDebouncedCallback } from 'use-debounce'
import { montserrat_heading, montserrat_paragraph } from 'fonts'
import {
  type CourseDocument,
  type DocumentGroup,
} from 'src/types/courseMaterials'
import { useAppendToDocGroup } from '@/hooks/queries/useAppendToDocGroup'
import { useFetchDocumentGroups } from '@/hooks/queries/useFetchDocumentGroups'
import { useDeleteFromDocGroup } from '@/hooks/queries/useDeleteFromDocGroup'
import { useFetchProjectMaterials } from '@/hooks/queries/useFetchProjectMaterials'
import { useFetchFailedDocuments } from '@/hooks/queries/useFetchFailedDocuments'
import {
  compactFilters,
  PROJECT_FILES_PAGE_SIZE,
  type ProjectFilesFilterKey,
  type ProjectFilesFilters,
} from '@/hooks/queries/projectFilesQuery'
import { ProjectFilesFilterChips } from './project-data/ProjectFilesFilterChips'

import { fetchPresignedUrl } from '~/utils/apiUtils'
import { showErrorToast, showToast } from '~/utils/toastUtils'
import { DocGroupMultiSelect } from './DocGroupMultiSelect'
import { LoadingSpinner } from './LoadingSpinner'
import { TablePaginationFooter } from './TablePaginationFooter'
import { SUPPORT_EMAIL } from '~/utils/app/const'

const PAGE_SIZE = PROJECT_FILES_PAGE_SIZE

type DocumentsPage = { final_docs: CourseDocument[]; total_count: number }

/*
 * react-query hands back freshly constructed objects on every refetch, so
 * selection has to be tracked by a stable key (the previous table
 * implementation used its own id accessor) rather than by object identity, or
 * the checkboxes desync from `selectedRecords` the first time the table
 * refreshes.
 */
const getRecordKey = (record: CourseDocument): string | number | null =>
  record.id ?? record.s3_path ?? record.url ?? null

const isSameRecord = (a: CourseDocument, b: CourseDocument): boolean => {
  const aKey = getRecordKey(a)
  const bKey = getRecordKey(b)
  return aKey !== null && bKey !== null ? aKey === bKey : a === b
}

type SortDirection = 'asc' | 'desc'
interface SortStatus {
  columnAccessor: string
  direction: SortDirection
}

const toggleVariants = cva(
  'inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dashboard-button)',
  {
    variants: {
      active: {
        true: 'bg-secondary text-secondary-foreground ring-1 ring-border',
        false: 'text-foreground hover:bg-muted',
      },
    },
  },
)

// Row separators only, like the Document Groups table above it.
const TABLE_GRID_CLASSES = '[&_tr]:border-border'

function SortableColumnHeader({
  label,
  accessor,
  sortStatus,
  onSortStatusChange,
}: {
  label: string
  accessor: string
  sortStatus: SortStatus
  onSortStatusChange: (next: SortStatus) => void
}) {
  const isActive = sortStatus.columnAccessor === accessor
  return (
    <button
      type="button"
      className="flex items-center gap-1 text-left font-medium"
      onClick={() =>
        onSortStatusChange({
          columnAccessor: accessor,
          direction:
            isActive && sortStatus.direction === 'asc' ? 'desc' : 'asc',
        })
      }
    >
      {label}
      {isActive ? (
        sortStatus.direction === 'asc' ? (
          <IconChevronUp size={14} aria-hidden="true" />
        ) : (
          <IconChevronDown size={14} aria-hidden="true" />
        )
      ) : (
        <IconArrowsSort size={14} aria-hidden="true" className="opacity-50" />
      )}
    </button>
  )
}

/*
 * Each column's filter sits behind a funnel icon that opens a popover, which
 * keeps the header a single compact row — an always-visible input under every
 * label doubles the header's height.
 */
function FilterPopover({
  label,
  placeholder,
  columnKey,
  filters,
  onFilterChange,
}: {
  label: string
  placeholder: string
  columnKey: ProjectFilesFilterKey
  filters: ProjectFilesFilters
  onFilterChange: (key: ProjectFilesFilterKey, value: string) => void
}) {
  const filterValue = filters[columnKey] ?? ''
  const hasValue = filterValue !== ''
  // The trigger is this column's only filter control, so it takes the
  // "Filter by ..." name; the input inside the popover keeps the plain
  // column label.
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Filter by ${label}`}
            className={`rounded p-0.5 transition-colors ${
              hasValue
                ? 'text-(--dashboard-button)'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          />
        }
      >
        <IconFilter size={14} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-2 p-2">
        <p className="text-sm font-medium">Filter by {label}</p>
        <div className="relative">
          <Input
            aria-label={label}
            placeholder={placeholder}
            value={filterValue}
            onChange={(e) => onFilterChange(columnKey, e.target.value)}
            className="h-8 pr-7 text-xs"
          />
          {hasValue && (
            <button
              type="button"
              aria-label={`Clear ${label} filter`}
              onClick={() => onFilterChange(columnKey, '')}
              className="absolute top-1/2 right-1.5 -translate-y-1/2 text-(--foreground-faded) hover:text-(--foreground)"
            >
              <IconX size={14} aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="text-muted-foreground text-xs">
          Shows rows whose {label} contains this text.
        </p>
      </PopoverContent>
    </Popover>
  )
}

export function ProjectFilesTable({
  course_name,
  setFailedCount = (count: number) => {},
  tabValue,
  onTabChange,
  failedCount = 0,
}: {
  course_name: string
  setFailedCount?: (count: number) => void
  tabValue: string
  onTabChange: (value: string) => void
  failedCount?: number
}) {
  const queryClient = useQueryClient()
  const [selectedRecords, setSelectedRecords] = useState<CourseDocument[]>([])
  // Each tab keeps its own filters, so switching tabs does not carry one
  // tab's filter over to the other.
  const [tabFilters, setTabFilters] = useState<
    Record<'success' | 'failed', ProjectFilesFilters>
  >({ success: {}, failed: {} })
  // What the queries, chips and caption use; typing reaches it after a pause.
  const [appliedFilters, setAppliedFilters] = useState(tabFilters)
  const activeTab = tabValue === 'failed' ? 'failed' : 'success'
  const filters = tabFilters[activeTab]
  const activeAppliedFilters = appliedFilters[activeTab]
  const [modalOpened, setModalOpened] = useState(false)
  const [recordsToDelete, setRecordsToDelete] = useState<CourseDocument[]>([])
  const [page, setPage] = useState(1)
  const [sortStatus, setSortStatus] = useState<SortStatus>({
    columnAccessor: 'created_at',
    direction: 'desc',
  })
  const [errorModalOpened, setErrorModalOpened] = useState(false)
  const [currentError, setCurrentError] = useState('')
  const isSmallScreen = useMediaQuery('(max-width: 768px)')
  const isBetweenSmallAndMediumScreen = useMediaQuery('(max-width: 878px)')
  const [showMultiSelect, setShowMultiSelect] = useState(false)
  const [isDeletingDocuments, setIsDeletingDocuments] = useState(false)
  const [showDeleteButton, setShowDeleteButton] = useState(false)
  const [selectedCount, setSelectedCount] = useState(0)
  const [copiedError, setCopiedError] = useState(false)
  const openModel = (open: boolean, error = '') => {
    setErrorModalOpened(open)
    setCurrentError(error)
  }

  const applyFilters = (next: typeof tabFilters) => {
    setAppliedFilters(next)
    setPage(1)
  }
  const applyFiltersAfterTyping = useDebouncedCallback(applyFilters, 300)
  const handleFilterChange = (key: ProjectFilesFilterKey, value: string) => {
    const next = {
      ...tabFilters,
      [activeTab]: compactFilters({ ...filters, [key]: value }),
    }
    setTabFilters(next)
    if (value) {
      applyFiltersAfterTyping(next)
    } else {
      // Removing a filter is a click, so it applies at once.
      applyFiltersAfterTyping.cancel()
      applyFilters(next)
    }
  }
  const clearFilters = () => {
    const next = { ...tabFilters, [activeTab]: {} }
    setTabFilters(next)
    applyFiltersAfterTyping.cancel()
    applyFilters(next)
  }
  const handleTabChange = (value: string) => {
    setPage(1)
    onTabChange(value)
  }
  const handleSortChange = (next: SortStatus) => {
    setSortStatus(next)
    setPage(1)
  }

  const appendToDocGroup = useAppendToDocGroup(course_name, queryClient)
  const removeFromDocGroup = useDeleteFromDocGroup(course_name, queryClient)

  // State to track overflow status of error column in each row of failed documents
  const [overflowStates, setOverflowStates] = useState<{
    [key: number]: boolean
  }>({})

  // Refs for each row of failed documents
  const textRefs = useRef<{
    [key: number]: React.RefObject<HTMLDivElement | null>
  }>({})
  const multiSelectRef = useRef<HTMLDivElement>(null)
  const [selectedDocGroups, setSelectedDocGroups] = useState<string[]>([])

  // ------------- Queries -------------
  const {
    data: documents,
    isLoading: isLoadingDocuments,
    isError: isErrorDocuments,
    refetch: refetchDocuments,
  } = useFetchProjectMaterials({
    course_name,
    page: tabValue === 'failed' ? 1 : page,
    filters: appliedFilters.success,
    sortColumn: sortStatus.columnAccessor,
    sortDirection: sortStatus.direction,
  })

  const {
    data: failedDocuments,
    isLoading: isLoadingFailedDocuments,
    refetch: refetchFailedDocuments,
  } = useFetchFailedDocuments({
    course_name,
    page: tabValue === 'failed' ? page : 1,
    filters: appliedFilters.failed,
    sortColumn: sortStatus.columnAccessor,
    sortDirection: sortStatus.direction,
  })

  const recentFailCount = failedDocuments?.recent_fail_count
  useEffect(() => {
    if (recentFailCount !== undefined) setFailedCount(recentFailCount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentFailCount])

  // The inactive tab's list stays on page 1 (its badge/count still loads), so
  // paging one tab never fires requests at an offset the other tab lacks.

  // When the active tab's total shrinks (a delete empties the last page, or the
  // data refreshes), pull the real page back so the rows, the caption and the
  // badge cannot disagree. Skipped until the tab's data has arrived.
  const activeTotal = (tabValue === 'failed' ? failedDocuments : documents)
    ?.total_count
  useEffect(() => {
    if (activeTotal === undefined) return
    const lastPage = Math.max(1, Math.ceil(activeTotal / PAGE_SIZE))
    setPage((current) => (current > lastPage ? lastPage : current))
  }, [activeTotal, tabValue])

  const {
    data: documentGroups,
    isLoading: isLoadingDocumentGroups,
    refetch: refetchDocumentGroups,
  } = useFetchDocumentGroups(course_name)

  // react-query re-arms refetchInterval after every successful fetch, so a
  // manual refresh also restarts the countdown.
  const [isManualRefreshing, setIsManualRefreshing] = useState(false)
  const handleManualRefresh = () => {
    setIsManualRefreshing(true)
    void Promise.allSettled([
      refetchDocuments(),
      refetchFailedDocuments(),
      refetchDocumentGroups(),
    ]).finally(() => setIsManualRefreshing(false))
  }

  useEffect(() => {
    if (tabValue === 'failed') {
      const newOverflowStates: { [key: number]: boolean } = {}
      Object.keys(textRefs.current).forEach((key) => {
        const index = Number(key)
        const currentRef = textRefs.current[index]
        if (currentRef && currentRef.current) {
          const isOverflowing =
            currentRef.current.scrollHeight > currentRef.current.clientHeight
          newOverflowStates[index] = isOverflowing
        }
      })
      setOverflowStates(newOverflowStates)
    }
  }, [failedDocuments, tabValue])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        multiSelectRef.current &&
        event.target instanceof Node &&
        !multiSelectRef.current.contains(event.target)
      ) {
        setShowMultiSelect(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  async function addDocumentsToDocGroups(
    records: CourseDocument[],
    newSelectedGroups: string[],
  ) {
    const addDocGroupPromises = records.map((record) =>
      handleDocumentGroupsChange(record, [
        ...newSelectedGroups,
        ...(record.doc_groups || []),
      ]),
    )
    await Promise.all(addDocGroupPromises)
  }

  async function handleDocumentGroupsChange(
    record: CourseDocument,
    newSelectedGroups: string[],
  ) {
    const doc_groups = record.doc_groups ? record.doc_groups : []

    const removedGroups = doc_groups.filter(
      (group: any) => !newSelectedGroups.includes(group),
    )
    const appendedGroups = newSelectedGroups.filter(
      (group) => !doc_groups.includes(group),
    )

    if (removedGroups.length > 0) {
      for (const removedGroup of removedGroups) {
        await removeFromDocGroup.mutate({
          record,
          removedGroup,
        })
      }
    }
    if (appendedGroups.length > 0) {
      for (const appendedGroup of appendedGroups) {
        await appendToDocGroup.mutate({
          record,
          appendedGroup,
        })
      }
    }
  }

  const deleteDocumentMutation = useMutation({
    mutationFn: async (recordsToDelete: CourseDocument[]) => {
      console.debug('Deleting records:', recordsToDelete)
      const deletePromises = recordsToDelete.map((record) =>
        axios.delete(`/api/UIUC-api/deleteDocument`, {
          params: {
            course_name: record.course_name,
            s3_path: record.s3_path,
            url: record.url,
          },
        }),
      )
      await Promise.all(deletePromises)
      console.debug('Deleted records')
    },
    onMutate: async (recordsToDelete) => {
      console.debug('in onMutate')
      await queryClient.cancelQueries({ queryKey: ['documents', course_name] })

      const previousDocuments = queryClient.getQueriesData<DocumentsPage>({
        queryKey: ['documents', course_name],
      })

      const previousDocumentGroups = queryClient.getQueryData([
        'documentGroups',
        course_name,
      ])

      queryClient.setQueriesData<DocumentsPage>(
        { queryKey: ['documents', course_name] },
        (old) => {
          if (!old?.final_docs) return old
          const final_docs = old.final_docs.filter(
            (doc) =>
              !recordsToDelete.find(
                (record) =>
                  (record.s3_path && record.s3_path === doc.s3_path) ||
                  (record.url && record.url === doc.url),
              ),
          )
          return {
            ...old,
            final_docs,
            total_count: Math.max(
              0,
              old.total_count - (old.final_docs.length - final_docs.length),
            ),
          }
        },
      )

      queryClient.setQueryData<DocumentGroup[]>(
        ['documentGroups', course_name],
        (old = []) => {
          return old.map((doc_group) => {
            const decrement = recordsToDelete.reduce((count, record) => {
              if (record.doc_groups?.includes(doc_group.name)) {
                return count + 1
              }
              return count
            }, 0)
            if (decrement === 0) return doc_group
            return {
              ...doc_group,
              doc_count: Math.max(0, (doc_group.doc_count || 0) - decrement),
            }
          })
        },
      )

      return { previousDocuments, previousDocumentGroups }
    },
    onError: (err, variables, context) => {
      console.debug('Error deleting documents:', err)
      for (const [key, data] of context?.previousDocuments ?? []) {
        queryClient.setQueryData(key, data)
      }

      if (context?.previousDocumentGroups) {
        queryClient.setQueryData(
          ['documentGroups', course_name],
          context.previousDocumentGroups,
        )
      }

      showToastOnFileDeleted(true)
    },
    onSuccess: () => {
      showToastOnFileDeleted()
    },
    onSettled: async () => {
      setShowDeleteButton(false)
      setSelectedCount(0)
      const sleep = (ms: number) =>
        new Promise((resolve) => setTimeout(resolve, ms))
      console.debug('sleeping for 500ms')
      await sleep(500)
      console.debug('Invalidating queries')
      queryClient.invalidateQueries({ queryKey: ['documents', course_name] })
      queryClient.invalidateQueries({
        queryKey: ['documentGroups', course_name],
      })
    },
  })

  if (isErrorDocuments) {
    showErrorToast('Failed to fetch documents', 'Error')

    return <ErrorStateForProjectFilesTable />
  }

  const showToastOnFileDeleted = (was_error = false) => {
    return showToast({
      autoClose: 5000,
      title: was_error ? 'Error deleting file' : 'Deleting file...',
      message: was_error
        ? `An error occurred while deleting the file. Please try again and we'd be so grateful if you email ${SUPPORT_EMAIL} to report this bug.`
        : 'The file is being deleted in the background.',
      type: was_error ? 'error' : 'success',
    })
  }

  const activeDocuments = tabValue === 'failed' ? failedDocuments : documents
  const records: CourseDocument[] = activeDocuments?.final_docs ?? []
  const totalRecords: number = activeDocuments?.total_count ?? 0
  const isLoading =
    isLoadingDocuments ||
    isLoadingFailedDocuments ||
    isLoadingDocumentGroups ||
    isDeletingDocuments ||
    appendToDocGroup.isPending ||
    removeFromDocGroup.isPending

  const allSelectableChecked =
    tabValue !== 'failed' &&
    records.length > 0 &&
    records.every((record) =>
      selectedRecords.some((selected) => isSameRecord(selected, record)),
    )
  const someSelected =
    tabValue !== 'failed' &&
    records.some((record) =>
      selectedRecords.some((selected) => isSameRecord(selected, record)),
    ) &&
    !allSelectableChecked

  const handleSelectedRecordsChange = (
    newSelectedRecords: CourseDocument[],
  ) => {
    if (newSelectedRecords.length > 0) {
      setSelectedRecords(newSelectedRecords)
      setShowDeleteButton(true)
      setSelectedCount(newSelectedRecords.length)
      console.debug('New selection:', newSelectedRecords)

      const commonDocGroups = newSelectedRecords.reduce(
        (commonGroups: string[], record) => {
          const recordGroups = record.doc_groups || []
          return commonGroups.filter((group) => recordGroups.includes(group))
        },
        newSelectedRecords[0]?.doc_groups || [],
      )

      setSelectedDocGroups(commonDocGroups)
    } else {
      setSelectedRecords([])
      setSelectedDocGroups([])
      setShowDeleteButton(false)
      setSelectedCount(0)
    }
  }

  const toggleRecordSelected = (record: CourseDocument, checked: boolean) => {
    const without = selectedRecords.filter(
      (selected) => !isSameRecord(selected, record),
    )
    const next = checked ? [...without, record] : without
    handleSelectedRecordsChange(next)
  }

  const documentGroupOptions = documentGroups
    ? documentGroups.map((doc_group) => ({
        value: doc_group.name || '',
        label: doc_group.name || '',
      }))
    : []

  const fileNameWidth = '20%'
  const urlWidth = '16%'
  const startingUrlWidth = '18%'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex-none">
        <div className="flex items-center justify-end">
          <div
            role="group"
            aria-label="Project files status"
            className="mr-auto flex items-center gap-1"
          >
            {(['success', 'failed'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={tabValue === value}
                onClick={() => handleTabChange(value)}
                className={toggleVariants({
                  active: tabValue === value,
                })}
              >
                {value === 'success' ? 'Success' : 'Failed'}
                {value === 'failed' && failedCount > 0 && (
                  <Badge
                    variant="destructive"
                    className="h-4 min-w-4 justify-center rounded-full px-1 text-[10px]"
                  >
                    {failedCount}
                  </Badge>
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    onClick={handleManualRefresh}
                    aria-label="Refresh documents table"
                    variant="ghost"
                    size="icon-lg"
                    disabled={isManualRefreshing}
                    className="text-(--foreground) transition-colors duration-300 hover:bg-(--dashboard-background-faded) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dashboard-button)"
                  />
                }
              >
                <IconRefresh
                  size={20}
                  aria-hidden="true"
                  className={isManualRefreshing ? 'animate-spin' : undefined}
                />
              </TooltipTrigger>
              <TooltipContent className="max-w-[260px] text-wrap">
                Table auto-refreshes every 5 minutes (and when you return to
                this tab). Click to refresh now.
              </TooltipContent>
            </Tooltip>
            {/* Export is hidden on purpose; it needs a follow-up issue. */}
            {tabValue !== 'failed' && selectedRecords.length > 0 && (
              <div className="w-full bg-transparent sm:w-auto">
                <div className="relative mb-2 flex w-full flex-col items-start gap-4 sm:flex-row sm:items-center">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="dashboard"
                          onClick={() => {
                            setShowMultiSelect(true)
                          }}
                          className={`mb-2 w-full bg-(--dashboard-button) px-4 py-2 text-xs text-(--dashboard-button-foreground) transition-colors duration-300 hover:bg-(--dashboard-button-hover) sm:mb-0 sm:w-auto sm:px-6 sm:py-3 ${montserrat_paragraph.variable} font-montserratParagraph border-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dashboard-button)`}
                        />
                      }
                    >
                      <span className="block sm:hidden">Add to Groups</span>
                      <span className="hidden sm:block">
                        Add Document to Groups
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      All selected documents will be added to the group
                    </TooltipContent>
                  </Tooltip>

                  {showMultiSelect && (
                    <div
                      ref={multiSelectRef}
                      className="absolute top-full right-0 z-10 mt-1 w-[250px]"
                    >
                      <DocGroupMultiSelect
                        data={documentGroupOptions}
                        aria-label="Filter by document group"
                        value={selectedDocGroups}
                        placeholder={
                          isLoadingDocumentGroups
                            ? 'Loading...'
                            : 'Select Group'
                        }
                        disabled={isLoadingDocumentGroups}
                        onChange={async (newSelectedGroupsFromDropdown) => {
                          const documentsQueryKey = ['documents', course_name]
                          const documentGroupsQueryKey = [
                            'documentGroups',
                            course_name,
                          ]

                          await queryClient.cancelQueries({
                            queryKey: documentsQueryKey,
                          })
                          await queryClient.cancelQueries({
                            queryKey: documentGroupsQueryKey,
                          })

                          const previousDocuments = queryClient.getQueriesData({
                            queryKey: documentsQueryKey,
                          })
                          const previousDocGroups = queryClient.getQueryData(
                            documentGroupsQueryKey,
                          )

                          queryClient.setQueriesData(
                            { queryKey: documentsQueryKey },
                            (oldData: any) => {
                              if (!oldData || !oldData.final_docs)
                                return oldData
                              return {
                                ...oldData,
                                final_docs: oldData.final_docs.map(
                                  (doc: CourseDocument) => {
                                    if (
                                      selectedRecords.some((sr) =>
                                        isSameRecord(sr, doc),
                                      )
                                    ) {
                                      let updatedDocGroups = [
                                        ...(doc.doc_groups || []),
                                      ]

                                      newSelectedGroupsFromDropdown.forEach(
                                        (groupToAdd) => {
                                          if (
                                            !updatedDocGroups.includes(
                                              groupToAdd,
                                            )
                                          ) {
                                            updatedDocGroups.push(groupToAdd)
                                          }
                                        },
                                      )

                                      const commonGroupsDeselected =
                                        selectedDocGroups.filter(
                                          (commonGroup) =>
                                            !newSelectedGroupsFromDropdown.includes(
                                              commonGroup,
                                            ),
                                        )
                                      updatedDocGroups =
                                        updatedDocGroups.filter(
                                          (group) =>
                                            !commonGroupsDeselected.includes(
                                              group,
                                            ),
                                        )

                                      return {
                                        ...doc,
                                        doc_groups: updatedDocGroups.sort(),
                                      }
                                    }
                                    return doc
                                  },
                                ),
                              }
                            },
                          )

                          queryClient.setQueryData(
                            documentGroupsQueryKey,
                            (oldGroups: DocumentGroup[] = []) => {
                              const newGroupsData = JSON.parse(
                                JSON.stringify(oldGroups),
                              )
                              newSelectedGroupsFromDropdown.forEach(
                                (groupName) => {
                                  if (
                                    !newGroupsData.some(
                                      (g: DocumentGroup) =>
                                        g.name === groupName,
                                    )
                                  ) {
                                    newGroupsData.push({
                                      name: groupName,
                                      doc_count: 0,
                                      id: Date.now(),
                                      enabled: true,
                                    })
                                  }
                                },
                              )
                              return newGroupsData
                            },
                          )

                          try {
                            await addDocumentsToDocGroups(
                              selectedRecords,
                              newSelectedGroupsFromDropdown,
                            )

                            const unselectedCommonGroups: string[] =
                              selectedDocGroups.filter(
                                (group) =>
                                  !newSelectedGroupsFromDropdown.includes(
                                    group,
                                  ),
                              )

                            for (const record of selectedRecords) {
                              for (const unselectedGroup of unselectedCommonGroups) {
                                await removeFromDocGroup.mutate({
                                  record,
                                  removedGroup: unselectedGroup,
                                })
                              }
                            }
                          } catch (error) {
                            console.error(
                              'Error updating document groups:',
                              error,
                            )
                            for (const [key, data] of previousDocuments) {
                              queryClient.setQueryData(key, data)
                            }
                            if (previousDocGroups)
                              queryClient.setQueryData(
                                documentGroupsQueryKey,
                                previousDocGroups,
                              )
                          } finally {
                            queryClient.invalidateQueries({
                              queryKey: documentsQueryKey,
                            })
                            queryClient.invalidateQueries({
                              queryKey: documentGroupsQueryKey,
                            })

                            setSelectedDocGroups(newSelectedGroupsFromDropdown)
                            setShowMultiSelect(false)
                            setSelectedRecords([])
                          }
                        }}
                      />
                    </div>
                  )}
                  {showDeleteButton && (
                    <Button
                      type="button"
                      disabled={!selectedCount}
                      onClick={() => {
                        if (selectedCount > 100) {
                          showToast({
                            title: 'Selection Limit Exceeded',
                            message:
                              'You have selected more than 100 documents. Please select less than or equal to 100 documents.',
                            type: 'error',
                            autoClose: 12000,
                          })
                        } else {
                          setRecordsToDelete(selectedRecords)
                          setModalOpened(true)
                        }
                      }}
                      className={`mb-2 w-full border-0 px-4 py-2 text-xs uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dashboard-button) sm:mb-0 sm:w-auto sm:px-6 sm:py-3 ${
                        selectedCount
                          ? 'bg-red-900 hover:bg-red-800'
                          : 'bg-transparent'
                      } transition-colors duration-300 ${
                        montserrat_paragraph.variable
                      } font-montserratParagraph`}
                    >
                      <IconTrash size={16} aria-hidden="true" />
                      <span className="block sm:hidden">
                        Delete {selectedCount}
                      </span>
                      <span className="hidden sm:block">
                        {selectedCount
                          ? `Delete ${
                              selectedCount === 1
                                ? '1 selected record'
                                : `${selectedCount} selected records`
                            }`
                          : 'Select records to delete'}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {Object.keys(activeAppliedFilters).length > 0 && (
        <div>
          <ProjectFilesFilterChips
            filters={activeAppliedFilters}
            onRemove={(key) => handleFilterChange(key, '')}
            onClearAll={clearFilters}
          />
        </div>
      )}

      {/* Main Table Container */}
      <div className="project_files_table flex flex-col gap-3">
        <div className="overflow-hidden">
          <Table
            aria-label="Project documents"
            className={`table-fixed ${TABLE_GRID_CLASSES}`}
          >
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {tabValue !== 'failed' && (
                  <TableHead className="w-10 px-2">
                    <Checkbox
                      aria-label="Select all documents on this page"
                      checked={allSelectableChecked}
                      indeterminate={someSelected}
                      onCheckedChange={(checked) =>
                        handleSelectedRecordsChange(checked ? records : [])
                      }
                    />
                  </TableHead>
                )}
                <TableHead
                  className="text-muted-foreground font-medium whitespace-normal"
                  style={{ width: fileNameWidth }}
                >
                  <div className="flex items-center gap-1">
                    <SortableColumnHeader
                      label="File Name"
                      accessor="readable_filename"
                      sortStatus={sortStatus}
                      onSortStatusChange={handleSortChange}
                    />
                    <FilterPopover
                      label="File Name"
                      placeholder="Search files..."
                      columnKey="readable_filename"
                      filters={filters}
                      onFilterChange={handleFilterChange}
                    />
                  </div>
                </TableHead>
                <TableHead
                  className="text-muted-foreground font-medium whitespace-normal"
                  style={{ width: urlWidth }}
                >
                  <div className="flex items-center gap-1">
                    <SortableColumnHeader
                      label="URL"
                      accessor="url"
                      sortStatus={sortStatus}
                      onSortStatusChange={handleSortChange}
                    />
                    <FilterPopover
                      label="URL"
                      placeholder="Search urls..."
                      columnKey="url"
                      filters={filters}
                      onFilterChange={handleFilterChange}
                    />
                  </div>
                </TableHead>
                <TableHead
                  className="text-muted-foreground font-medium whitespace-normal"
                  style={{ width: startingUrlWidth }}
                >
                  <div className="flex items-center gap-1">
                    <SortableColumnHeader
                      label="Starting URL of Web Scraping"
                      accessor="base_url"
                      sortStatus={sortStatus}
                      onSortStatusChange={handleSortChange}
                    />
                    <FilterPopover
                      label="Starting URL"
                      placeholder="Search urls..."
                      columnKey="base_url"
                      filters={filters}
                      onFilterChange={handleFilterChange}
                    />
                  </div>
                </TableHead>
                <TableHead
                  className="text-muted-foreground font-medium whitespace-normal"
                  style={{ width: 120 }}
                >
                  <SortableColumnHeader
                    label="Date Created"
                    accessor="created_at"
                    sortStatus={sortStatus}
                    onSortStatusChange={handleSortChange}
                  />
                </TableHead>
                {tabValue === 'failed' ? (
                  <TableHead
                    className="text-muted-foreground font-medium whitespace-normal"
                    style={{ width: 200 }}
                  >
                    Error
                  </TableHead>
                ) : (
                  <>
                    <TableHead className="text-muted-foreground w-[22%] font-medium whitespace-normal">
                      Document Groups
                    </TableHead>
                    <TableHead
                      className="text-muted-foreground font-medium whitespace-normal"
                      style={{ width: 90 }}
                    >
                      Actions
                    </TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && records.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={tabValue === 'failed' ? 5 : 7}
                    className="h-32 text-center"
                  >
                    <LoadingSpinner />
                  </TableCell>
                </TableRow>
              ) : records.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={tabValue === 'failed' ? 5 : 7}
                    className="h-32 text-center text-(--foreground-faded)"
                  >
                    No records
                  </TableCell>
                </TableRow>
              ) : (
                records.map((record, index) => {
                  const isSelected = selectedRecords.some((selected) =>
                    isSameRecord(selected, record),
                  )
                  return (
                    <TableRow
                      key={record.id ?? record.s3_path ?? record.url ?? index}
                      className={isSelected ? 'bg-muted' : undefined}
                    >
                      {tabValue !== 'failed' && (
                        <TableCell>
                          <Checkbox
                            aria-label={`Select document ${record.id ?? index + 1}`}
                            checked={isSelected}
                            onCheckedChange={(checked) =>
                              toggleRecordSelected(record, Boolean(checked))
                            }
                          />
                        </TableCell>
                      )}
                      <TableCell className="break-words whitespace-normal">
                        {record.readable_filename ?? ''}
                      </TableCell>
                      <TableCell
                        className="break-words whitespace-normal"
                        style={{ maxWidth: '14vw' }}
                      >
                        {record.url ?? ''}
                      </TableCell>
                      <TableCell className="break-words whitespace-normal">
                        {record.base_url ?? ''}
                      </TableCell>
                      <TableCell className="break-words whitespace-normal">
                        {record.created_at
                          ? new Date(record.created_at).toLocaleDateString(
                              'en-CA',
                            )
                          : ''}
                      </TableCell>
                      {tabValue === 'failed' ? (
                        <TableCell>
                          {(() => {
                            if (!textRefs.current[index]) {
                              textRefs.current[index] = createRef()
                            }
                            return (
                              <div>
                                <div
                                  ref={textRefs.current[index]}
                                  className="line-clamp-3 max-w-full text-sm"
                                >
                                  {(record as any).error}
                                </div>
                                {overflowStates[index] && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openModel(true, (record as any).error)
                                    }
                                    className="w-full rounded-md text-right text-sm text-(--link) hover:underline"
                                  >
                                    Read more
                                  </button>
                                )}
                              </div>
                            )
                          })()}
                        </TableCell>
                      ) : (
                        <>
                          <TableCell className="whitespace-normal">
                            <DocGroupMultiSelect
                              data={documentGroupOptions}
                              aria-label="Assign document groups"
                              value={record.doc_groups ?? []}
                              placeholder={
                                isLoadingDocumentGroups
                                  ? 'Loading...'
                                  : 'Select Group'
                              }
                              disabled={isLoadingDocumentGroups}
                              onChange={(newSelectedGroups) => {
                                handleDocumentGroupsChange(
                                  record,
                                  newSelectedGroups,
                                )
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label="View document"
                                className="text-muted-foreground hover:text-foreground"
                                onClick={async () => {
                                  let urlToOpen: string | null | undefined =
                                    record.url
                                  if (!record.url && record.s3_path) {
                                    urlToOpen = await fetchPresignedUrl(
                                      record.s3_path,
                                      course_name,
                                      undefined,
                                      record.readable_filename,
                                    )
                                  }
                                  if (urlToOpen) {
                                    window.open(urlToOpen, '_blank')
                                  }
                                }}
                              >
                                <IconEye size={16} aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Delete document"
                                className="text-muted-foreground hover:text-destructive"
                                onClick={() => {
                                  setRecordsToDelete([record])
                                  setModalOpened(true)
                                }}
                              >
                                <IconTrash size={16} aria-hidden="true" />
                              </Button>
                            </div>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
        <TablePaginationFooter
          page={page}
          totalRecords={totalRecords}
          recordsPerPage={PAGE_SIZE}
          onPageChange={setPage}
          filtered={Object.keys(activeAppliedFilters).length > 0}
        />

        <Dialog open={modalOpened} onOpenChange={setModalOpened}>
          <DialogContent className="bg-(--modal) text-(--modal-text)">
            <DialogHeader>
              <DialogTitle className="text-(--modal-text)">
                Please confirm your action
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-(--modal-text)">
              Are you sure you want to delete the selected records?
            </p>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="bg-(--background-faded) text-(--foreground) hover:bg-(--dashboard-button-hover) hover:text-(--dashboard-button-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dashboard-button)"
                onClick={() => setModalOpened(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="dashboard"
                onClick={async () => {
                  setModalOpened(false)
                  setIsDeletingDocuments(true)
                  console.debug('Deleting records:', recordsToDelete)
                  deleteDocumentMutation.mutate(recordsToDelete)
                  setRecordsToDelete([])
                  setSelectedRecords([])
                  setSelectedCount(0)
                  setShowDeleteButton(false)
                  const sleep = (ms: number) =>
                    new Promise((resolve) => setTimeout(resolve, ms))
                  console.debug('sleeping for 1s before refetching')
                  await sleep(1000)
                  refetchDocuments()
                  setIsDeletingDocuments(false)
                }}
              >
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={errorModalOpened} onOpenChange={setErrorModalOpened}>
          <DialogContent className="border-(--modal-border) bg-(--modal) text-(--modal-text) sm:max-w-xl">
            <DialogHeader className="border-b border-(--modal-border) pb-2">
              <DialogTitle className="text-(--modal-text)">
                Error Details
              </DialogTitle>
            </DialogHeader>
            <div className="flex items-center justify-center p-4">
              <pre
                className="w-full overflow-x-auto rounded-md bg-(--modal) p-0 text-sm text-(--modal-text)"
                style={{ whiteSpace: 'pre-wrap', lineHeight: '165%' }}
              >
                <div className="flex justify-end">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={copiedError ? 'Copied' : 'Copy'}
                          onClick={() => {
                            navigator.clipboard.writeText(currentError)
                            setCopiedError(true)
                            setTimeout(() => setCopiedError(false), 2000)
                          }}
                        />
                      }
                    >
                      {copiedError ? (
                        <IconCheck
                          size={16}
                          aria-hidden="true"
                          className="text-(--foreground)"
                        />
                      ) : (
                        <IconCopy
                          size={16}
                          aria-hidden="true"
                          className="text-(--foreground-faded)"
                        />
                      )}
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      {copiedError ? 'Copied' : 'Copy'}
                    </TooltipContent>
                  </Tooltip>
                </div>
                {currentError}
              </pre>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

function ErrorStateForProjectFilesTable() {
  return (
    <div className="flex h-[80vh] w-full flex-col rounded-lg border border-(--table-border)">
      <Table aria-label="Project documents" className={TABLE_GRID_CLASSES}>
        <TableHeader className="bg-(--table-header-background)">
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>URL</TableHead>
            <TableHead>Starting URL of Web Scraping</TableHead>
            <TableHead className="text-muted-foreground w-[22%] font-medium whitespace-normal">
              Document Groups
            </TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
      </Table>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
        <p className="text-center text-base text-(--foreground-faded)">
          Ah! We hit a wall when fetching your documents. The database must be
          on fire 🔥
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary
            external host not in the next/image remotePatterns allowlist */}
        <img
          src="https://assets.kastan.ai/this-is-fine.jpg"
          alt="No data found"
          className="max-w-[30vw] min-w-[300px] rounded-lg"
        />
        <p className="text-center text-base text-(--foreground-faded)">
          So.. please try again later.
        </p>
      </div>
    </div>
  )
}

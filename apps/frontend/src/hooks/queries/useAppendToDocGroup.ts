import { type QueryClient, useMutation } from '@tanstack/react-query'
import { useAuth } from 'react-oidc-context'
import {
  type CourseDocument,
  type DocumentGroup,
} from '~/types/courseMaterials'

type DocumentsPage = { final_docs: CourseDocument[]; total_count: number }

export function useAppendToDocGroup(
  course_name: string,
  queryClient: QueryClient,
) {
  // USAGE:
  // removeFromDocGroup (course_name) -mutate(f
  //
  // record, removedGroup,
  // })
  const auth = useAuth()
  const userId = auth.user?.profile.sub

  return useMutation({
    mutationFn: async ({
      record,
      appendedGroup,
    }: {
      record: CourseDocument
      appendedGroup: string
    }) => {
      const response = await fetch('/api/documentGroups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'appendDocGroup',
          courseName: course_name,
          doc: record,
          docGroup: appendedGroup,
          userId,
        }),
      })
      if (!response.ok) {
        throw new Error('Failed to append document group')
      }
      return response.json()
    },
    // Optimistically update the cache
    onMutate: async ({ record, appendedGroup }) => {
      await queryClient.cancelQueries({
        queryKey: ['documentGroups', course_name],
      })
      await queryClient.cancelQueries({ queryKey: ['documents', course_name] })
      const previousDocumentGroups = queryClient.getQueryData([
        'documentGroups',
        course_name,
      ])
      queryClient.setQueryData(
        ['documentGroups', course_name],
        (old: DocumentGroup[] | undefined) => {
          // Perform the optimistic update
          const updatedDocumentGroups = old?.map((docGroup) => {
            if (docGroup.name === appendedGroup) {
              return { ...docGroup, doc_count: (docGroup.doc_count || 0) + 1 }
            }
            return docGroup
          })
          return updatedDocumentGroups
        },
      )

      // Every cached page/filter/sort variant of the documents query, so the
      // chips change on the table the user is looking at right away.
      const previousDocuments = queryClient.getQueriesData<DocumentsPage>({
        queryKey: ['documents', course_name],
      })
      queryClient.setQueriesData<DocumentsPage>(
        { queryKey: ['documents', course_name] },
        (old) => {
          if (!old?.final_docs) return old
          return {
            ...old,
            final_docs: old.final_docs.map((doc) => {
              // Skip empty keys: crawled pages share s3_path '' and uploads share url null.
              if (
                (record.s3_path && doc.s3_path === record.s3_path) ||
                (record.url && doc.url === record.url)
              ) {
                return {
                  ...doc,
                  doc_groups: (doc.doc_groups || []).includes(appendedGroup)
                    ? doc.doc_groups
                    : [...(doc.doc_groups || []), appendedGroup],
                }
              }
              return doc
            }),
          }
        },
      )
      return { previousDocumentGroups, previousDocuments }
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(
        ['documentGroups', course_name],
        context?.previousDocumentGroups,
      )

      for (const [key, data] of context?.previousDocuments ?? []) {
        queryClient.setQueryData(key, data)
      }
    },
    onSettled: () => {
      // Refetch after mutation or error
      queryClient.invalidateQueries({
        queryKey: ['documentGroups', course_name],
      })
      queryClient.invalidateQueries({ queryKey: ['documents', course_name] })
    },
  })
}

import { type QueryClient, useMutation } from '@tanstack/react-query'
import { useAuth } from 'react-oidc-context'
import { type DocumentGroup } from '~/types/courseMaterials'

export function useCreateDocumentGroup(
  course_name: string,
  queryClient: QueryClient,
) {
  const auth = useAuth()
  const userId = auth.user?.profile.sub

  return useMutation({
    mutationFn: async ({ doc_group_name }: { doc_group_name: string }) => {
      const response = await fetch('/api/documentGroups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'createDocGroup',
          courseName: course_name,
          docGroup: doc_group_name,
          userId,
        }),
      })
      if (!response.ok) {
        // Surface the server's reason (409 duplicate, 403 access) to the UI.
        const body = (await response.json().catch(() => null)) as {
          error?: string
        } | null
        throw new Error(body?.error || 'Failed to create document group')
      }
      return response.json()
    },
    onMutate: async ({ doc_group_name }) => {
      await queryClient.cancelQueries({
        queryKey: ['documentGroups', course_name],
      })
      const previousDocumentGroups = queryClient.getQueryData<DocumentGroup[]>([
        'documentGroups',
        course_name,
      ])

      // A new group is empty; documents are added to it later.
      queryClient.setQueryData(
        ['documentGroups', course_name],
        (old: DocumentGroup[] | undefined) => [
          ...(old || []),
          {
            name: doc_group_name,
            enabled: true,
            doc_count: 0,
            course_name: course_name,
          },
        ],
      )

      return { previousDocumentGroups }
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(
        ['documentGroups', course_name],
        context?.previousDocumentGroups,
      )
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['documentGroups', course_name],
      })
    },
  })
}

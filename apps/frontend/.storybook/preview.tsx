import React from 'react'
import type { Preview } from '@storybook/nextjs-vite'
import { setupWorker } from 'msw/browser'
import { mswLoader } from 'msw-storybook-addon/csf3'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '~/contexts/ThemeContext'
import { MockAuthProvider } from '~/design-mode/MockAuthProvider'
import { handlers } from '~/design-mode/handlers'
import { setActivePersona, type PersonaId } from '~/design-mode/personas'
import '~/styles/globals.css'
import '~/styles/citation-tooltips.css'

// Same fixtures as `npm run design`. They are the worker's initial handlers,
// so they apply to every story. A story can override any endpoint with
// `parameters: { msw: { handlers: { name: [http.get(...)] } } }`.
const startWorker = async () => {
  const worker = setupWorker(...handlers)
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true })
  return worker
}

const preview: Preview = {
  loaders: [mswLoader(startWorker)],
  parameters: {
    layout: 'fullscreen',
    nextjs: { router: { pathname: '/', query: {} } },
    a11y: { test: 'todo' },
  },
  globalTypes: {
    persona: {
      description: 'Fake signed-in user',
      toolbar: {
        title: 'User',
        icon: 'user',
        items: [
          { value: 'owner', title: 'Chatbot owner' },
          { value: 'admin', title: 'Platform super admin' },
          { value: 'student', title: 'Signed-in student' },
          { value: 'anon', title: 'Signed out' },
        ],
        dynamicTitle: true,
      },
    },
    theme: {
      description: 'Color theme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { persona: 'owner', theme: 'light' },
  decorators: [
    (Story, context) => {
      setActivePersona(context.globals.persona as PersonaId)
      // ThemeProvider reads the saved theme when it mounts.
      window.localStorage.setItem('theme', context.globals.theme as string)
      // A fresh client per story, so one story's cached data never leaks into another.
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })
      return (
        <MockAuthProvider
          key={`${context.globals.persona}-${context.globals.theme}`}
        >
          <QueryClientProvider client={queryClient}>
            <ThemeProvider>
              <Story />
            </ThemeProvider>
          </QueryClientProvider>
        </MockAuthProvider>
      )
    },
  ],
}

export default preview

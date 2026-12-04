import { setupWorker } from 'msw/browser'
import { handlers } from './handlers/index'

export async function startDesignModeWorker() {
  const worker = setupWorker(...handlers)
  await worker.start({
    quiet: true,
    // Only API calls matter. Pages, scripts and images pass through untouched.
    onUnhandledRequest(request, print) {
      const { pathname } = new URL(request.url)
      if (pathname.startsWith('/api/')) print.warning()
    },
  })
  console.info(
    '[design mode] API calls are served from src/design-mode/fixtures. Switch user with ?persona=owner|admin|student|anon',
  )
}

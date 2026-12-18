// Server-side PostHog client for API routes and server utilities.
//
// posthog-js is the browser SDK: it is only initialised in _app.tsx, so a
// capture from Node is silently dropped. Server code captures through this
// module instead, which uses posthog-node.
//
// Reads POSTHOG_API_KEY and POSTHOG_HOST at runtime. Each one that is empty
// (or, for the key, the template placeholder `not_a_key`) falls back to the
// NEXT_PUBLIC_POSTHOG_* value the browser uses. With no key or no host after
// that, every call is a no-op.
//
// Server-only by convention, but safe to bundle: shared modules such as
// streamProcessing.ts reach the browser graph, so next.config.mjs stubs
// posthog-node there and the client is only built when PostHog is a real class.
//
// Each event is sent as soon as it is captured (flushAt 1), so nothing is left
// in a queue when a handler returns.
import { PostHog } from 'posthog-node'
import { getLogger } from './log'

const log = getLogger('posthog')

const PLACEHOLDER_KEY = 'not_a_key'

// undefined: not built yet. null: disabled.
let client: PostHog | null | undefined

// The first value that is set and is not the placeholder.
function firstSet(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim()
    if (trimmed && trimmed !== PLACEHOLDER_KEY) return trimmed
  }
  return ''
}

function readConfig(): { apiKey: string; host: string } | null {
  const apiKey = firstSet(
    process.env.POSTHOG_API_KEY,
    process.env.NEXT_PUBLIC_POSTHOG_KEY,
  )
  const host = firstSet(
    process.env.POSTHOG_HOST,
    process.env.NEXT_PUBLIC_POSTHOG_HOST,
  )
  if (!apiKey || !host) return null
  return { apiKey, host }
}

function getClient(): PostHog | null {
  if (client !== undefined) return client
  const config = readConfig()
  if (!config || typeof PostHog !== 'function') {
    client = null
    return client
  }
  client = new PostHog(config.apiKey, {
    host: config.host,
    flushAt: 1,
    flushInterval: 0,
  })
  client.on('error', (err: unknown) => {
    log.warn('could not send events to PostHog', undefined, err)
  })
  return client
}

type HeaderBag = Record<string, string | string[] | undefined>

/**
 * The distinct id for a server event: the signed-in user's email when there
 * is one, otherwise the browser's anonymous PostHog id from `x-posthog-id`.
 * Returns undefined when neither is known.
 */
export function posthogDistinctId(
  userEmail?: string | null,
  headers?: HeaderBag,
): string | undefined {
  if (userEmail && userEmail.trim() !== '') return userEmail
  const header = headers?.['x-posthog-id']
  const anonymousId = Array.isArray(header) ? header[0] : header
  if (anonymousId && anonymousId.trim() !== '') return anonymousId
  return undefined
}

/**
 * Capture one server-side event. Never throws. An event with no distinct id is
 * sent as `anonymous` without a person profile, so unrelated callers are not
 * merged into one person.
 */
export function captureServerEvent(
  event: string,
  distinctId: string | null | undefined,
  properties: Record<string, unknown> = {},
): void {
  const posthog = getClient()
  if (!posthog) return
  try {
    posthog.capture({
      event,
      distinctId: distinctId || 'anonymous',
      properties: distinctId
        ? properties
        : { ...properties, $process_person_profile: false },
    })
  } catch (err) {
    log.warn('could not capture a PostHog event', { event }, err)
  }
}

/** Forget the cached client. For tests. */
export function resetServerPostHogForTests(): void {
  client = undefined
}

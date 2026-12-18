/* @vitest-environment node */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const hoisted = vi.hoisted(() => ({
  constructed: [] as Array<{ apiKey: string; options: any }>,
  capture: vi.fn(),
  on: vi.fn(),
}))

vi.mock('posthog-node', () => ({
  PostHog: class {
    constructor(apiKey: string, options: any) {
      hoisted.constructed.push({ apiKey, options })
    }
    capture = hoisted.capture
    on = hoisted.on
  },
}))

import {
  captureServerEvent,
  posthogDistinctId,
  resetServerPostHogForTests,
} from '../posthog'

const ENV_KEYS = [
  'POSTHOG_API_KEY',
  'POSTHOG_HOST',
  'NEXT_PUBLIC_POSTHOG_KEY',
  'NEXT_PUBLIC_POSTHOG_HOST',
]

beforeEach(() => {
  for (const key of ENV_KEYS) vi.stubEnv(key, '')
  hoisted.constructed.length = 0
  hoisted.capture.mockReset()
  resetServerPostHogForTests()
})

afterEach(() => {
  vi.unstubAllEnvs()
  resetServerPostHogForTests()
})

describe('captureServerEvent', () => {
  it('is a no-op when PostHog is not configured', () => {
    captureServerEvent('stream_api_error', 'u@example.com', { status: 500 })
    expect(hoisted.constructed).toHaveLength(0)
    expect(hoisted.capture).not.toHaveBeenCalled()
  })

  it('is a no-op with the template placeholder key', () => {
    vi.stubEnv('POSTHOG_API_KEY', 'not_a_key')
    vi.stubEnv('POSTHOG_HOST', 'https://posthog.example.com')
    captureServerEvent('stream_api_error', 'u@example.com')
    expect(hoisted.capture).not.toHaveBeenCalled()
  })

  it('is a no-op when the host is missing', () => {
    vi.stubEnv('POSTHOG_API_KEY', 'phc_test')
    captureServerEvent('stream_api_error', 'u@example.com')
    expect(hoisted.capture).not.toHaveBeenCalled()
  })

  it('sends the event with the distinct id and sends it at once', () => {
    vi.stubEnv('POSTHOG_API_KEY', 'phc_test')
    vi.stubEnv('POSTHOG_HOST', 'https://posthog.example.com')

    captureServerEvent('stream_api_error', 'u@example.com', { status: 500 })

    expect(hoisted.constructed).toEqual([
      {
        apiKey: 'phc_test',
        options: expect.objectContaining({
          host: 'https://posthog.example.com',
          flushAt: 1,
        }),
      },
    ])
    expect(hoisted.capture).toHaveBeenCalledWith({
      event: 'stream_api_error',
      distinctId: 'u@example.com',
      properties: { status: 500 },
    })
  })

  it('falls back to the NEXT_PUBLIC_POSTHOG_* values', () => {
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_public')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_HOST', 'https://posthog.example.com')
    captureServerEvent('api_key_deleted', 'u@example.com')
    expect(hoisted.constructed[0]?.apiKey).toBe('phc_public')
    expect(hoisted.capture).toHaveBeenCalledTimes(1)
  })

  it('treats the placeholder key as unset and falls back', () => {
    // What Compose passes on the full stack with the default .env.template.
    vi.stubEnv('POSTHOG_API_KEY', 'not_a_key')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_public')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_HOST', 'https://posthog.example.com')
    captureServerEvent('api_key_deleted', 'u@example.com')
    expect(hoisted.constructed[0]?.apiKey).toBe('phc_public')
    expect(hoisted.capture).toHaveBeenCalledTimes(1)
  })

  it('sends an event with no distinct id as anonymous without a person profile', () => {
    vi.stubEnv('POSTHOG_API_KEY', 'phc_test')
    vi.stubEnv('POSTHOG_HOST', 'https://posthog.example.com')
    captureServerEvent('stream_api_invalid_method', undefined, {
      method: 'GET',
    })
    expect(hoisted.capture).toHaveBeenCalledWith({
      event: 'stream_api_invalid_method',
      distinctId: 'anonymous',
      properties: { method: 'GET', $process_person_profile: false },
    })
  })

  it('logs a warning when the SDK reports a send error', () => {
    vi.stubEnv('POSTHOG_API_KEY', 'phc_test')
    vi.stubEnv('POSTHOG_HOST', 'https://posthog.example.com')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    captureServerEvent('x', 'u@example.com')

    const [event, listener] = hoisted.on.mock.calls[0] ?? []
    expect(event).toBe('error')
    listener(new Error('network down'))
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('could not send events to PostHog'),
    )
  })

  it('does not throw when the SDK throws', () => {
    vi.stubEnv('POSTHOG_API_KEY', 'phc_test')
    vi.stubEnv('POSTHOG_HOST', 'https://posthog.example.com')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    hoisted.capture.mockImplementation(() => {
      throw new Error('boom')
    })
    expect(() => captureServerEvent('x', 'u@example.com')).not.toThrow()
  })
})

describe('posthogDistinctId', () => {
  it('prefers the user email', () => {
    expect(posthogDistinctId('u@example.com', { 'x-posthog-id': 'ph_1' })).toBe(
      'u@example.com',
    )
  })

  it('falls back to the x-posthog-id header', () => {
    expect(posthogDistinctId(undefined, { 'x-posthog-id': 'ph_1' })).toBe(
      'ph_1',
    )
    expect(posthogDistinctId('', { 'x-posthog-id': ['ph_2'] })).toBe('ph_2')
  })

  it('never uses the client IP', () => {
    expect(
      posthogDistinctId(null, { 'x-forwarded-for': '203.0.113.7' }),
    ).toBeUndefined()
  })
})

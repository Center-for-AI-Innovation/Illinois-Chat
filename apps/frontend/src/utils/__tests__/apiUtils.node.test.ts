/* @vitest-environment node */

import { describe, expect, it, vi } from 'vitest'
import { getBaseUrl } from '../apiUtils'

describe('getBaseUrl (node)', () => {
  it('falls back to localhost with PORT', () => {
    vi.stubEnv('PORT', '4321')
    expect(getBaseUrl()).toBe('http://localhost:4321')
  })

  it('defaults to port 3000 when PORT is unset', () => {
    vi.stubEnv('PORT', undefined)
    expect(getBaseUrl()).toBe('http://localhost:3000')
  })
})

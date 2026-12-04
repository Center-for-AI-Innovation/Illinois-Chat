import { describe, expect, it } from 'vitest'

import { toSafePreviewUrl } from '../web-preview'

describe('toSafePreviewUrl', () => {
  it('passes web addresses on', () => {
    expect(toSafePreviewUrl('https://example.com/a?b=1')).toBe(
      'https://example.com/a?b=1',
    )
    expect(toSafePreviewUrl('http://localhost:3000/')).toBe(
      'http://localhost:3000/',
    )
  })

  it('drops addresses that would run code or are not addresses', () => {
    expect(toSafePreviewUrl('javascript:alert(1)')).toBeUndefined()
    expect(toSafePreviewUrl('data:text/html,<script></script>')).toBeUndefined()
    expect(toSafePreviewUrl('not a url')).toBeUndefined()
    expect(toSafePreviewUrl('')).toBeUndefined()
    expect(toSafePreviewUrl(undefined)).toBeUndefined()
  })
})

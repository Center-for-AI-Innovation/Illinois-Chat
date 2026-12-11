import { afterEach, describe, expect, it, vi } from 'vitest'

async function load(value?: string) {
  vi.resetModules()
  if (value === undefined)
    vi.stubEnv('NEXT_PUBLIC_RESTRICTED_EMAIL_DOMAINS', '')
  else vi.stubEnv('NEXT_PUBLIC_RESTRICTED_EMAIL_DOMAINS', value)
  return import('../emailDomains')
}

afterEach(() => vi.unstubAllEnvs())

describe('emailDomains', () => {
  it('allows every domain when unset or empty', async () => {
    const m = await load()
    expect(m.allowedEmailDomains).toEqual([])
    expect(m.isAllowedEmailDomain('a@anything.com')).toBe(true)
    expect((await load('  , ')).isAllowedEmailDomain('a@x.org')).toBe(true)
  })

  it('matches case-insensitively', async () => {
    const m = await load('Illinois.EDU')
    expect(m.isAllowedEmailDomain('A@illinois.edu')).toBe(true)
    expect(m.isAllowedEmailDomain('a@ILLINOIS.EDU')).toBe(true)
  })

  it('supports several domains', async () => {
    const m = await load('illinois.edu, uillinois.edu')
    expect(m.allowedEmailDomains).toEqual(['illinois.edu', 'uillinois.edu'])
    expect(m.isAllowedEmailDomain('a@uillinois.edu')).toBe(true)
    expect(m.isAllowedEmailDomain('a@gmail.com')).toBe(false)
  })

  it('rejects subdomains and lookalikes', async () => {
    const m = await load('illinois.edu')
    expect(m.isAllowedEmailDomain('a@cs.illinois.edu')).toBe(false)
    expect(m.isAllowedEmailDomain('a@notillinois.edu')).toBe(false)
    expect(m.isAllowedEmailDomain('a@illinois.edu.evil.com')).toBe(false)
    expect(m.isAllowedEmailDomain('no-at-sign')).toBe(false)
  })
})

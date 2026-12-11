// Allowlist of email domains that can be added on the admin Access and Sharing
// page. NEXT_PUBLIC_RESTRICTED_EMAIL_DOMAINS is inlined into the client bundle
// at build time. Comma-separated, case-insensitive, exact match: "illinois.edu"
// does not allow "cs.illinois.edu". Empty or unset allows every domain.
// Enforced in the UI of that page only, not by the API.

function parseDomains(raw?: string): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean)
}

export const allowedEmailDomains: string[] = Array.from(
  new Set(parseDomains(process.env.NEXT_PUBLIC_RESTRICTED_EMAIL_DOMAINS)),
)

export function isAllowedEmailDomain(
  email: string,
  domains: readonly string[] = allowedEmailDomains,
): boolean {
  if (domains.length === 0) return true
  const at = email.lastIndexOf('@')
  if (at < 0) return false
  return domains.includes(
    email
      .slice(at + 1)
      .trim()
      .toLowerCase(),
  )
}

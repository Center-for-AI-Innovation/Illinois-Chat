/**
 * One-time cleanup: remove super-admin emails from every project's stored
 * `course_admins`.
 *
 * Super admins used to be written into each project's `course_admins` when it
 * was created or saved with an empty admin list. Their access now comes from a
 * live allowlist check, so those stored entries are stale: they keep granting
 * admin rights to people who were removed from the allowlist. Create and
 * update no longer write them, so this cleanup sticks.
 *
 * Reads every project from the Redis `course_metadatas` hash (source of truth)
 * and writes changes through `writeCourseMetadata`, so Postgres and Redis stay
 * in sync. Each write is a compare-and-set against the value just read, so an
 * edit made while the script runs is never overwritten; that project is
 * reported as a conflict and can be picked up by re-running.
 *
 * Safety:
 *   - Dry run by default. Nothing is written without `--apply`.
 *   - A project with no owner whose admins would all be removed is skipped and
 *     reported, never emptied.
 *   - Only `course_admins` changes. The owner and the approved emails list are
 *     left alone.
 *   - Idempotent: re-running after a successful apply changes nothing.
 *
 * Emails to strip (case-insensitive; combine as needed, at least one source
 * required). Pass current AND former super admins:
 *   --emails a@x.edu,b@x.edu    comma-separated list
 *   --emails-file path.txt      one per line or comma-separated; `#` comments
 *   --include-env               add SUPER_ADMIN_EMAILS / NEXT_PUBLIC_SUPER_ADMIN_EMAILS
 *
 * Other flags:
 *   --apply                     write the changes (default is a dry run)
 *   --course <name>             limit to one project (repeatable)
 *
 * Usage (from apps/frontend, with the target environment's .env loaded):
 *   npx tsx scripts/removeSuperAdminsFromCourseAdmins.ts --emails-file admins.txt --include-env
 *   npx tsx scripts/removeSuperAdminsFromCourseAdmins.ts --emails-file admins.txt --include-env --apply
 *
 * Exit code is 1 if any write failed or any stored value could not be parsed.
 */
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { ensureRedisConnected } from '../src/utils/redisClient'
import {
  REDIS_HASH,
  writeCourseMetadata,
} from '../src/utils/courseMetadataStore'
import {
  normalizeEmailList,
  parseEmailListText,
  planCourseAdminCleanup,
} from '../src/utils/superAdminCourseAdminCleanup'
import { superAdmins } from '../src/utils/superAdmins'
import type { CourseMetadata } from '../src/types/courseMetadata'

interface Args {
  apply: boolean
  emails: string[]
  courses: string[]
}

function usageAndExit(message: string): never {
  console.error(`Error: ${message}\n`)
  console.error(
    'Usage: npx tsx scripts/removeSuperAdminsFromCourseAdmins.ts ' +
      '[--emails a,b] [--emails-file path] [--include-env] [--course name] [--apply]',
  )
  process.exit(2)
}

function parseArgs(argv: string[]): Args {
  let apply = false
  const emails: string[] = []
  const courses: string[] = []

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const next = () => {
      const value = argv[++i]
      if (value === undefined || value.startsWith('--')) {
        usageAndExit(`${arg} needs a value`)
      }
      return value
    }
    switch (arg) {
      case '--apply':
        apply = true
        break
      case '--dry-run':
        break
      case '--emails':
        emails.push(...parseEmailListText(next()))
        break
      case '--emails-file':
        emails.push(...parseEmailListText(readFileSync(next(), 'utf8')))
        break
      case '--include-env':
        emails.push(...superAdmins)
        break
      case '--course':
        courses.push(next())
        break
      default:
        usageAndExit(`unknown argument ${arg}`)
    }
  }

  const normalized = normalizeEmailList(emails)
  if (normalized.length === 0) {
    usageAndExit(
      'no emails to strip; pass --emails, --emails-file, or --include-env',
    )
  }
  return { apply, emails: normalized, courses }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const strip = new Set(args.emails)

  console.log(
    `Removing super-admin emails from course_admins${args.apply ? '' : ' (DRY RUN, no writes; pass --apply to write)'}`,
  )
  console.log(`Emails to strip (${args.emails.length}):`)
  for (const email of args.emails) console.log(`  - ${email}`)

  const redis = await ensureRedisConnected()
  const all = (await redis.hGetAll(REDIS_HASH)) ?? {}
  let entries = Object.entries(all)
  if (args.courses.length > 0) {
    const wanted = new Set(args.courses)
    const missing = args.courses.filter((c) => !(c in all))
    for (const c of missing) console.log(`\nWarning: project ${c} not found`)
    entries = entries.filter(([name]) => wanted.has(name))
  }
  entries.sort(([a], [b]) => a.localeCompare(b))
  console.log(`\nScanning ${entries.length} projects in "${REDIS_HASH}"\n`)

  let unchanged = 0
  let updated = 0
  const skipped: string[] = []
  const invalid: { courseName: string; reason: string }[] = []
  const failed: { courseName: string; error: string }[] = []

  for (const [courseName, rawValue] of entries) {
    let parsed: unknown
    try {
      parsed = JSON.parse(rawValue)
    } catch (err) {
      invalid.push({ courseName, reason: `JSON parse failed: ${String(err)}` })
      continue
    }

    const plan = planCourseAdminCleanup(courseName, parsed, strip)
    switch (plan.status) {
      case 'unchanged':
        unchanged += 1
        continue
      case 'invalid':
        invalid.push({ courseName, reason: plan.reason })
        continue
      case 'skip-no-remaining-admin':
        skipped.push(courseName)
        console.log(
          `SKIP   ${courseName}: no owner, and removing ${plan.removed.join(', ')} would leave no admin`,
        )
        continue
      case 'update':
        break
    }

    const ownerNote = plan.ownerIsStrippedEmail
      ? ' (note: owner is also a listed super admin; ownership unchanged)'
      : ''
    console.log(
      `${args.apply ? 'UPDATE' : 'WOULD '} ${courseName}: remove ${plan.removed.join(', ')}; ` +
        `admins [${plan.before.join(', ')}] -> [${plan.after.join(', ')}]${ownerNote}`,
    )

    if (!args.apply) {
      updated += 1
      continue
    }

    try {
      const next = {
        ...(parsed as CourseMetadata),
        course_admins: plan.after,
      }
      await writeCourseMetadata(courseName, next, {
        expectedPriorRedisValue: rawValue,
      })
      updated += 1
    } catch (err) {
      failed.push({
        courseName,
        error: err instanceof Error ? err.message : String(err),
      })
      console.log(`FAILED ${courseName}`)
    }
  }

  console.log('\nSummary')
  console.log(`  Scanned:              ${entries.length}`)
  console.log(`  Unchanged:            ${unchanged}`)
  console.log(
    `  ${args.apply ? 'Updated:              ' : 'Would update:         '}${updated}`,
  )
  console.log(`  Skipped (no admin):   ${skipped.length}`)
  console.log(`  Invalid metadata:     ${invalid.length}`)
  if (args.apply) console.log(`  Failed:               ${failed.length}`)

  if (skipped.length > 0) {
    console.log(
      '\nProjects left as they are because they would have no owner or admin (assign an owner by hand):',
    )
    for (const name of skipped) console.log(`  - ${name}`)
  }
  if (invalid.length > 0) {
    console.log('\nProjects with metadata that could not be read:')
    for (const i of invalid) console.log(`  - ${i.courseName}: ${i.reason}`)
  }
  if (failed.length > 0) {
    console.log('\nWrite failures (safe to re-run):')
    for (const f of failed) console.log(`  - ${f.courseName}: ${f.error}`)
  }

  process.exit(failed.length > 0 || invalid.length > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error('Cleanup crashed:', err)
  process.exit(1)
})

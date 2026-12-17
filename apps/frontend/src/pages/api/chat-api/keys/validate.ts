// src/pages/api/chat-api/keys/validate.ts
import { AuthContextProps } from 'react-oidc-context'
import { db, apiKeys, client } from '~/db/dbClient'
import { keycloakUsers } from '~/db/schema'
import { eq, and, sql } from 'drizzle-orm'
import type { NextApiRequest, NextApiResponse } from 'next'
import { NextRequest, NextResponse } from 'next/server'
import { getLogger } from '~/utils/server/log'
import { captureServerEvent } from '~/utils/server/posthog'
import { runPagesRoute } from '~/utils/server/routeContext'

const log = getLogger('api.keys.validate')

/**
 * Validates the provided API key and retrieves the associated user data.
 *
 * @param {string} apiKey - The API key to validate.
 * @returns An object containing a boolean indicating if the API key is valid,
 *          and the user object if the key is valid.
 */
export async function validateApiKeyAndRetrieveData(apiKey: string) {
  let authContext: AuthContextProps = {
    isAuthenticated: false,
    user: null,
    isLoading: false,
    error: undefined,
  } as AuthContextProps
  // Attempt to retrieve the email associated with the API key from the database
  const data = await db
    .select({ email: apiKeys.email })
    .from(apiKeys)
    .where(and(eq(apiKeys.key, apiKey), eq(apiKeys.is_active, true)))

  // Determine if the API key is valid based on the absence of errors and presence of data.
  const isValidApiKey = data.length > 0
  if (!isValidApiKey) {
    return { isValidApiKey, authContext }
  }

  log.debug('API key is valid; looking up its user')
  try {
    const email = data[0]?.email
    if (!email) {
      throw new Error('Email not found')
    }

    // Get user data from email from keycloak
    let keycloakDB: any = null
    let userData: any = null
    if (
      process.env.NEXT_PUBLIC_USE_ILLINOIS_CHAT_CONFIG?.toLowerCase() === 'true'
    ) {
      log.debug(
        'reading the API key user from keycloakDB (Illinois Chat config)',
      )
      const mod = await import('~/db/dbClient')
      keycloakDB = mod.keycloakDB
      const rows = await keycloakDB
        .select()
        .from(keycloakUsers)
        .where(eq(keycloakUsers.email, email))
        .limit(1)
      userData = rows.length > 0 ? rows[0] : null
    } else {
      log.debug(
        'reading the API key user from keycloak.user_entity (UIUC config)',
      )
      // raw SQL to avoid schema issues
      const result = await client`
        SELECT *
        FROM keycloak.user_entity
        WHERE email = ${email}
        LIMIT 1
      `
      userData = result.length > 0 ? result[0] : null
    }

    if (!userData) {
      throw new Error('User not found')
    }

    // Construct auth context
    authContext = {
      isAuthenticated: true,
      user: {
        profile: {
          sub: String(userData.id),
          email: String(userData.email),
        },
      },
    } as AuthContextProps

    // Update API key usage count
    await db
      .update(apiKeys)
      .set({
        usage_count: sql`${apiKeys.usage_count}
        + 1`,
      })
      .where(eq(apiKeys.key, apiKey))

    captureServerEvent('api_key_validated', email)

    return { isValidApiKey, authContext }
  } catch (userError) {
    // The caller logs the ERROR with the stack; this line names the step.
    log.warn('could not load the user for a valid API key')
    captureServerEvent('api_key_validation_failed', data[0]?.email, {
      error: (userError as Error).message,
    })
    throw userError
  }
}

/**
 * API route handler to validate an API key and return the associated user object.
 *
 * @param {NextRequest} req - The incoming HTTP request.
 */
export async function handler(req: NextRequest) {
  try {
    // Extract the API key and course name from the request body.
    const body = (await req.json().catch(() => null)) as {
      api_key?: unknown
    } | null
    const api_key = body && typeof body === 'object' ? body.api_key : undefined
    if (typeof api_key !== 'string' || !api_key) {
      // A caller mistake, not a server error: no ERROR line for it.
      return NextResponse.json(
        { error: 'api_key is required' },
        { status: 400 },
      )
    }

    const { isValidApiKey, authContext } =
      await validateApiKeyAndRetrieveData(api_key)

    if (!isValidApiKey) {
      // Respond with a 403 Forbidden status if the API key is invalid.
      return NextResponse.json({ error: 'Invalid API key' }, { status: 403 })
    }

    // Respond with the user object if the API key is valid.
    return NextResponse.json({ authContext }, { status: 200 })
  } catch (error) {
    // Respond with a 500 Internal Server Error status if an exception occurs.
    log.error('API key validation failed', undefined, error)
    return NextResponse.json(
      { error: 'An error occurred while validating the API key' },
      { status: 500 },
    )
  }
}

// Next calls this file as a Pages route, so open the request context with the
// Pages wrapper: the lines carry rid= and path= and X-Request-ID is set.
// A Pages request has a parsed body and no json(), and the handler's
// NextResponse is not sent on its own, so adapt both ways here.
export default async function validateRoute(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  return runPagesRoute(req, res, async () => {
    const response = await handler({
      json: async () => req.body,
    } as unknown as NextRequest)
    res.status(response.status).json(await response.json())
  })
}

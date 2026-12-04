import React, { useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AuthContextProps } from 'react-oidc-context'
import type { User } from 'oidc-client-ts'
import {
  getActivePersona,
  PERSONAS,
  setActivePersona,
  type Persona,
} from './personas'

function makeUser(persona: Persona): User | null {
  if (!persona.email) return null
  const [given_name, family_name] = persona.name.split(' ')
  const nowSeconds = Math.floor(Date.now() / 1000)
  return {
    access_token: `design-mode-token-${persona.id}`,
    id_token: `design-mode-id-token-${persona.id}`,
    token_type: 'Bearer',
    scope: 'openid profile email',
    expires_at: nowSeconds + 60 * 60 * 24,
    expires_in: 60 * 60 * 24,
    expired: false,
    scopes: ['openid', 'profile', 'email'],
    state: undefined,
    session_state: null,
    profile: {
      sub: `design-mode-${persona.id}`,
      iss: 'design-mode',
      aud: 'uiucchat',
      exp: nowSeconds + 60 * 60 * 24,
      iat: nowSeconds,
      email: persona.email,
      email_verified: true,
      name: persona.name,
      given_name,
      family_name,
      preferred_username: persona.email.split('@')[0],
    },
    toStorageString: () => '',
  } as unknown as User
}

/**
 * Stands in for KeycloakProvider in design mode. It fills react-oidc-context's
 * own AuthContext, so every `useAuth()` call in the app works unchanged.
 * Sign in / sign out switch between the owner and signed-out personas.
 */
export function MockAuthProvider({ children }: { children: ReactNode }) {
  const [persona, setPersona] = useState<Persona>(() => getActivePersona())

  const value = useMemo<AuthContextProps>(() => {
    const user = makeUser(persona)
    const switchTo = (next: Persona) => {
      setActivePersona(next.id)
      setPersona(next)
      return Promise.resolve()
    }
    const signIn = () =>
      switchTo(persona.email ? persona : PERSONAS.owner) as Promise<never>
    const signOut = () => switchTo(PERSONAS.anon)
    const noop = () => Promise.resolve()
    const noopUser = () => Promise.resolve(user)

    return {
      user,
      isLoading: false,
      isAuthenticated: user !== null,
      activeNavigator: undefined,
      error: undefined,
      settings: {} as AuthContextProps['settings'],
      events: {
        addUserLoaded: () => () => undefined,
        addUserUnloaded: () => () => undefined,
        addUserSignedIn: () => () => undefined,
        addUserSignedOut: () => () => undefined,
        addAccessTokenExpiring: () => () => undefined,
        addAccessTokenExpired: () => () => undefined,
        addSilentRenewError: () => () => undefined,
        addUserSessionChanged: () => () => undefined,
        removeUserLoaded: () => undefined,
        removeUserUnloaded: () => undefined,
        removeUserSignedIn: () => undefined,
        removeUserSignedOut: () => undefined,
        removeAccessTokenExpiring: () => undefined,
        removeAccessTokenExpired: () => undefined,
        removeSilentRenewError: () => undefined,
        removeUserSessionChanged: () => undefined,
      } as unknown as AuthContextProps['events'],
      clearStaleState: noop,
      removeUser: signOut,
      signinPopup: signIn as unknown as AuthContextProps['signinPopup'],
      signinSilent: noopUser as AuthContextProps['signinSilent'],
      signinRedirect: signIn as unknown as AuthContextProps['signinRedirect'],
      signinResourceOwnerCredentials:
        noopUser as unknown as AuthContextProps['signinResourceOwnerCredentials'],
      signoutRedirect: signOut,
      signoutPopup: signOut,
      signoutSilent: signOut,
      querySessionStatus: () => Promise.resolve(null),
      revokeTokens: noop,
      startSilentRenew: () => undefined,
      stopSilentRenew: () => undefined,
    }
  }, [persona])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

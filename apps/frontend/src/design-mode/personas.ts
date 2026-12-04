/**
 * Fake users for design mode. Pick one with `?persona=<id>` in the URL; the
 * choice is remembered in localStorage until you pick another.
 */
export type PersonaId = 'owner' | 'admin' | 'student' | 'anon'

export interface Persona {
  id: PersonaId
  label: string
  /** null means signed out. */
  email: string | null
  name: string
  isSuperAdmin: boolean
}

export const PERSONAS: Record<PersonaId, Persona> = {
  owner: {
    id: 'owner',
    label: 'Chatbot owner',
    email: 'owner@illinois.edu',
    name: 'Olivia Owner',
    isSuperAdmin: false,
  },
  admin: {
    id: 'admin',
    label: 'Platform super admin',
    email: 'admin@illinois.edu',
    name: 'Ada Admin',
    isSuperAdmin: true,
  },
  student: {
    id: 'student',
    label: 'Signed-in student',
    email: 'student@illinois.edu',
    name: 'Sam Student',
    isSuperAdmin: false,
  },
  anon: {
    id: 'anon',
    label: 'Signed out',
    email: null,
    name: '',
    isSuperAdmin: false,
  },
}

const STORAGE_KEY = 'design-mode:persona'
export const DEFAULT_PERSONA: PersonaId = 'owner'

function isPersonaId(value: unknown): value is PersonaId {
  return typeof value === 'string' && value in PERSONAS
}

export function getActivePersona(): Persona {
  if (typeof window === 'undefined') return PERSONAS[DEFAULT_PERSONA]
  const fromUrl = new URLSearchParams(window.location.search).get('persona')
  if (isPersonaId(fromUrl)) {
    window.localStorage.setItem(STORAGE_KEY, fromUrl)
    return PERSONAS[fromUrl]
  }
  const stored = window.localStorage.getItem(STORAGE_KEY)
  return PERSONAS[isPersonaId(stored) ? stored : DEFAULT_PERSONA]
}

export function setActivePersona(id: PersonaId) {
  window.localStorage.setItem(STORAGE_KEY, id)
}

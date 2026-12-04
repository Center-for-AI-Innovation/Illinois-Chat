import React, { useState } from 'react'
import {
  getActivePersona,
  PERSONAS,
  setActivePersona,
  type PersonaId,
} from './personas'

const pill: React.CSSProperties = {
  position: 'fixed',
  left: 64,
  bottom: 12,
  zIndex: 2147483647,
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '4px 10px',
  borderRadius: 999,
  border: 'none',
  background: 'rgba(19, 41, 75, 0.92)',
  color: 'white',
  font: '12px/1.4 system-ui, sans-serif',
  boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
  cursor: 'pointer',
}

/**
 * Small floating control to change the fake user. Collapsed to a 🎨 badge so
 * it stays out of the way; picking a user reloads so every query refetches.
 */
export function PersonaSwitcher() {
  const [open, setOpen] = useState(false)
  const active = getActivePersona()

  if (!open) {
    return (
      <button
        type="button"
        data-design-mode-switcher
        style={pill}
        title={`Design mode: signed in as ${active.label}. Click to switch.`}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden>🎨</span>
        <span className="sr-only">Design mode user: {active.label}</span>
      </button>
    )
  }

  return (
    <div data-design-mode-switcher style={{ ...pill, cursor: 'default' }}>
      <span aria-hidden>🎨</span>
      <label htmlFor="design-mode-persona">View as</label>
      <select
        id="design-mode-persona"
        autoFocus
        value={active.id}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setActivePersona(event.target.value as PersonaId)
          const url = new URL(window.location.href)
          url.searchParams.delete('persona')
          window.location.replace(url.toString())
        }}
        style={{
          background: 'transparent',
          color: 'inherit',
          border: '1px solid rgba(255,255,255,0.4)',
          borderRadius: 6,
          padding: '1px 4px',
        }}
      >
        {Object.values(PERSONAS).map((persona) => (
          <option
            key={persona.id}
            value={persona.id}
            style={{ color: 'black' }}
          >
            {persona.label}
          </option>
        ))}
      </select>
    </div>
  )
}

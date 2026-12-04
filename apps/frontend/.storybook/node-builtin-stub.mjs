// Storybook (Vite) version of ../empty-module.js. Vite needs ESM with named
// exports, so the names shared modules import are listed here as undefined.
// requestContext.ts checks `typeof AsyncLocalStorage === 'function'`.
export const AsyncLocalStorage = undefined
export const existsSync = () => false
export const readFileSync = () => ''
export const join = (...parts) => parts.join('/')
export const performance = globalThis.performance
export default {}

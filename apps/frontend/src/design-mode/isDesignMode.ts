/**
 * True when the app runs with `npm run design`. Next inlines this at build
 * time, so every `if (IS_DESIGN_MODE)` branch is dropped from real builds.
 */
export const IS_DESIGN_MODE = process.env.NEXT_PUBLIC_DESIGN_MODE === 'true'

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { StorybookConfig } from '@storybook/nextjs-vite'

const builtinStub = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'node-builtin-stub.mjs',
)

const config: StorybookConfig = {
  framework: '@storybook/nextjs-vite',
  stories: ['../src/**/*.stories.@(ts|tsx|mdx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  // Serves public/ (images, and mockServiceWorker.js that MSW needs).
  staticDirs: ['../public'],
  env: (config) => ({ ...config, NEXT_PUBLIC_DESIGN_MODE: 'true' }),
  // Same Node-builtin stubs as next.config.mjs, for modules that are shared
  // with server code (postgres, redis, request context).
  viteFinal: (config) => {
    config.resolve ??= {}
    const stubs = ['net', 'tls', 'perf_hooks', 'async_hooks', 'fs', 'path']
    config.resolve.alias = [
      ...stubs.map((name) => ({
        find: new RegExp(`^(node:)?${name}$`),
        replacement: builtinStub,
      })),
      ...(Array.isArray(config.resolve.alias)
        ? config.resolve.alias
        : Object.entries(config.resolve.alias ?? {}).map(
            ([find, replacement]) => ({
              find,
              replacement: replacement as string,
            }),
          )),
    ]
    // mathjax-full falls back to eval('require') for its version unless this
    // is defined (next.config.mjs does the same with DefinePlugin).
    config.define = {
      ...config.define,
      PACKAGE_VERSION: JSON.stringify('3.2.1'),
    }
    // Some of Next's precompiled packages (OpenTelemetry, ua-parser) read
    // __dirname, which does not exist in the browser. They reach the client
    // graph through shared modules and never need a real path there.
    config.optimizeDeps ??= {}
    config.optimizeDeps.esbuildOptions ??= {}
    config.optimizeDeps.esbuildOptions.define = {
      ...config.optimizeDeps.esbuildOptions.define,
      __dirname: JSON.stringify('/'),
    }
    return config
  },
}

export default config

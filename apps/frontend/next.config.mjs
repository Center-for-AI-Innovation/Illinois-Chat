// next.config.mjs
/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import nextI18NextConfig from './next-i18next.config.mjs'
import withBundleAnalyzer from '@next/bundle-analyzer'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

const bundleAnalyzerConfig = {
  enabled: process.env.ANALYZE === 'true',
}

/** @type {import("next").NextConfig} */
const config = {
  i18n: nextI18NextConfig.i18n,
  // Turbopack equivalents of the `webpack()` block below. Turbopack handles
  // async WASM natively, so the `.wasm` module rule isn't needed here; only the
  // client-side Node-builtin stubs have to be restated, otherwise every route
  // touching postgres/redis fails with "Module not found: Can't resolve 'net'".
  turbopack: {
    // This app is the only package with a lockfile in the repo, so Turbopack's
    // root inference walks past it and picks the repo root. That makes it scan
    // sibling directories (Tailwind then picks up class-shaped strings out of
    // docs/*.md and emits invalid selectors) and changes what the relative
    // resolveAlias paths below are resolved against. Pin it to this app.
    root: projectRoot,
    resolveAlias: {
      net: { browser: './empty-module.js' },
      tls: { browser: './empty-module.js' },
      perf_hooks: { browser: './empty-module.js' },
      // Bare `async_hooks` import in src/utils/server/requestContext.ts.
      async_hooks: { browser: './empty-module.js' },
      // Server PostHog client (src/utils/server/posthog.ts); it has no
      // browser build and the module checks for the stub.
      'posthog-node': { browser: './empty-module.js' },
      // package.json's `browser` field stubs these for webpack; Turbopack
      // doesn't honor it, so they're restated here.
      fs: { browser: './empty-module.js' },
      path: { browser: './empty-module.js' },
    },
  },
  webpack(config, { isServer, webpack }) {
    // Merge existing experiments with the required ones
    config.experiments = {
      ...(config.experiments || {}),
      asyncWebAssembly: true,
      layers: true, // Enable layers experiment
    }

    // Adjust the module rules for WASM files
    config.module.rules.push({
      test: /\.wasm$/,
      // Exclude the Next.js middleware WASM loader from processing your WASM files
      exclude:
        /node_modules\/next\/dist\/build\/webpack\/loaders\/next-middleware-wasm-loader\.js/,
      type: 'webassembly/async',
    })

    // Keep postgres (Node-only; uses tls, net, perf_hooks) out of client bundle. Server uses it via API routes.
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve?.fallback,
        tls: false,
        net: false,
        perf_hooks: false,
        // src/utils/server/requestContext.ts (AsyncLocalStorage); it falls
        // back to no request context when the stub is empty.
        async_hooks: false,
      }
      // src/utils/server/posthog.ts reaches the browser graph through
      // streamProcessing.ts. posthog-node resolves (to its Node build), so a
      // fallback never applies; alias it away. The module is a no-op then.
      config.resolve.alias = {
        ...config.resolve?.alias,
        'posthog-node': false,
      }

      // mathjax-full falls back to eval('require') for its version unless this is defined.
      config.plugins.push(
        new webpack.DefinePlugin({
          PACKAGE_VERSION: JSON.stringify('3.2.1'),
        }),
      )
    }

    return config
  },

  /**
   * If you have `experimental: { appDir: true }` set, then you must comment the below `i18n` config
   * out.
   *
   * @see https://github.com/vercel/next.js/issues/41980
   */
  // i18n: {
  //   locales: ['en'],
  //   defaultLocale: 'en',
  // },
  // `next build` type-checks every file tsconfig `include` matches. Point it at a
  // build-only tsconfig that omits tests so a spec's type error cannot fail the
  // production build; tests are still checked against tsconfig.json.
  typescript: {
    tsconfigPath: 'tsconfig.build.json',
  },
  // Write source maps beside the server chunks. The server logger
  // (src/utils/server/log.ts) reads them, so the stack frames and the at=
  // field of an ERROR line name the source file and line, not a position in a
  // minified chunk. The maps stay in .next/server and are never served to the
  // browser.
  experimental: {
    serverSourceMaps: true,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'github.com' },
      {
        protocol: 'https',
        hostname: 'uiuc-chatbot.s3.us-east-1.amazonaws.com',
      },
      { protocol: 'https', hostname: 'images.squarespace-cdn.com' },
      { protocol: 'https', hostname: 'raw.githubusercontent.com' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'anthropic.com' },
      { protocol: 'https', hostname: 'via.placeholder.com' },
    ],
  },
  // Let Node require() these directly instead of webpack bundling them:
  // postgres is Node-only; sanitize-html/undici trip up webpack's ESM/CJS resolution.
  serverExternalPackages: [
    'postgres',
    'sanitize-html',
    'undici',
    '@qdrant/js-client-rest',
  ],
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET,PUT,POST,DELETE,OPTIONS',
          },
          {
            key: 'Access-Control-Allow-Headers',
            value:
              'X-Requested-With, X-HTTP-Method-Override, Content-Type, Accept',
          },
        ],
      },
    ]
  },
}

export default withBundleAnalyzer(bundleAnalyzerConfig)(config)

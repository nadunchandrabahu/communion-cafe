import { defineConfig, bindings, exports } from 'cf/config'

// The switch. false: demo, no money is taken. true: real card payments through Stripe.
const TAKE_REAL_PAYMENTS = false

// Secrets are set with the cf CLI (see README), never written in this file.
export default defineConfig(({ mode }) => {
  const testing = mode === 'test'
  return {
    worker: {
      name: 'communion-cafe',
      compatibilityDate: '2026-12-17',
      entrypoint: './worker/index.js',
      assets: { runWorkerFirst: ['/api/*'] },
      env: {
        KITCHEN_CODE: bindings.secret(),
        ...(TAKE_REAL_PAYMENTS || testing
          ? { STRIPE_SECRET_KEY: bindings.secret(), STRIPE_WEBHOOK_SECRET: bindings.secret() }
          : { DEMO_MODE: bindings.text('true') }),
        ...(testing ? { STRIPE_TEST_HOST: bindings.secret() } : {}),
      },
      exports: { Shop: exports.durableObject({ storage: 'sqlite' }) },
      observability: { enabled: true, traces: { enabled: true } },
    },
  }
})

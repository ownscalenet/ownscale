import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
export const baseDomain = process.env.E2E_BASE_DOMAIN ?? 'ownscale.test'
// Funnels are served under OWNSCALE_CONTENT_DOMAIN, which defaults to the base domain.
export const contentDomain = process.env.E2E_CONTENT_DOMAIN ?? baseDomain
// The console (and its WebAuthn Relying Party ID) is bound to the "console" subdomain, not the
// bare base domain.
export const consoleDomain = `console.${baseDomain}`
export const baseURL = process.env.E2E_BASE_URL ?? `https://${consoleDomain}`
export const privateDir = resolve(root, 'e2e/.connectivity-private')
export const caFile =
  process.env.E2E_CA_FILE === ''
    ? undefined
    : resolve(
        root,
        process.env.E2E_CA_FILE ?? `${process.env.OWNSCALE_DATA_DIR ?? 'data'}/local-ca/root.crt`,
      )
// localTLS is true for a stack whose certificates come from the local dev CA
// (caFile set). Browsers can't be pointed at that CA, so only they skip
// certificate validation, and only here; public stacks are always validated.
export const localTLS = caFile !== undefined
export const bridgeBinary = resolve(root, 'bin/tscl-bridge')
export const scratchDir = resolve(root, 'bin/connectivity-work')
export const dexURL = process.env.E2E_DEX_URL ?? `https://dex.${baseDomain}`
// dexPassword is every Dex test user's password; deployed stacks may replace etc/dex's.
export const dexPassword = process.env.E2E_DEX_PASSWORD ?? 'ownscale'

function boundedTimeout(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(value) || value < 1000 || value > 300_000)
    throw new Error(`${name} must be an integer between 1000 and 300000 milliseconds`)
  return value
}

export const enrollmentTimeoutMs = boundedTimeout('E2E_ENROLLMENT_TIMEOUT_MS', 90_000)

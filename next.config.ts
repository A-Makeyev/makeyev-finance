import type { NextConfig } from 'next'
import { parseSocialProviders } from './src/server/auth/config'
import {
  EMBEDDABLE_SOURCES,
  embedHeaders,
  securityHeaders,
} from './src/server/securityHeaders'

/**
 * Client-side env vars under their clean (non-prefixed) names.
 *
 * Next only inlines NEXT_PUBLIC_* automatically; anything else read in
 * browser code would be `undefined` in the production bundle. These are
 * public-by-design (they ship in the client bundle either way), so `env`
 * inlining is the supported way to expose the clean spellings. All values
 * here MUST come from server-side env only - never hardcode them.
 *
 * Mail has no client variables: it is called from the server.
 *
 * src/config/env.ts is the validation/fallback layer on top of these.
 */
const clientEnv = {
  BOI_INTEREST_URL: process.env.NEXT_PUBLIC_BOI_INTEREST_URL ?? process.env.BOI_INTEREST_URL,
  CBS_API_BASE: process.env.NEXT_PUBLIC_CBS_API_BASE ?? process.env.CBS_API_BASE,
  /**
   * Which social sign-in providers this deployment has credentials for. Only
   * the ENABLED LIST is public (a comma-joined string); the client ids and
   * secrets themselves stay server-only (see src/server/auth/config.ts). The
   * auth page renders one button per enabled provider and none otherwise, so
   * the buttons can never advertise a provider that would 500 at the OAuth
   * handshake.
   */
  AUTH_SOCIAL_PROVIDERS: parseSocialProviders({
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  }).join(','),
}

const nextConfig: NextConfig = {
  env: clientEnv,
  // The shop serves its photos through next/image, so the optimizer is on and
  // each card/picture gets a width-appropriate file instead of the 900px
  // original. Only components that use next/image are affected; the legacy
  // article/home images stay plain <img> URLs. Qualities is required in Next
  // 16: an unlisted quality is coerced, and leaving it unrestricted is not
  // allowed.
  images: {
    qualities: [75],
  },
  // Admin product uploads go through a server action. The default 1MB body
  // limit is below one shirt photo, so allow two capped images plus form data.
  experimental: {
    serverActions: {
      bodySizeLimit: '18mb',
    },
  },
  // Pin the workspace root so Turbopack does not guess (and warn) on every build.
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [
      // Default-deny framing everywhere. The public sources below add a CSP
      // frame-ancestors allowlist, which supersedes X-Frame-Options in modern
      // browsers while older browsers stay on DENY.
      { source: '/(.*)', headers: securityHeaders() },
      ...EMBEDDABLE_SOURCES.map((source) => ({
        source,
        headers: embedHeaders(),
      })),
    ]
  },
}

export default nextConfig

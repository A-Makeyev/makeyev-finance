# makeyev-finance

[![E2E test reports](https://img.shields.io/badge/E2E%20test%20reports-view-blue)](https://a-makeyev.github.io/makeyev-finance/)

Bilingual (Hebrew RTL / English) mortgage-advisory site with a financially
precise multi-track mortgage calculator. The legacy vanilla HTML/CSS/JS site
(preserved in git history) was migrated to a typed, tested, CI-gated Next.js
application; the legacy Vite/Express app was removed in phase 3.

## Stack

| Concern          | Choice                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Framework        | Next.js 16 App Router + React 19 + TypeScript (`strict`)                                                       |
| Package manager  | npm                                                                                                            |
| Routing          | App Router route groups: Hebrew unprefixed at the root, English under `/en`; localized `error.tsx` per group     |
| Calculator state | Zustand (+ immer), ported from the legacy state machine                                                         |
| Data fetching    | TanStack Query wrapping native `fetch` with silent-fail semantics identical to the legacy site                  |
| Database         | MongoDB (Node.js driver); shop catalogue, orders, reviews, CRM/cases, profiles, alerts, auth collections         |
| Auth             | better-auth (email/password + optional Google sign-in), MongoDB adapter, server-side role gates                  |
| Market data      | Next route handlers: `src/server/market` (Finnhub + Frankfurter + Yahoo) and `src/server/rates` (Bank of Israel) |
| Forms            | Zod 4 validation with custom floating-label fields                                                               |
| i18n             | react-i18next - Hebrew (RTL) default at the root, English (LTR) under `/en`; per-locale instance, key parity tests |
| Payments         | PayPal hosted checkout and webhook for shop orders (no card data reaches this app)                               |
| UI primitives    | Radix Dialog (focus trap / Escape / overlay), native `select` and `range` preserved; Tailwind CSS               |
| Icons            | react-icons (Font Awesome set)                                                                                  |
| Email            | Resend (server-only, via `/api/contact`, reminders and notifications; no client credentials)                      |
| Deploy           | Render (`render.yaml`), one service                                                                             |

## Getting started

```bash
npm install
cp .env.example .env      # fill values; dev placeholders work, FINNHUB_API_KEY is optional
npm run dev               # Next dev on http://localhost:3000
```

Without `FINNHUB_API_KEY` the `/api/market/quotes` endpoint degrades to 503 and
the Markets strip hides itself; everything else works.

`npm run dev` first tries `MONGODB_URI` once: if it answers, Next runs against
it and no local database is started. If it does not answer, the local MongoDB on
127.0.0.1:27017 is started and Next uses it for that session, so sign-in keeps
working when the deployed cluster cannot be reached. Run `npm run seed` once for
the sample accounts; `npm run dev:app` skips the database step when you manage it
yourself.

`npm run db:sync` copies the shop catalogue (products, stock, discount codes and
uploaded product images) from `MONGODB_URI` into `MONGODB_URI_LOCAL`. It never
copies auth or personal collections (users, orders, addresses, reviews,
comments) and refuses to write to anything but a loopback database. Atlas needs
outbound 27017, so run it from a network that can reach it (a phone hotspot
works) with the local MongoDB running. `--dry-run` reports without writing;
`--prune` also removes local rows the real DB no longer has.

## Scripts

| Script               | Purpose                                                        |
| -------------------- | -------------------------------------------------------------- |
| `npm run dev`        | Local MongoDB if needed + Next dev server on :3000             |
| `npm run dev:app`    | Only the Next dev server (bring your own database)             |
| `npm run dev:db`     | Only the local MongoDB on 127.0.0.1:27017 (foreground)         |
| `npm run db:sync`    | Copy shop catalogue from the real DB to the local DB (pull)    |
| `npm run build`      | Production build (includes typecheck)                          |
| `npm run start`      | Serve the production build                                     |
| `npm run typecheck`  | `tsc --noEmit` for the app and the e2e sources                 |
| `npm run lint`       | ESLint (flat config)                                           |
| `npm test`           | Vitest unit suite                                              |
| `npm run test:e2e`   | Playwright suite (builds + boots the production Next server)   |
| `npm run seed`       | Seed sample accounts and local data                            |
| `npm run auth:doctor` / `mail:doctor` / `paypal:doctor` | Check each integration's env and configuration |
| `npm run shop:images:sweep` | Find and remove orphaned shop product images             |

## Architecture

```text
src/
  app/
    (he)/            Hebrew routes, unprefixed (locale root layout + error boundary)
    (en)/en/         English routes, /en-prefixed (locale root layout + error boundary)
    api/             route handlers:
      auth/          better-auth catch-all
      rates/         prime anchor, average rates, track-type defaults (Bank of Israel)
      market/        quotes
      contact/       contact form mail
      mixes/ comparisons/ refinances/  saved calculators and documents
      financial-profile/ profile/      personal finance profile and export
      cases/ advisor-cases/ advisor-tasks/ advisor-reports/  advisor workspace
      bank-letters/ case-documents/ case-notes/ case-checklist/ surveys/
      partners/ partner-referrals/ alerts/ rate-alerts/ mortgage-reminders/
      articles/ comments/ replies/ document-library/ support-tickets/
      shop/          products, orders, PayPal checkout + webhook, discounts,
                     images, reviews, questions, wishlists, marketing, cancellation
      admin/         API credentials and shop admin
      cron/          scheduled reminders, rate alerts and shop reconcile
      v1/            versioned public API (mixes, cases, reports)
  components/        layout chrome (Navbar, IndexesBar, MarketTracker, Footer),
                     ui primitives (MoneyInput, TermSlider, AppModal, ...),
                     providers (i18n, query, inline scripts), ErrorPage, NotFoundPage
  features/          calculator · compare · home · rates · refinance · eligibility ·
                     contact · auth · profile · finance · mixes · comparisons ·
                     cases · advisor · crm · partners · alerts · reports ·
                     combined · comments · shop
  i18n/              he.ts · en.ts · per-locale instance + direction policy
  lib/               pure logic: amortization (mortgage math + BoI rules) · format ·
                     prepayment · forecast · eligibility · purchaseTaxExpiry ·
                     trackDefaultRates · averageRates · primeRate · rateValidity ·
                     articles · marketFormat · charts · xml (CBS parser) · ...
  server/            server-only: auth (better-auth) · rates → market · mail · contact ·
                     shop (products, orders, PayPal, reviews, marketing) · cases ·
                     advisor · crm · partners · alerts · notifications · comparisons ·
                     mixes · refinances · profile · comments · audit · http · ratelimit
  services/          boi.ts · cbs.ts · market.ts · rates.ts (typed fetch wrappers)
  stores/            calculatorStore · comparisonStore · questionWishlistStore
  theme/             theme store + pre-paint scripts (theme, language, direction)
tests/unit/          Vitest suites
e2e/                 Playwright: page objects (pom) · support/mocks.ts · tests/{ui,api}
```

The CSS in `src/styles/globals.css` is a verbatim port of the legacy stylesheet,
kept as the pixel-parity contract. See `docs/MIGRATION.md` for the phase-by-phase
record and `docs/SECURITY.md` for the secret-handling ledger. The roadmap and
master plan live in `docs/`; `AGENTS.md` stays at the repository root so coding
agents find the project rules.

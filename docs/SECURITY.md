# SECURITY.md

## Secrets extracted from the legacy codebase

The legacy vanilla site (preserved in git history) committed credentials
directly in source. Disposition during this migration:

| Legacy secret                          | Where it lived                         | Action taken                                                                                                                                                                                                    |
| -------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mainSmtpToken` = `b52b8a29-…`         | `src/index.js:6`                       | **Dead config** - referenced nowhere in any legacy file. Not carried into the new codebase at all. ⚠️ Treat as compromised regardless (it was pushed to a public-ish repo): revoke/rotate on the SMTP provider. |
| `companySmtpToken` = `88263185-…`      | `src/index.js:7`                       | Same as above - dead, removed, rotate recommended.                                                                                                                                                              |
| EmailJS service id `service_k2c0eve`   | `src/contact.js:406`                   | Removed with EmailJS (was `EMAILJS_SERVICE_ID`); the contact mail is sent server-side now.                                                                                                                        |
| EmailJS template id `template_kmxsnuc` | `src/contact.js:407`                   | Removed with EmailJS (was `EMAILJS_TEMPLATE_ID`); its layout lives in `src/server/mail/contact.ts`.                                                                                                               |
| EmailJS public key `2y064p5z9qRvVxOHN` | inline `<script>` in every legacy page | Removed with EmailJS (was `EMAILJS_PUBLIC_KEY`); the contact form no longer talks to a third party from the browser.                                                                                              |
| Font Awesome kit URL (`4f48855ba9`)    | every legacy page                      | Eliminated entirely - replaced with `react-icons`; no per-account dependency remains.                                                                                                                           |

## What stays in source (intentionally NOT secrets)

Phone number, email addresses, street address, Google Maps embed id and Waze
deep link are **public-facing business details** displayed on the site. They
live in `src/config/siteConfig.ts` as typed constants.

## Environment variable rules

- Client variables use the clean (non-prefixed) names (`BOI_INTEREST_URL`,
  `CBS_API_BASE`), inlined into the browser bundle via the `env` block in
  `next.config.ts`; `NEXT_PUBLIC_*` spellings are also accepted and preferred.
  (The legacy `VITE_*` fallback was removed once nothing set it; the adapter in
  `src/config/env.ts` reads only `NEXT_PUBLIC_*` and the bare names.) **Anything
  client-side is public.** Never place server-only credentials in client
  variables. Mail has no client variables at all: the browser calls our own
  `/api/contact`, and Resend is only reached from the server.
- Server-only variables carry no prefix and are reachable only from server
  code: `FINNHUB_API_KEY`, `MONGODB_URI`, `BETTER_AUTH_SECRET`,
  `RESEND_API_KEY`, `AUTH_EMAIL_FROM`, `CONTACT_TO_EMAIL`.
- `.env` is git-ignored; `.env.example` documents the required shape.
- `src/config/env.ts` validates the CLIENT variables through a Zod schema at
  startup. Server-only config is validated lazily at first use
  (`src/server/market/config.ts`, `src/server/auth/config.ts`) so `next build`
  never needs a secret.

## Authentication (Better Auth + MongoDB)

- **Library**: Better Auth (the stable line). It owns password hashing
  (scrypt), session storage and rate limiting; none of that is hand-rolled
  here. Passwords are never stored in plaintext, logged, or returned.
- **Sessions** are opaque tokens in an httpOnly cookie, stored in MongoDB and
  validated server-side on every protected request (`getServerSession`).
- **Authorization is per-user and server-side.** `src/proxy.ts` performs only
  an optimistic cookie-existence check to avoid rendering a protected page for
  a visitor with no cookie at all ~ it is explicitly NOT the gate, and the
  forged-cookie e2e test proves it. The real check lives in each protected page
  and route handler, and any per-user data added later (profile, saved
  calculations, the CRM) must be scoped to the session user on every query,
  never by a guessable id from the client.
- **Roles**: `client < advisor < admin`, stored on the user record and settable
  server-side only (`input: false`, so a signup payload cannot self-assign a
  role). New sign-ups get `client`.
- **Rate limiting**: Better Auth's built-in limiter covers the auth endpoints
  (default 100 requests / 60s, tighter on `/sign-in/email` and
  `/sign-up/email`, and 3/min on the password-reset and resend-verification
  entry points, since each one mails a real person), with the counter stored
  in MongoDB so it holds across instances rather than resetting per process.
  It keys on the client IP from `x-forwarded-for` (Render's proxy).
- **Password reset** uses the email-OTP plugin, not a reset link: a 4-digit
  code, valid 5 minutes, 3 attempts, stored hashed, so a database dump carries
  no usable codes and the code cannot be replayed from a mail scanner's
  prefetch of a URL. Requesting a code answers the same way whether or not the
  address has an account, so the endpoint cannot enumerate users.
  `revokeSessionsOnPasswordReset` is on: a session stolen before the reset
  does not survive it, which is the usual reason the password is being changed.
- **Email verification**: required when mail can actually be delivered
  (`canSendMail` ~ a Resend API key, see `src/server/mail/config.ts`), so a
  deployment with no mailer cannot dead-end new accounts. The token and
  verification URL are generated by Better Auth; only the rendered message is
  ours (`src/server/auth/email.ts`, localized from the i18n files). The OAuth /
  app code never touches card data.
- **Secrets**: `MONGODB_URI`, `BETTER_AUTH_SECRET` and `RESEND_API_KEY` are
  server-only, live in the git-ignored `.env`, and are never exposed as
  `NEXT_PUBLIC_*`. `BETTER_AUTH_SECRET` must be a random 32+ character value
  (Better Auth refuses to start in production without one); rotating it
  invalidates every session.
- **Logging**: auth code never logs passwords, tokens, session values, or full
  email addresses; failure logs carry an error message only.
- **Deployment**: set these as Render environment variables
  (`BETTER_AUTH_SECRET` generated, the rest `sync: false`) and, if ever added
  as CI/deploy credentials, as GitHub **environment** secrets scoped to
  dedicated `dev`/`qa`/`production` environments ~ never repo-wide. CI itself
  stays secret-free (a throwaway Mongo service container plus dummy values).

## Mail (Resend)

- **One server-side module** (`src/server/mail/`) owns every send: the auth
  mails (verification, password-reset code, account deletion) and the
  contact-form notification. The browser never holds the API key; the form
  posts to `/api/contact` and the server does the sending.
- **Credentials** are `RESEND_API_KEY` plus the configured sender (server-only).
  The transport logs only a short failure code (Resend's own stable error name,
  or `ENOCONFIG` / `ECONNECTION`) and never a recipient, message body, OTP, link
  or credential.
- **Contact submissions go to the site's own published inbox** by default
  (`CONTACT_TO_EMAIL` overrides it). The address is the one already printed on
  the contact page, so the default leaks nothing new, and it is server-side only
  ~ like every other mail setting.
- **The sender must be deliverable.** Resend refuses to send from a domain that
  is not verified on the account, and a consumer domain (gmail.com,
  outlook.com, ...) can never be verified ~ every send from one is rejected with
  `validation_error` (HTTP 403). That failure is loud in the logs (the code, plus
  a hint naming https://resend.com/domains) but silent in the UI, which reports
  only the generic code, so `npm run mail:doctor` exists to check it in one step
  and prints presence and domains only, never the key. Unset `AUTH_EMAIL_FROM`
  falls back to Resend's test sender, which needs no verification but delivers
  only to the Resend account owner's address.
- **The contact route is hostile input**: it is public and unauthenticated, so
  the body is validated and length-capped with zod (unknown keys rejected), a
  hidden honeypot silently absorbs bots, and it is rate limited per client IP
  (5/hour, tighter than any auth endpoint) through the shared Mongo limiter.
  Failures return a generic code (400/429/502); provider text never reaches the
  browser.
- **No auto-retry** of a send: a retry on a timeout would double an already-slow
  request, and nothing here is idempotent on the provider side.

## Roles, ownership and audit (Step 31)

### Role model

| Role | How it is assigned | What it can do |
| --- | --- | --- |
| `client` (consumer) | Default for every new sign-up; also the fallback for a missing or invalid stored role. | Manage only its own private records, public content and shop preferences. Cannot enter `/advisor` or `/admin`. |
| `advisor` | Set server-side on the user row (currently by a seed or database operation). | Everything a consumer can do, plus the `/advisor` CRM workspace. An advisor sees only cases assigned to them or explicitly shared with them, can accept a client share, manage the stage and next action, add/remove collaborators and add case notes. Access ends on the next request after a revocation or removal. |
| `admin` (platform admin) | Set server-side on the user row; justified by live shop operations, public-comment moderation and CRM oversight. | Enter `/admin` and call its server actions: orders, refunds, products, stock, discount codes, subscriber broadcasts and review moderation. Soft-delete any public comment. Can view every CRM case and the saved mix linked to that case, and can create a case for a client. It is not a customer organization role and has no generic path to another user's financial profile, uploaded documents or saved mixes outside a case. |

The role ladder is `client < advisor < admin` (`src/server/auth/roles.ts`). `roleSatisfies` is always an at-least check, and `toRole` maps a missing, unknown or forged value to `client`, never upward. Sign-up cannot set `role`: the Better Auth field uses `input: false`. Pages and server actions re-check the session server-side; `src/proxy.ts` is only an optimistic cookie redirect and is never the gate.

**Organization admin** is still not defined: Step 36 added per-case sharing only, with no organization or membership collection. A platform admin can see every case, but there is no organization-wide advisor role. Future organization work must add explicit membership and per-organization authorization rather than widening this admin path.

### Ownership enforcement

- Every server-side data operation derives the caller from the request session (`getServerSession`) or the verified webhook/cron secret. No private query accepts a client-supplied user id or role.
- Per-user collections filter every read, update and delete by the session user id. A malformed or foreign id answers `not_found` / `404` / empty list, so ids cannot be probed.
- CRM cases are authorized per case, not by the client id alone: every read and write reloads the stored case and computes access from the client owner, assigned advisor, explicit collaborators and revoked status. Revocation, reassignment and collaborator removal are checked on the next request, so a removed advisor cannot keep working from a cached page. Task writes and reads follow the same case access; a task's owner must be an advisor or admin who can access the case, and task routes never trust a client-supplied owner or case id.
- The task reminder sweep is gated by `CRON_SECRET` like the other cron routes. Reminders are claimed atomically, retry at most three times, skip reminders more than 24 hours overdue, and send with a stable Resend idempotency key per task and reminder instant so a retry cannot deliver the same reminder twice. The team workload report returns per-advisor counts only, never task titles or client data; advisors see themselves and the advisors they share an active case with, admins see every advisor and admin account.
- Server actions re-check the session or `requireAdminSession` themselves because a server action is a public POST endpoint. Request bodies are parsed with strict Zod or pure parsers; unknown keys are rejected where the shape is user input.
- Uploaded files follow the same boundary: refinance documents are private, owner-scoped, type-checked by magic bytes, served with `Cache-Control: private, no-store` and never logged; shop product/review images are public immutable image URLs, and review photo paths must match the URL pattern this app mints.
- Public or token-authorized endpoints are limited to their purpose: public comment reads, aggregate shop analytics, product images, double opt-in price/stock alerts by token, guest checkout, PayPal webhook signature verification, and the `CRON_SECRET`-gated cron routes. Sensitive auth endpoints, saving and upload routes, and the public write routes that create records use the shared Mongo rate limiter.

### Collection ownership and deletion policy

| Collection | Owner key | Policy and account deletion |
| --- | --- | --- |
| `saved_mixes`, `saved_comparisons`, `saved_refinances` | `userId` | Private saved work. Purged on account deletion. |
| `refinance_documents` | `userId` | Private uploaded bytes and metadata. Owner-only read/delete; purged on account deletion. |
| `case_notes`, `support_tickets` | `userId` (+ `mixId` for notes) | Owner notes and the caller's tickets. `authorId` records which participant wrote a note; advisors and collaborators with case access may read and append notes on that case. Deleting a saved mix removes its notes; account deletion removes the owner's notes and notes authored by a deleted advisor. A shared case snapshot is captured only after explicit consent. |
| `advisor_cases` | `clientUserId` + `assignedAdvisorId` / `collaborators` | Workflow case linking a client and one owned saved mix: stage, next action, assignment, explicit collaborators and visible history. No calculation state is copied; deal figures are read live from `saved_mixes` through the client id. Advisors see only assigned or shared cases; admin sees all. A case is removed with its saved mix, or when the client, assigned advisor or a collaborator account is deleted; a client or admin revocation sets `status: revoked` and hides the case from every advisor on the next request. |
| `advisor_pipelines` | `userId` (unique, one document per advisor) | The advisor's configurable stage names and order. A stage still used by a non-revoked case cannot be removed. Purged on account deletion. |
| `advisor_tasks` | `caseId` (+ `ownerId`, `clientUserId`) | Case-linked workflow tasks: title, notes, stage reference, owner, due time, time zone, priority, status and one reminder state. Access is recomputed from the case on every request: the assigned advisor and admins manage, collaborators read, and the client reads tasks on their own case only. Task title and notes are never written to audit metadata or logs. Reminder mail goes only to the task owner's account address and contains the title, due time and an advisor link, no client financial data or notes. Deleting a saved mix or case deletes its tasks; account deletion removes tasks on removed cases and tasks where the account was the client, keeps tasks they owned on another user's active case with `ownerId` cleared and the reminder cancelled. |
| `advisor_task_templates` | `userId` | Per-advisor workflow templates (name and task rows with day offsets). Owner-only read and write; applying a template to a case creates independent tasks. Purged on account deletion. |
| `case_document_checklist` | `caseId` (+ `clientUserId`) | Per-case document requests: title, doc type allowlist, required flag, optional due date, status (`requested`, `received`, `needs_correction`, `verified`, `cancelled`), advisor note, reviewer fields and history. Access is recomputed from the case on every request: any case viewer can read; the assigned advisor and admins manage and review on non-revoked cases; clients read their own request and see the item after revocation. Title and note are never written to audit metadata or logs. Cap 50 items per case. Deleting a saved mix or case removes its items; account deletion removes items on removed cases and items where the account was the client. |
| `case_document_files` | `caseId` (+ `clientUserId`, `uploadedBy`) | Private uploaded bytes (PDF, PNG, JPEG or WebP by magic bytes, never the browser type or name) with metadata. No public or token URL: downloads require a session and case access, return `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`, and never log bytes or filenames. Caps: 10 MB per file (exact boundary), 10 files per item, 50 files per case and 100 MB total per case. Upload allowed for the client owner (including after revocation) and the assigned advisor or admin on non-revoked cases; collaborators cannot upload. Files can be deleted by the client owner, the uploader or an assigned advisor/admin; deleting the last file of a `received` item returns it to `requested`. Deleting a checklist item removes its files; deleting a saved mix or case removes its files; account deletion removes files on removed cases and files where the account was the client, while files uploaded by a deleted advisor on another user's active case stay with the opaque uploader id. |
| `document_library` | none (admin-managed global registry) | Official document links: title, publisher, https-only URL (no credentials), language, optional version label and effective date, server-set review time and updater id. Signed-in users read; only admins write through `requireAdminSession`, re-checked in the repo. Metadata and links only, no copied or hosted content. Cap 200 items. |
| `case_bank_letters` | `caseId` (+ `clientUserId`) | Step 39 reviewed bank letters: template id/version, locale, editable recipient/subject/body, frozen copy of the chosen official link (`officialLink: { id, title, url }`), frozen deal snapshot, missing-field tokens, status (`draft`, `approved`), approval metadata (`approvedBy`, `approvedAt`, `approvedTemplateVersion`, `snapshotHash`, `contentHash`), history and `createdBy`. Access is recomputed from the case on every request: the assigned advisor and admins create, edit, regenerate, approve and delete on non-revoked cases; collaborators read approved letters only; the client owner reads and downloads approved letters including after share revocation; drafts are visible to assigned advisors and admins only. The approved package export (`GET /api/bank-letters/[id]/export`) renders only from the stored approved letter and frozen snapshot, refuses drafts, and is sent as `Content-Disposition: attachment` with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`. Cap 10 letters per case, 20 drafts created per user per hour. Recipient, subject, body, snapshot values and client identity are never written to audit metadata or logs. Deleting a saved mix or case removes its letters; account deletion removes letters on removed cases and where the account was the client, while letters created or approved by a deleted advisor/admin on another user's active case stay with the opaque actor id. |
| `case_submission_events` | `caseId` (+ `clientUserId`) | Step 39 advisor-reported submission log: channel allowlist, submitted date, optional reference and note, linked approved letter id, `recordedBy`, server-stamped `source: 'advisor_reported'` and `createdAt`. It is an advisor's own note, never a bank receipt, confirmation or approval, and the UI labels it so. The assigned advisor and admins write and delete on non-revoked cases; collaborators read; clients do not see the log. Cap 20 events per case. Reference and note are never written to audit metadata or logs. Deleting a saved mix or case removes its events; account deletion removes events on removed cases and where the account was the client. |
| `rate_expiry_alerts` | `userId` + unique `dedupeKey` | Delivery claims and sent records for rate-expiry digests. Purged on account deletion. |
| `financial_profiles` | `userId` (unique, one document per user) | Private manual financial profile (mortgages, other loans, pension/retirement, insurance, property value, household income). Owner-only reads/writes/exports; unknown values stay `null`; provenance source is stamped `manual` by the server. Purged on account deletion. |
| `shop_addresses`, `shop_wishlists`, `shop_discount_user_counts` | `userId` | Personal delivery addresses, wish list and per-user discount usage counters. Purged on account deletion. |
| `shop_review_votes` | `voterKey` (`user:<id>` or `anon:<id>`) | A signed-in account's votes are removed as `user:<id>` on account deletion; guest browser keys are unrelated to an account. |
| `article_comments`, `shop_reviews` | `userId`, public content | Retained as public thread/review history under the posted name, shown as coming from a deleted account. The owner can edit or soft-delete their own row; an admin can moderate. Comment content is cleared on soft delete; a review's text/photos are cleared on owner delete. |
| `shop_orders`, `shop_discount_redemptions` | `userId` when signed in, plus buyer email for guest orders | Retained for financial/order record keeping; account deletion deliberately does not remove them. Retention rules are still an open shop decision. Signed-in buyers can claim matching guest orders only when the session email is verified. |
| `shop_price_subscribers`, `shop_stock_notifications` | normalized email | Separate double opt-in email subscriptions with their own confirmation and unsubscribe tokens, not account-owned rows. They are not purged by user id; unsubscribe is the control. |
| `audit_logs` | `actorId` (nullable) | Append-only operational audit trail. No email, free text, document or payment data; retained after account deletion by the opaque user id for security review. |
| Admin-managed shop collections (`shop_products`, `shop_inventory`, `shop_discount_codes`, `shop_product_images`, analytics counters) | none / product slug | Global storefront data readable publicly where intended; writes only through admin-gated actions or server checkout. |

### Schema validation, legacy reads and logs

- Saved-mix, comparison and refinance snapshots are versioned and normalized on read (`normalizeRefinanceSnapshot`, saved-mix/comparison schemas), so older saved rows stay readable without a destructive migration. Indexes are created lazily and idempotently; the account-deletion purge covers every account-owned collection listed above.
- `src/server/audit/log.ts` stores sensitive changes in `audit_logs`: fixed action names for account deletion and first-password set, financial-profile saves/deletes (per-section entry counts only), support-ticket creation (with whether a case was shared), shop order fulfilment/refunds, review moderation, stock changes, discount changes, product changes and subscriber broadcasts, CRM case create/accept/stage/next-action/assignment/share/unshare/revoke/note plus pipeline updates, and task create/update/complete/delete plus task-template updates and applies (ids, status, priorities, flags and counts only; never an email, task title or note text), and Step 38 CRM document actions (`crm.document.request`, `crm.document.review`, `crm.document.upload`, `crm.document.file_delete`, `crm.document.delete`) plus `document_library.update` (ids, doc type, status, size, counts and booleans only; never a filename, document title, note, URL or file bytes), and Step 39 bank letter actions (`crm.bank_letter.create`, `crm.bank_letter.update`, `crm.bank_letter.approve`, `crm.bank_letter.delete`, `crm.bank_letter.export`) plus `crm.submission.record` and `crm.submission.delete` (letter/case ids, template/version, locale, statuses, counts and booleans only; never recipient, subject, body, snapshot values, reference, note or client identity). Its metadata sanitizer drops keys matching sensitive terms (`email`, `token`, `secret`, `body`, `note`, `reason`, `account`, `address`, `phone`, `file`, `card`, `iban`, ...), drops non-scalar values and caps keys and string lengths. Audit writes are best effort: a failure logs only the action name and error name and never blocks an already-completed refund or stock change.
- **Pre-production blocker (Step 38):** case document uploads are not malware-scanned in v1. Until a scanner is added, rely on the magic-byte allowlist (PDF, PNG, JPEG, WebP), the strict size and count caps, private storage with attachment-only downloads and `nosniff`, and the scoped access checks. A malware scanner must be selected and wired before production launch of the document vault.
- Logs never include passwords, tokens, session cookies, uploaded file contents or card data. Duplicate-sign-up warnings mask the address through `src/lib/redact.ts` (`a***@example.com`); mail transport failures log only a short provider error code. Sensitive values are not put in audit metadata or error messages.
- Negative access and policy tests include `tests/unit/accessPolicy.test.ts` (saved mixes/comparisons, private documents, addresses, wish lists, support tickets, reviews, comments, account-deletion purge, audit metadata and log masking) alongside the existing `authRoles`, `adminGuard`, `savedRefinanceRepo`, `caseNotesRepo`, `caseRoutes`, `supportTickets`, `shopReviews`, `shopReviewRoutes`, `shopWishlistRepo` and `shopOrderClaim` suites, the Step 36 `crmSchema`, `crmRepo` and `crmRoutes` suites (role matrix, assigned/shared-only listing, immediate revocation and reassignment, collaborator removal, admin-only client lookup, strict input bounds, rate limits and audit calls), and the Step 37 `crmTasks`, `crmTasksRepo`, `crmTaskRoutes`, `taskRemindersNotify`, `taskRemindersCronRoute` suites (task access matrix, revocation and reassignment, reminder state transitions, atomic reminder claims, retry cap and idempotency key, time zone and DST formatting, template ownership and offsets, counts-only workload scope, purge and mix-deletion behavior, route roles, rate limits and audit payloads), the Step 38 `caseDocuments`, `caseDocumentsRepo`, `caseDocumentRoutes` suites (checklist transition matrix, magic-byte sniffing, filename cleanup, exact 10 MB boundary, per-item/per-case/quota caps, access matrix with collaborator read-only and client access after revocation, file delete/reopen behavior, admin-only library with https-only links, mix and account purge behavior, route roles, rate limits, audit payloads and attachment/nosniff download headers), and the Step 39 `bankLetters`, `bankLettersRepo`, `bankLetterRoutes` suites (snapshot capture with null for missing values, missing-field tokens, versioned template fill and deterministic render hashes, access matrix with drafts hidden from clients/collaborators, revocation, missing-field approval acknowledgement, edit-after-approval reopening, frozen approved export after mix and library changes, letter cap, official link validation, advisor-reported submission log validation and caps, mix and account purge behavior, route roles, rate limits, audit payloads without letter text/reference/note and package attachment headers).

## CI

The pipeline runs fully mocked: e2e tests intercept the BOI/CBS feeds and the
browser's `/api/contact` call, so CI requires **zero** real secrets (and the
server route never runs). If real deployment credentials are introduced later (e.g. a
deploy job), store them as GitHub **environment secrets** scoped to dedicated
`dev` / `qa` / `production` environments - never as repository-wide secrets,
and never printed in logs.

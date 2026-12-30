# Makeyev Finance: Mortgage Simulation Master Plan

**Purpose:** One implementation-ready document combining the supplied mortgage-calculation plan, compare-saving requirements, and the extended personal-finance, recommendation, CRM, document, partner, alert, feedback, API and optional AI roadmap.

**Review scope:** This review is based on the uploaded brief and its description of the project archive from October 20, 2026. The actual repository was not attached for a fresh code-level audit. Treat every "shipped" or "gap" status below as a claim from the supplied notes until Step 0 verifies it against the live repository.

## Instructions for the implementation agent

1. First inspect `AGENTS.md` at the repository root, the current implementation, tests, storage schemas, profile/saved-mix workflow, and existing calculator unsaved-changes modal. Verify the actual repo before editing.
2. Use this file as the unified task brief. The **Updated priority order**, **Additional product scope**, and **Compare lifecycle requirements** near the top are authoritative additions. The detailed reference material below is retained so no original technical requirement is lost. Where duplicated old priority lists differ, follow the updated order below, then preserve the existing phase dependencies.
3. Reuse the project's existing patterns for dialogs, forms, profile records, persistence, authentication, charts, localization, and tests. Do not add dependencies or replace working architecture without a concrete need.
5. Do not change existing calculation results by accident. Optional fields must default safely for old saved data, and existing golden tests must remain valid unless a deliberate correction is documented and reviewed.
6. Never invent missing financial data, label scenario assumptions as official forecasts, or present an incomplete statutory early-repayment fee as a complete fee estimate.
7. Complete each logical step with focused tests and a review before moving on. Include Hebrew RTL, English LTR, accessibility, dark/light theme, narrow viewport, persistence, and regression coverage as applicable.
8. Follow the repository's existing style rules. Do not use em dash characters in project files or user-facing copy.

## Persistent progress tracking and resume protocol

**This is mandatory.** Track progress in this same master-plan file. Do not create a separate progress tracker, checklist, or status file.

- Before starting or resuming work, read this section and the checklist below, then inspect the repository to verify what is actually implemented. The first unchecked item is the default next step, but verify its code and acceptance criteria first. If it was already completed outside this tracker, validate it and update the checkbox rather than redoing it blindly.
- Work on one logical step at a time. Do not mark a step complete just because code was written or the UI looks right. Complete its stated acceptance criteria and applicable tests first.
- **Immediately after each step is verified**, edit this file and change its checkbox from `[ ]` to `[x]`. Add a short completion note with the date, key files changed, tests run and their results. Keep the note concise and factual.
- If a step is partially done or blocked, leave its checkbox unchecked and add a `Blocked / partial` note stating what remains and why. Do not skip it silently or claim it is complete. A later step may proceed only when its dependencies are satisfied.
- At the end of each work session, update the `Resume point` below to the first unchecked or blocked step and add the next action. The next session must read this file and continue from that point, after verifying repository state. Never rely on chat history as the only record of progress.
- Keep this progress ledger in sync with the implementation. If the plan changes, update this same file before proceeding, preserve completed history, and explain any changed scope. Do not mark future steps complete in advance.
- The checkboxes in this delivered copy start unchecked because the repository was not available for a fresh code audit. This does **not** mean every feature is unimplemented; verify the actual repository before choosing the first task.

**Resume point (updated 2026-12-29):** Steps 0-24, 5A/5B, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42 and 43 are complete. Step 25 (reviewed OCR extraction for in-principle approvals and payoff statements) remains blocked on redacted sample documents and an OCR provider decision; its provider-independent review core, private owner-scoped upload and manual/pasted review screen are shipped. Step 26 keeps the verified Bank of Israel prime anchor with source/as-of and stale/unavailable status; non-prime anchors stay manual. Steps 27, 28 and 29 shipped `/combined`, the Ministry of Housing eligibility workflow and the `/client` + `/advisor` deal workspace (saved-mix overview, owner-scoped dated case notes, consent-based support tickets with server-built shared-case snapshots). Step 30 shipped modular single-mix and comparison HTML reports (yearly/monthly schedules and advisor metrics as optional modules, assumptions always shown, Hebrew RTL and English LTR) plus 24-day rate-expiry alert emails from a deduplicated cron sweep. Step 29 and Step 30 unit, route, typecheck, lint and build checks pass; the Step 29 client deal workspace panels and case-note write flow are browser-checked (2026-12-26); Step 30 single-mix and comparison report generation and HTML download are browser-checked (2026-12-26), while report open-in-new-tab and the report's print button are browser-checked (2026-12-27). The shop track (Step 45) is shipped through reviews, full and partial refunds, first-party analytics, discount codes, stock alerts and buyer receipts. Shop Phase 3 (product questions and the admin inbox) and Shop Phase 4 (marketing consent) are implemented (2026-12-25) with the proposed defaults; their signed-in ask/answer and admin marketing tab browser checks are in `signedInVerification.spec.ts` and `signedInShop.spec.ts` (2026-12-26), and the draft marketing copy needs a lawyer review before real sends. Phase 5 (buyer profile order view and hardening pass) is implemented (2026-12-26) using the proposed defaults: order-level purchase history on `/profile` (totals with legacy fallback, tracking, refunds and cancellation-notice dates, admin emails and notice details stripped), `Permissions-Policy` and `Cross-Origin-Opener-Policy` headers, bounded JSON bodies on public write routes, rate limits on order claim, PayPal return/cancel and token confirm/unsubscribe links, and a test-only signed-in e2e session fixture plus signed-in browser pass. The signed-in pass viewed `/profile` and the `/admin/questions`, `/admin/inbox`, `/admin/subscribers`, `/admin/orders`, `/advisor` and `/client` smoke pages at 360/768/1440, Hebrew RTL and English LTR, light and dark, and passed; a 2026-12-26 follow-up added signed-in browser checks for the Phase 3 question round trip, the Phase 4 marketing card and admin marketing tab, the client saved-mix workspace, the advisor CRM panels and the remaining admin sections (see the signed-in browser verification follow-up record at the end of this file). Still open before real sales: register the live PayPal webhook and set `PAYPAL_WEBHOOK_ID`, confirm price, shipping, starting stock and the size chart, decide fee handling, invoices/VAT and order retention, and get the new cancellation wording reviewed by a lawyer. The published mix tables from the examples folder are in the verified reference corpus (2026-12-09). Step 31 audited and documented the role, ownership, deletion and logging model and added sensitive-change audit records. Step 31A added the distinct public, client, professional and shop shells: shared area classification, area-specific navigation and chrome, workspace route guards beneath the existing locale shells and bilingual labels, preserving every current URL. Step 31B split the global stylesheet into 15 ordered slices under `src/styles/` with a documented entry point and no dependency change; the production CSS bundle is byte-identical to the pre-split baseline. Step 32 added the private manual financial profile (`financial_profiles`, one document per user, provenance `source` stamped `manual` by the server, `asOfDate`/`lastVerifiedAt` per record, unknown values kept null, owner-only GET/PUT/DELETE and JSON export, purge on account deletion) with a Hebrew/English section on `/profile`. Step 33 added the personal financial dashboard above the profile sections: assets, liabilities, net-value and equity estimates, monthly outflows, household income, upcoming reset/renewal dates, estimated remaining terms, and an attention list for incomplete, stale and undated records; every total lists its source records and links to them. Staleness uses a 90-day UI threshold and the soon window is 30 days. Step 34 added an optional goal profile to the calculator scenario and saved mixes: owner-occupied versus investment/rental occupancy, planning goal, monthly payment limit, payoff horizon, cash reserve and risk tolerance, plus rental rent, vacancy allowance, recurring expenses, insurance and optional other costs. Entered limits are checked against the current first payment and term, rental cash flow and rent coverage are summed from declared figures, missing assumptions and omitted rental costs are listed, and gross rent above the payment is explicitly not shown as profit. Old mixes without a goal profile load and behave as before. Step 35 added the calculator scenario analysis: per-track explanations from the shared schedule engine (payment trajectory, rate/reset and CPI exposure, term, grace, total repayment, payback ratio and listed assumptions), Spitzer versus equal-principal comparison per track with the fixed-assumption trade-off stated, owner-occupied shorter-affordable-term versus current lower-payment comparison, investment-property rental cash flow with four stated downside cases and a yearly debt trajectory, and a payoff-priority table using the verified prepayment fee rows with balance, fee, avoided interest/indexation, common five-year horizon cost, cash needed and payment removed. Missing rent, vacancy, payment limit or payment data stay not entered; no mix or track is recommended. Step 36 added the per-case advisor CRM (`advisor_cases`, per-advisor `advisor_pipelines`, explicit client sharing and advisor acceptance, admin case creation, immediate revocation/reassignment, collaborator share/remove, shared case notes, search/pagination, audit records and verified official quick links); it is unit/route/typecheck/lint/build checked and its workspace, case list and case panels are browser-checked (2026-12-26) with seeded data; its case-note and task create, complete and delete write flows are also browser-checked (2026-12-26), while the other write flows (case creation, document upload, bank letter approval and export, survey answer, partner referral) remain unit/route checked. Step 37 (configurable tasks, reminders, workflow automation and advisor productivity reports) is complete: createdAt-stamped case tasks with access recomputed from the case (assigned advisor/admin manage, collaborators and the client read), one atomic idempotent email reminder per task via a new CRON_SECRET cron route wired into the hourly workflow, thin per-advisor workflow templates, a personal task dashboard, and a counts-only team workload report visible to admins and shared-case advisors; see the checklist entry and the Step 37 section at the end of this file. Step 38 (private case document vault, document checklist, client portal and minimal admin-managed official link registry) is complete: the `documents` schema/transition module, `documentsRepo` with per-request case access and byte/count caps, six API route files, `CaseDocumentsPanel`, `ClientDocumentsPanel`, `DocumentLibraryPanel`, Hebrew/English keys, audit actions, mix/account purge handling and three new test suites; malware scanning stays an explicit pre-production blocker in `docs/SECURITY.md`; see the checklist entry and the Step 38 implementation record at the end of this file. Its document request, upload, download and verify flow is browser-checked (2026-12-26), while client upload/download and the official link registry edit flow remain unit/route checked. Step 39 (reviewed bank-letter generation, self-contained HTML package export and an advisor-reported submission log) is complete: the `lettersSchema`/`letterHtml`/`lettersRepo` modules, seven API route files, `CaseBankLettersPanel`, `ClientBankLettersPanel`, `bankLettersApi`, Hebrew/English keys, audit actions, mix/account purge handling and three new test suites. No bank API integration exists or was verified, so v1 exports a package and official channel links and never records or shows a bank receipt; the submission log is stamped advisor-reported and never system-verified; see the checklist entry and the Step 39 implementation record at the end of this file. Its draft create, edit, approval with missing-field acknowledgement, HTML export download and advisor-reported submission add/delete are browser-checked (2026-12-26), while client view/download, regeneration, delete and edit-after-approve reopening remain unit/route checked. Step 40 (controlled partner/affiliate directory, referral disclosure and consent, insurance records and opt-in renewal reminders) is complete: an admin-managed directory with allowlisted categories and no commission, payment or sponsorship field (alphabetical order only), explicit-consent owner-scoped referral requests with a partner disclosure snapshot and terminal withdrawal that clears shared contact fields, extended insurance records (policy type, coverage, opt-in reminder with legacy normalization), an idempotent `CRON_SECRET`-gated hourly insurance reminder sweep with a localised profile link and no coverage/premium values in email, audit actions and account-purge coverage; see the checklist entry and the Step 40 implementation record at the end of this file. Step 40 unit/route/typecheck/lint/build checks pass; its client partner directory panel is browser-checked (2026-12-26) in the seeded client workspace, while the partner and referral write flows remain unit/route checked. Step 41 (opt-in email subscriptions for verified rate changes and personal mortgage reset reminders) is complete: `src/lib/rateSubscriptions.ts` and `src/lib/mortgageReminders.ts` hold the pure watch/change/due rules; `src/server/alerts/` holds the strict schemas, repos and delivery claims; `rate_subscriptions`, `rate_change_publications`, `rate_change_events`, `rate_change_deliveries`, `alert_preferences` and `mortgage_reset_reminders` are account-scoped or public-source collections with lazy indexes; `src/server/notifications/rateSubscriptions.ts` and `mortgageReminders.ts` run the deduplicated, retrying sweeps; `src/server/mail/rateChangeEmail.ts` and `mortgageResetEmail.ts` build bilingual escaped messages that omit sensitive financial details; the `/api/rate-subscriptions`, `/api/alert-preferences`, token unsubscribe and cron routes are wired; `/profile` shows the `AlertsPanel`, and the financial profile editor adds the per-mortgage reset reminder. Step 41 unit, route, typecheck, lint and build checks pass; its profile alert panel subscribe and unsubscribe flow is browser-checked (2026-12-26), while email delivery and token-link flows remain unit/route checked. Step 42 added configurable case feedback surveys (`case_surveys`, `case_survey_responses`) with typed questions, explicit consent, named or anonymous attribution, allowlisted retention days and server-enforced expiry, plus a scoped advisor report (`/api/advisor-reports` and its CSV export) built from cases by stage, open and overdue tasks, completed stage durations and survey outcomes with small-sample flags; see the checklist entry and the Step 42 implementation record at the end of this file. Step 42 unit, route, typecheck, lint and build checks pass; its survey panels in the advisor and client workspaces are browser-checked (2026-12-26), while survey create and answer flows remain unit/route checked. Step 43 shipped the versioned API at `/api/v1` (scoped hashed credentials managed by admins, rotation/revocation, per-credential rate limits, strict validation, idempotent task writes, redacted logs and `docs/API.md`); no SmartNPV, bank or other external provider integration was added because none has a verified need, contract and authorization. Step 43 contract, credential, admin-route and v1 route tests pass (220 files / 2,561 tests), and typecheck, lint and build pass; a live HTTP session check on 2026-12-27 exercised the admin credential routes and the v1 endpoints (key creation and listing, scope and role refusals, idempotent task create/replay/conflict, rotation and revocation) through `e2e/tests/api/v1Live.spec.ts`, while no API management UI was added. Step 44 was evaluated on 2026-12-24 and deferred by user decision: a read-only grounded assistant is feasible, but no provider, key, route or dependency was added (see the Step 44 evaluation record at the end of this file). The shop admin now has a buyer receipt resend control (`shop.order.receipt` audit) for paid orders whose receipt failed or was never sent. Next actionable step is the remaining Step 45 shop work: live PayPal webhook registration and `PAYPAL_WEBHOOK_ID`, confirmation of price, shipping, starting stock and size chart, an end-to-end sandbox payment in a browser, the statutory online cancellation link, partial refunds, fees, invoices/VAT, carrier tracking and the order retention rule; the legal and money items need decisions before code changes. Shop Phase 3 (product questions and admin inbox) is implemented on 2026-12-25 with the proposed defaults (see the implementation record at the end of this file). Shop Phase 4 (marketing consent) is implemented on 2026-12-25 with the proposed defaults (see the implementation record at the end of this file). Shop Phase 5 (buyer profile order view and hardening pass) is implemented on 2026-12-26 with the proposed defaults (see the implementation record at the end of this file). Browser verification follow-up 5 (2026-12-27) extended the signed-in set to cover the remaining CRM write flows (document correction, file and checklist item delete, document library create/edit/delete, bank letter regenerate/preview/edit-after-approve/delete, client document upload/download, client approved-letter preview/download, survey create/answer/results/delete, admin case creation, partner create/delete, client referral request/withdraw and admin referral status); the full signed-in set passed 17/17. Browser verification follow-up 6 (2026-12-27) added browser checks for admin partner edit with disable and re-enable, survey close and reopen with single-choice and free-text answers, and client document and approved-letter access after share revocation; the crmWrites spec passed 8/8. The live API v1 session check `e2e/tests/api/v1Live.spec.ts` passed 1/1 on 2026-12-27 against the running server with the guarded `_e2e` database, and its read and write rate-limit paths reached 429 `rate_limited` with `Retry-After: 60`. The marketing opt-in, confirmation and withdrawal flow was browser-verified in English 768px light and Hebrew 360px dark against a local mail stub on 2026-12-27, with no real email sent (follow-up 8 below). Follow-ups 9 and 10 (2026-12-27) verified, against the same local mail stub and with no real email sent: the verification, password-reset and account-deletion mail flows; the admin marketing broadcast in English and Hebrew with sent/withdrawn counts, unsubscribe link and audit records; the marketing per-IP and per-address rate limits under concurrent requests; and the broadcast image path with server-side file rejection and attachment checks. Follow-up 11 (2026-12-27) fixed the admin marketing image preview so it clears when a send result arrives (with a focused signed-in browser test that failed before the fix and passed after), and verified the mail-failure paths for auth mails, the marketing opt-in and the admin broadcast against a local Resend stub that returns errors. Follow-up 12 (2026-12-27) checked the forgot-password and delete-account browser forms live against the same erroring stub: both forms still reach their code steps with no visible error and no mail stored, the account stays, and the resend after recovery mails a working code that resets the password or deletes the account. Follow-up 13 (2026-12-27) fixed the delete-account code boxes so the caller's size override applies and the six boxes fit one row at 360px (they wrapped 5+1 before), and browser-checked the forgot-password and delete-account forms in Hebrew RTL at 360, 420 and 1280 widths with the erroring mail stub: RTL direction and control placement, no overflow, flipped modal actions, no error on failed sends, and recovery by resend at 360px. Follow-up 14 (2026-12-27) browser-checked two concurrent admin broadcast submissions with the mail stub failing and succeeding: each active recipient was attempted or mailed exactly once, no claims were left, and the 0/0 audit record from the losing submission is flagged for a decision because its form message says the send failed or was partial even when the other run delivered all recipients. Follow-up 15 (2026-12-28) implemented that decision: a run that claims zero rows now returns the neutral busy status (ok true, sent 0, failed 0), is shown as status rather than a danger alert, and is audited with claimed/sent/failed counts; unit tests, typecheck, lint and build pass. Follow-up 16 (2026-12-28) browser-verified the shop cancellation pages, home band, product returns link, shop footer link and admin cancellation notice block in Hebrew RTL and English LTR at 360/768/1440 in both themes (283/283 checks); it fixed the English footer link rendering as "Cancel An Order" (the footer no longer applies CSS capitalize) and made Next rebuild cached CSS when a style slice changes by declaring the inlined slice files as PostCSS dependencies. Verification follow-up 17 (2026-12-28) browser-checked the financial profile and dashboard, the goal profile, the scenario analysis and the payoff-priority table, and fixed the priority table's phone columns, header wrapping and keyboard focus; see the record at the end of this file. Verification follow-up 18 (2026-12-28) browser-checked the mail-configured admin buyer receipt form with a local Resend stub for both buyer languages; see the record at the end of this file. Verification follow-up 19 (2026-12-28) browser-checked the admin receipt failure path (the stub returned HTTP 500), fixed the receipt form to show a localized inline error instead of replacing the admin page, and verified a retry succeeds; see the record at the end of this file. Follow-ups 20 and 21 (2026-12-29) moved the refund, fulfilment, review and question admin actions to returned inline errors, and follow-up 22 (2026-12-29) unified the email template style. Verification follow-up 23 (2026-12-29) browser-checked the follow-up 20/21 inline error lines in Hebrew RTL and English LTR (refund not_configured and exceeds_remaining, fulfilment invalid and not_found, review hide/unhide/delete, question blocked-answer/hide/unhide/delete) including the delete confirmation dialogs; it found and fixed English admin navigation links that doubled the `/en` prefix or dropped it on pagination, analytics range, inbox and product links, with lasting e2e assertions in `signedInShop.spec.ts`. International shipping (2026-12-30) was implemented as per-country flat rates (Israel keeps the domestic env rate; other countries need an active admin rate in `shop_shipping_rates`), with admin `/admin/shipping` controls, checkout country and postal validation, server-side destination resolution in the order and discount-preview routes, and the shop backlog item checked. Browser verification the same day (verification follow-up 24 at the end of this file) found and fixed two defects: a hydration mismatch from runtime `Intl.DisplayNames` country names and order differing between Node and the browser (now the static `SHOP_COUNTRY_NAMES` and `SHOP_COUNTRY_ORDER` tables), and the create-rate form resetting the country select after a refused rate (now controlled and reset-resistant). Verification follow-up 25 (2026-12-30) browser-checked the profile address book and checkout with a saved US address; it fixed the address book create and edit forms resetting the typed fields and country after a refused address, and added a lasting browser test. Next actionable plan items: resolve the remaining Step 45 owner decisions (live PayPal webhook, price, shipping, stock, size chart, fees, invoices/VAT, carrier tracking, retention and lawyer review of the cancellation and marketing copy), or continue with the open Step 25 OCR provider/sample decision or the deferred Step 44 assistant. Detailed earlier notes and completion records remain in this file.

### Persistent implementation checklist

- [x] **Step 0:** Establish baseline; inspect repository, tests, saved mixes, profile persistence and calculator unsaved-changes modal. Completed 2026-11-20: verified against the live repo; `npm test` 79 files / 1163 tests pass, `npm run typecheck` and `npm run lint` pass; see the Step 0 audit section below.
- [x] **Step 0A:** Audit existing URLs and design the one-domain, multi-experience information architecture, route/layout boundaries, navigation and data ownership before expanding account, CRM and shop areas. This design step must not delay isolated mortgage-engine work. Completed 2026-11-20: current route inventory, role model and ownership boundaries recorded in the Step 0 audit; existing Hebrew-root and `/en` URLs are preserved as the baseline.
- [x] **Step 0B:** Inventory the approximately 10,000-line global stylesheet, CSS entry points, import order, existing modules, tokens, responsive rules and cascade dependencies. Produce a migration map without changing styles. Completed 2026-11-20: `src/styles/globals.css` is 13,190 lines / 375,748 bytes, imported once by each root layout; section map recorded in the Step 0 audit.
- [x] **Step 1:** Add shared payment-composition helper with reconciled CPI accounting. Completed before 2026-11-20 audit: `paymentComposition` in `src/lib/amortization.ts`; reconciliation identities covered by `tests/unit/amortization.test.ts`.
- [x] **Step 2:** Update calculator amortization chart. Completed before audit: `AmortizationChart.tsx` consumes the shared helper.
- [x] **Step 3:** Update compare payment-composition charts. Completed before audit: `src/features/compare/trend.ts` consumes the shared helper; covered by `tests/unit/compare.test.ts`.
- [x] **Step 4:** Expose total indexation in calculator results. Completed before audit: `totalIndexation` flows through totals into `ResultsCards`/`ScheduleSection`.
- [x] **Step 5:** Separate compare scenario limit from track limit (`MAX_MIXES` vs `MAX_TRACKS`). Completed before audit: separate constants (`MAX_TRACKS = 6`, `MAX_MIXES = 3`) enforced in stores/UI. Open decision: the plan text says 4 scenarios; the shipped compare layout is designed for 3, so the value was not changed silently.
- [x] **Step 5A:** Add compare-page unsaved-changes modal with Save changes, Discard changes and Stay on page. Completed 2026-11-20: dirty tracking, beforeunload and router guard in `ComparePage.tsx`; modal offers Save changes, Discard changes (restores the baseline) and Stay on page. Signed out, it offers Sign in and save instead, and the guard allows `/login` (it previously blocked the sign-in route itself, stranding the edits). A per-tab pending flag reopens the save dialog after returning. Follow-up 2026-11-20: professional dialog copy (`יציאה מההשוואה`, `שמירת השינויים`, `יציאה בלי שמירה`, `חזרה להשוואה`) and a dedicated signed-out body; auth card border now uses the light `--auth-card-border` token in both themes. Tests: `e2e/tests/ui/savedComparison.spec.ts` 6/6 (guard, discard, signed-out sign-in from the header and the dialog, RTL dialog, English LTR, snapshot POST).
- [x] **Step 5B:** Save independent comparison snapshots in the user profile; support opening, renaming, duplicating and deleting them. Completed 2026-11-20: versioned input snapshot (`src/server/comparisons/schema.ts`), owner-scoped `saved_comparisons` repo and `/api/comparisons` routes, save control on `/compare`, `SavedComparisonsSection` on the profile, `?comparison=` deep link, and account-deletion purge. Cap is 4, separate from `MAX_MIXES`. Follow-up: all loading buttons now use the fixed-width `PendingContent` rule (the idle label reserves the box), and the comparison card's rename/duplicate actions use a neutral outline instead of the reused red delete style. The cap refusal names the 4-comparison limit in both the compare header and the profile duplicate action, and the card's relative timestamp sits opposite the title. Tests: `savedComparisonSchema.test.ts`, `comparisonSnapshot.test.ts`, `savedComparison.spec.ts` 7/7 including the saved-state width check; full unit suite 81 files / 1185 tests.
- [x] **Phase 0 exit check:** Verify accounting, capacity, persistence, old-data compatibility and responsive behavior. Completed 2026-11-20: full unit suite passes (1185 tests); compare and compare-layout e2e pass 36/36 including RTL, LTR, dark theme, 360px and tablet widths; saved-mix schema/backward-compatibility tests unchanged and passing.
- [x] **Step 6:** Add backward-compatible grace fields. Completed before audit: optional `graceMonths`/`graceMode` in `src/server/mixes/schema.ts`; `tests/unit/savedMixSchema.test.ts`.
- [x] **Step 7:** Implement partial/full grace calculations. Completed before audit: interest-only and full-deferral paths in `computeTrackResult`; grace tests in `tests/unit/amortization.test.ts`.
- [x] **Step 8:** Separate first payment from representative payment and PTI behavior. Completed before audit: `firstAmortizingPayment` feeds affordability; compare uses the average payment for suggested income; covered by `tests/unit/compare.test.ts`.
- [x] **Step 9:** Define and validate monthly CPI and rate-reset forecast inputs. Completed before audit: annual CPI is converted to a monthly geometric factor and reset cadence/step inputs are validated; `tests/unit/forecast.test.ts`. Note: CPI is a single annual assumption, not a per-month editable grid.
- [x] **Step 10:** Apply monthly assumptions in the calculation engine using the documented event order. Completed before audit: reset first, then CPI drift, then interest and payment, documented in `computeTrackResult`; reset/grace/CPI tests pass.
- [x] **Step 11:** Show forecast assumptions and the exact calculation path. Completed before audit: `ForecastSection` states the reset and CPI assumptions and renders charts plus tables.
- [x] **Step 12:** Add full-mix and full-track payoff events, initially internal-only. Completed before audit: prepayment allocation/plan logic in `src/lib/prepayment.ts`; covered by allocation tests.
- [x] **Step 13:** Add partial prepayment modes: shorten term and reduce payment. Completed before audit: `partialPrepaymentOutcomes` and both modes shown in `PrepaymentSection`.
- [x] **Step 14:** Keep fee-dependent payoff prototypes gated until the statutory fee model is verified. Completed before audit: the gate is satisfied because the fee model was verified and released in Steps 15-17.
- [x] **Step 15:** Verify official early-repayment fee rules and worked examples. Completed before audit: Banking Order (2002, 2014 amendment) and BOI circular 2103 documented in `prepayment.ts`; BOI worked example (NIS 23,805 gross, NIS 16,664 after reduction) reproduced in `tests/unit/prepayment.test.ts`.
- [x] **Step 16:** Implement and validate supported statutory fee calculations. Completed before audit: היוון discounted fee, origination cap, age tiers, prime/annual-reset/exit-station exemptions, operational, no-notice and CPI-compensation extras. Unsupported: the extra משלימה/מוכוונת reduction tiers.
- [x] **Step 17:** Release the supported payoff flow with explicit fee components. Completed before audit: `PrepaymentSection` shows gross fee, after-discount fee and each add-on component separately.
- [x] **Step 18:** Add baseline/candidate cash-flow comparison metrics. Completed 2026-11-20: `src/features/compare/cashflow.ts` diffs the combined monthly schedules (payment, interest, CPI indexation, one-time costs, remaining balance, cumulative net cash flow) over the shorter term. The baseline is the first priced mix; every other priced mix is a candidate. `ScenarioResult.monthlySchedule` now exposes the shared monthly rows. Rendered as the `compare-cashflow` section, cash-flow-only with remaining debt as its own row. Tests: `tests/unit/cashflow.test.ts` (6), compare e2e 37/37.
- [x] **Step 19:** Add fee-aware cumulative savings and break-even analysis. Completed 2026-11-20: cumulative savings start from the one-time-cost difference and add each month's payment difference; the first non-negative month is the break-even point, month 1 means immediate, and a curve that never reaches zero says so explicitly. Cash-flow-only by design, with the terminal balance reported separately so a longer term cannot read as savings. Unit tests cover positive, crossing, never, immediate-fee and shorter-horizon cases.
- **Decision note (Step 19/21):** the baseline convention is temporary. When Step 20 adds the existing mortgage, the baseline should become that selected existing mortgage instead of the first priced mix; the saved-comparison schema already anticipates a selected baseline but does not persist one yet.
- [x] **Step 20:** Model the existing mortgage while preserving historical reset dates. Completed 2026-11-20: `src/features/refinance/existingMortgage.ts` defines the separate `ExistingMortgage` / `ExistingMortgageTrack` schema with current and original balances, remaining payments, contracted rate data, reset cadence, next and last reset dates, historical resets (validated in ascending order), linkage tied to the track type, method, grace, maturity, and `dataStatus`. Missing values are required `null`s, never zeroes or guesses; a payoff total is produced only when every balance is known. Tests: `tests/unit/existingMortgage.test.ts` (6). Persistence and UI are intentionally not wired yet.
- [x] **Step 21:** Build and compare a proposed refinance without modifying the existing mortgage. Completed 2026-11-21: `/refinance` and `/en/refinance` keep the existing mortgage separate and support up to `MAX_MIXES` (3) named proposals, each with up to six tracks, percentage shares, rates, terms, repayment methods, its own verified payoff fee and cash/capitalized fee mode. A tab switcher above both columns edits one proposal at a time without breaking the existing/proposed row alignment; `computeRefinanceSet` prices every proposal against the same existing side and the page renders one comparison card per ready proposal (payment, remaining interest, fee delta, net cash-flow delta, break-even). An incomplete proposal no longer hides the keep side or the other proposals. Reset-aware projection: `projectedResetMonths` aligns each existing track to its recorded next reset date (or last reset plus cadence, rolled forward by whole cadences) counted from today's as-of payment; proposed variable tracks use their own new cadence; one stated cumulative `resetStepPercent` applies to both sides, is bounded, and defaults to 0. A proposal with no entered fee is labelled as possibly incomplete rather than financially complete. Saved plans use `saved_refinances` snapshot version 2 (existing tracks, proposals, shared assumption); the server normalizes version 1 plans to one unnamed proposal on read, and writes require version 2. Owner scoping, the four-plan cap, and account-deletion purge are unchanged. Tests: reset calendar and hand-computed reset pricing (both sides), multi-proposal pricing and partial-set behaviour, version 2 snapshot validation, version 1 normalization in the repo and schema, profile card counts, and 30 browser tests including two-proposal comparison, tab switching, save/load, 360/768/1024/1440 widths, Hebrew/English and light/dark. Full unit suite: 88 files / 1,250 tests.
- [x] **Step 22:** Add explicit full and partial balloon schedules. Completed 2026-11-26: the track input takes `balloonPercent` (null or 0 = none, 100 = full, 0 < p < 100 = partial); `computeTrackResult` carries the balloon share untouched, amortizes only the rest with the chosen method, settles the remainder in the final period, and reports `balloonPercent`/`balloonAmount`. A grace period plus a balloon is refused rather than guessed. Refinance passes balloons through both sides, reports `balloonDue` per side, and adds a stated caveat that a cash-flow break-even is not a full-payoff figure when either side leaves a balloon. Existing and proposed refinance tracks expose the percentage with Hebrew and English keys and a plus/minus-safe hint; the maturity balloon is shown in the result cards. Storage: snapshot version 3; versions 1 and 2 normalize on read with no balloon, writes require version 3, and the API bounds are 0 < percent <= 100. Tests: new `balloonSchedule.test.ts` (full, partial, long-term rounding, indexed CPI balloon, zero/absent, grace refusal and range); refinance and snapshot/version tests; full unit suite 90 files / 1,274 tests; typecheck and lint pass; 45 refinance/proposal browser tests pass at 360/768/1024/1440 in Hebrew and English, light and dark, including a new balloon test. A skeleton-row timing race in the layout helper was fixed by waiting for the saved-mixes row to settle.
  - **Design note (proposed before implementation, for review):**
    - **Model:** add `balloonPercent: number | null` to every proposed and existing track. `null` means no balloon, `100` is a full balloon, and `0 < percent < 100` is a partial balloon. Percent is the only persisted representation; an amount entered in the UI is converted against that track's principal and never stored alongside it. This keeps one authoritative value instead of the interface sketch's two optional fields.
    - **Schedules:** full balloon makes no scheduled principal repayment, so every period pays interest only and the whole opening principal is due at maturity. Partial balloon amortizes `principal * (1 - percent)` over the term with the track's existing method and leaves `principal * percent` due at maturity. A balloon is never inferred from grace, and grace plus balloon on one track stays unsupported until their interaction is defined and tested. A full balloon that rolls unpaid interest into principal is a separate contract and is not claimed here.
    - **Engine order per period:** apply indexation to the linked opening balance, accrue interest, apply scheduled principal to the amortizing share only, then `payment = interest + scheduled principal`. In the final period add the balloon remainder plus that period's interest. The last period absorbs rounding, the same rule `distributeEqually` / `allocatePreset` already follow. The balloon remainder is reported as terminal balance, never as an error or as amortized principal.
    - **Refinance:** the existing side's balloon remainder joins the payoff total used for the fee base, and the proposed side's remainder is shown as an explicit maturity payment. Payment, interest, fee and break-even stay comparable, but break-even is not described as a full-payoff claim when either side leaves a balloon.
    - **Validation:** partial percent must be greater than 0 and less than 100; a balloon may not exceed the balance remaining at maturity; an amortization that would retire principal before maturity is rejected. Zero, exactly 100, exact-maturity and near-maturity values are boundary tests.
    - **Persistence and UI:** snapshot version 3 adds the field and normalizes version 2 plans to no balloon on read; writes require version 3. The track editor exposes the percent only where the contract supports a balloon, the schedule table and its text summary show the maturity payment, and Hebrew/English keys plus RTL/LTR layouts ship together.
    - **Golden tests before wiring the UI:** full balloon (ILS 100,000 at 5% over 24 months pays 416.67 interest monthly and 100,416.67 at maturity, total interest 10,000); partial balloon (same loan, 30% balloon amortizes 70,000 over 24 months and leaves 30,000 due); rounding remainder on the final period; refinance payoff including an existing balloon; and a saved v2 plan normalizing to no balloon.
- [x] **Step 23:** Add staged loan-disbursement events.
  - **Design note (proposed before implementation, for review):**
    - **Model:** one list of `DisbursementEvent { id, trackId, monthIndex, amount }` per proposal. `monthIndex` is 1-based from the as-of payment month, where month 1 is the first scheduled period. It is the only timing representation, so a stored date cannot drift from the schedule. Several events may target the same track and month; they aggregate. No events means today's behavior: the whole approved amount is drawn at month 1, so existing calculations and saved plans are unchanged.
    - **Approved versus drawn:** each proposed track keeps its approved amount, the existing share of the known balance plus any capitalized fee. Events draw against that amount, and the per-track sum may not exceed it. The editor will show approved, drawn and remaining; snapshot version 4 will persist events, and versions 1-3 will normalize to no events.
    - **Event order:** at the start of each period add that month's draws to the track's opening drawn balance, then apply indexation, interest and scheduled principal. This extends the documented reset-first order. Undrawn approved amounts earn no interest and no CPI.
    - **Payments (decided 2026-11-27):** a track with nothing drawn pays zero. After each draw the payment is recomputed on the drawn balance over the remaining term with the track's method, so maturity stays fixed. This matches how the engine already recalculates each period. Interest-only until full draw was rejected because it would leave the stated maturity undefined once draws stop early.
    - **Balloon:** a balloon percentage applies to the drawn principal, and the remainder is still due at maturity. A partly drawn balloon track leaves the balloon share of the drawn amount due.
    - **Refinance comparison:** only proposed tracks carry events. The existing mortgage is already disbursed. The new principal shown remains the approved amount; the compared cash flows use actual payments.
    - **Validation and golden tests:** amount greater than zero, integer `monthIndex` in 1 to term months, an existing track in the proposal, and per-track draws not above the approved amount. Cases: no draw, full draw at month 1, uneven draws, a draw at the final month, indexed and unlinked tracks, and balloon maturity. Hand-check at least two of these before UI work.
    - **First implementation slice:** event validation plus engine support and golden tests. UI and snapshot v4 come second, so no stored data changes before the math is verified.
  - **Completed 2026-11-27:** the refinance editor stores any number of draws per proposal (track, 1-based month and amount), shows approved, drawn and remaining totals, and validates track membership, month bounds, positive amounts and per-track approved ceilings on each draw row itself rather than only in the footer. A partial balloon combined with draws stays refused. `computeRefinance` forwards each proposal's draws to `computeTrackResult`; omitted draws keep the old full draw at month 1, an explicit staged plan leaves tracks without their own events undrawn, only drawn capital accrues CPI and interest, and a full balloon settles the drawn amount at maturity. The new-principal card keeps showing the approved amount, and the payment card uses the payment in the final draw month so a plan with no month-1 draw does not read as a zero payment; `monthlyPayment` still carries month 1 for schedules. Snapshot version 4 stores events by proposed-track index (`trackIndex`, `monthIndex`, `amount`); writes require version 4, versions 1-3 normalize to no draws, and the API caps a proposal at 120 draws. A plan with draws is not saved while an existing balance is unknown, because the approved amount cannot be checked yet. Tests: `disbursement.test.ts` (7), `stagedDisbursement.test.ts` (7), new projection, snapshot, schema and repo draw cases, and the full unit suite at 94 files / 1311 tests; typecheck, lint and the production build pass; 63 refinance/proposal browser tests pass at 360/768/1024/1440 in Hebrew and English, light and dark, including save/reload of draws and a no-overlap check against the fee controls.
- [x] **Step 24:** Add verified cash-flow and advisor metrics.
  - **Design note (proposed before implementation, for review):**
    - **Effective annual cost:** the internal rate of return of the side's dated cash flows, converted from the monthly root with `(1 + r)^12 - 1`. The existing balance, or each draw at its own 1-based month, is money received; every monthly `paid` row is money paid in that month. Because `paid` includes CPI indexation and any balloon settlement, both are inside the rate rather than added separately.
    - **Fee treatment:** the verified payoff fee is a month-0 outflow in both fee modes. Cash mode funds the balance and pays the fee from it; capitalized mode funds the balance plus the fee and then removes the fee, so both modes reach the same net proceeds and the fee is paid by the borrower, never treated as money received.
    - **Duration:** Macaulay duration of the repayments only, in months, discounted at the solved monthly rate. At that rate the present value of repayments equals the funded amount, so the weights add up to the money lent. The page shows whole months.
    - **Single-root rule:** a rate is shown only when the net dated flows change sign exactly once. Staged draws whose later inflows outrun the payments can reverse sign more than once, which admits more than one internal rate; the metric reads "not available" there instead of selecting a root silently.
    - **Deferred by definition, not omitted by oversight:** return per shekel already has a horizon-tested expression in the cash-flow delta and break-even (Steps 18-19), and a second per-shekel figure would need its own stated horizon. Market spread is not offered because the comparison has no current market-rate series to measure against, and the existing record's bank margin is not a market spread, so the two are never interchanged.
  - **Completed 2026-11-28:** new `src/features/refinance/metrics.ts` solves the monthly IRR by bisection (200 steps, reported only for single-sign-change flows) and derives Macaulay duration; `computeRefinance` attaches `metrics` to each side summary from the same combined monthly rows the comparison already sums, with the fee as a month-0 outflow in both fee modes. The refinance cash-flow card now shows an effective cost and weighted duration for the existing mortgage and the active proposal, with a stated definition in Hebrew and English; the table is fixed-layout so it cannot widen the page at 360px. Every offer in the proposal comparison grid also carries its own cost and duration, so offers can be read side by side without switching tabs. Tests: `refinanceMetrics.test.ts` (7 hand-checked cases: full balloon at exactly 1% monthly, equal-principal schedule, 2,000 fee raising 12.6825% to 17.1388% with PV reconciliation to 98,000 net, CPI-inclusive cost, same-month netting, undefined-rate cases, multiple-root refusal), a refinance integration case (existing 6.1678%, fee-bearing 4% proposal about 4.52%), and the full unit suite at 95 files / 1319 tests; typecheck and lint pass; production build passes; the updated refinanceProposal browser spec passes 49/49 at 360/768/1024/1440 in Hebrew and English, light and dark. The other refinance and compare browser specs were not re-run in this pass.
- [x] **Reference-mix corpus (2026-12-09):** extend the verified example data beyond bank pre-approvals. The five published mix tables in the supplied `examples/` captures (Mashkanta Guru, 29/11/2026: 915k with 5 tracks, 850k with 4, 1.05m with 4, 2.7m with 3, 600k with 3) are transcribed into `src/data/referenceMixes.ts` with every printed amount, term, annual rate and first-month payment, and are loadable as unsaved work from a new "תמהילים להשוואה" list in `SampleQuotesMenu`. That list names the source and date and states that it is not a recommendation by this site. Tests: `tests/unit/referenceMixes.test.ts` (33) reproduces all 19 published first payments within 5 agorot, each mix's first payment as the sum of its tracks, the loan sums, unchanged first payments under the default CPI assumption (month 1 applies no indexation), the 6-track and 30-year limits, and the 2/3 variable-share cap; full unit suite 141 files / 1728 tests; typecheck and lint pass; `e2e/tests/ui/calculator/layout.spec.ts` 9/9 at 360/800/1440 in Hebrew and English, light and dark, including a new load test and the reference-card alignment check. Deliberately not used: the captured bank average-rate table (the rates page already reads the official Bank of Israel workbooks), the unnamed tool's 30-year rate and inflation forecast curve (not an official forecast, and the app must not present one as such), and the bank workflow/CRM screenshots (they belong to Steps 36 and 38). The 798,300 table is excluded because its 60,000 line is a grant that pays no monthly amount, a concept the engine does not model. **Resolved 2026-12-09:** the 850k table prints no linkage for its "זכאות מסובסדת" track, so it was checked against the product rather than the table. The Ministry of Housing eligibility loan is a fixed-rate CPI-linked loan by law, priced 0.5% under the Bank of Israel average for CPI-linked mortgages and capped at 3% (Bank Hapoalim's mortgage-types page, Discount Bank's eligibility page, Bizportal 2026-07-08), and the published eligibility rates for 25+ year terms are 2.69-2.73%, matching the printed 2.72%. The track is therefore stored as `fixedIndexed`, and `tests/unit/referenceMixes.test.ts` now asserts it prices as indexed; its published first payment remains linkage-independent and still verifies.
- [ ] **Step 25:** Add reviewed OCR extraction for in-principle approvals and payoff statements.
  - **Status 2026-12-20: manual/pasted review path implemented; real OCR not started.** `src/features/refinance/documentReview.ts` parses an untrusted candidate under a per-field rule (money, percent, term months, reset months, dates in `DD/MM/YYYY` or `YYYY-MM-DD`) and returns a failure reason instead of a default, so an unreadable payoff balance stays unknown rather than 0. `applyReviewedFields` writes only the track and field a candidate names, rejects both readings when two candidates for one field disagree, is idempotent, and reports every rejection; `appendSourceDocumentIds` keeps provenance unique and within the schema cap. Private owner-scoped upload exists in `src/server/refinances/documents.ts` and `/api/refinances/documents`, and `RefinancePage` has the review screen with explicit apply. Tests: `tests/unit/documentReview.test.ts` (40, hand-checked money and date cases, every apply guarantee and the saved-plan provenance helpers). Still blocking real OCR: sample documents to build the bank label mapping against (the repo has no PDF fixtures, and the `examples/` captures are table screenshots, not approvals or payoff statements) and an approved OCR provider. As of 2026-12-30 an applied field shows its source document (filename) under the existing track card (`recordAppliedFieldSources`, `clearFieldSources`, `dropTrackFieldSources`), cleared when that field is edited by hand, its track is removed or another plan is loaded. Saved plans keep this provenance: snapshot version 4 carries an optional `fieldSources` array of `{ trackId, field, documentId, filename }` (default empty, so older plans load without it); on save only tracks still present are written, removing an upload clears its document id but keeps the filename note, and reopening a plan restores the source lines. `appendSourceDocumentIds` stays unwired because the saved snapshot stores provenance per track and field instead of one document list. Applying a reviewed value also updates the visible number field: before the 2026-12-30 fix the input kept its old text while the calculation state changed. The proposal below is the remaining OCR shape.
  - **Design note (proposed before implementation, for review):**
    - **Scope:** two document kinds, אישור עקרוני and יתרת סילוק/פרעון. First slice handles digitally generated PDFs and clear phone photos. Arbitrary document types, handwritten annotations, and bank formats without a fixture stay out of scope, and the UI says so rather than attempting a guess.
    - **Pipeline:** upload -> owner-scoped private storage -> OCR -> candidate fields carrying source page, bounding box and confidence -> review screen -> explicit accept -> staged diff -> explicit apply into the existing-mortgage draft -> the user still saves. Nothing is auto-applied, and accepting a document never writes into a track the user did not name.
    - **Model:** `DocumentImport { id, userId, kind: 'approval' | 'payoff', fileId, filename, contentType, pageCount, createdAt, status }` and `ExtractedField { importId, target: { trackIndex, field } | { documentField }, rawText, page, box, confidence, status: 'unknown' | 'candidate' | 'accepted' | 'rejected', editedValue }`. Fields map 1:1 to `ExistingMortgageTrack` (balance, original amount, rate, reset cadence, next reset date, linkage, method, maturity) plus the payoff total. A field the extractor cannot find is `unknown`, never 0, and the review screen shows it as missing rather than pre-filling a default.
    - **Apply rules:** the review screen shows only the fields being applied and the exact before/after values. Amounts go through `parseAmountText`, dates are normalized and refused if ambiguous, and unparseable values return to `unknown` with the raw text visible. Multiple payoff statements append tracks or merge only when the user picks the target track, so one document cannot overwrite another.
    - **Storage and privacy:** documents are sensitive personal data. Bytes go into Mongo beside the existing shop-image pattern but behind a private route that requires a session and an owner check on every read (the shop image route is deliberately public and cannot be reused). No document text in logs, hard caps on size, pages and per-user count, deletion with the document, the import and the account, and an explicit retention statement in the UI.
    - **Provider (a real dependency choice):** all three managed options support Hebrew OCR. Amazon Textract lists Hebrew only in its category 3 set, which excludes `AnalyzeDocument` Forms/Queries, so Hebrew key-value extraction would be weaker; Azure Document Intelligence (Read/Layout, Hebrew `he`) and Google Document AI Enterprise OCR (Hebrew `iw`) both return per-word confidence. Recommendation: Azure Read for the first slice, since it returns layout and confidence without a language hint. Any provider means the file leaves the server, so the upload step must state that before the file is sent. If the answer is no third party, the fallback is the same review model fed by manual entry and pasted text.
    - **Fixtures and verification:** the mapper is a pure function over OCR text, tested against golden text fixtures with no network, per supported bank variant (Mizrahi, Leumi, Discount/Hapoalim). Cases: every field found, one field missing, two statements merged, unparseable amount, wrong-owner read refused, apply touches only the named track. Ask for 1-2 redacted documents of each kind per bank before adding that bank's mapping.
    - **Sources checked 2026-12-09:** AWS Textract supported-languages page (Hebrew category 3), Azure Document Intelligence language support (Hebrew `he`), Google Document AI processor list (Hebrew `iw`).
- [x] **Step 26:** Add verified bank-anchor refresh and an explicitly indicative rate-suggestion model, if reliable data supports it.
  - **Completed 2026-12-20:** `src/server/rates/PrimeRateService.ts` fetches the official Bank of Israel key rate, validates it, calculates prime as key rate plus 1.5 percentage points, caches for six hours, and falls back to the last good snapshot marked stale or returns unavailable with null rates. `GET /api/rates/prime` exposes the normalized snapshot; the calculator shows prime rate, publication date, source link and stale/unavailable status on prime tracks. The existing typical prime margin placeholder is now labelled as a dated market indication, not a bank quote, with its source. Non-prime anchors stay manual because no reliable public per-bank feed exists; no broader rate-suggestion model is added. Tests: `tests/unit/primeRate.test.ts` (15: hand-checked prime sums, payload parsing, cache, stale fallback, unavailable result, route contract) and `tests/unit/marketMargin.test.ts` (typical-margin disclosure helper). Live-data browser spec 7/7; home-page spacing fix viewed at desktop and mobile widths in dark mode.
- [x] **Step 27:** Add a combined-loan/merge view that preserves each source schedule and does not bypass track limits.
  - **Completed 2026-12-20:** new `/combined` and `/en/combined` pages let a signed-in user select two or more saved mixes. `src/features/combined/combinedLoans.ts` computes each source independently with the shared amortization engine, preserves its label, tracks, reset cadence, CPI assumption and source link, then sums monthly and yearly rows on a common month-1 timeline. Each source is capped at `MAX_TRACKS` and never flattened; the combined view has no single-mix limit and never mutates a saved mix. Invalid sources block the combined total instead of silently dropping data. The calculator tools menu links to the new page. Tests: `tests/unit/combinedLoans.test.ts` (7: coexistence of terms, reconciliation of totals, monthly/yearly sums, no source mutation, two-source minimum, per-source `MAX_TRACKS` cap, invalid track handling), new `e2e/pages/CombinedPage.ts` and `e2e/tests/ui/combined.spec.ts` (3 browser tests at desktop and 390px, Hebrew and English); screenshots checked in Hebrew desktop dark and English mobile light. Assumption disclosed on the page: all selected loans start at month 1 because saved mixes do not store an origination date; 2% annual CPI matches the calculator fallback; transaction costs remain in their source mixes.
- [x] **Step 28:** Add the Ministry of Housing eligibility workflow using current official rules/source data.
- [x] **Step 29:** Add the advisor/deal overview, case notes and consent-based support-ticket flow where in scope. Completed 2026-12-21: `/client` and `/advisor` now share a deal workspace built from the signed-in user's own saved mix, with owner-scoped dated case notes and opt-in support tickets. `src/features/advisor/dealOverview.ts` derives property value, equity (entered, or property minus loan when equity was left blank, marked as derived), income, loan total, first monthly payment, purpose and track lines from the stored scenario and the shared `summarizeSavedMix` engine; missing values stay null (shown as "not entered") and an older mix saved without a scenario still shows its loan summary with a note. `case_notes` is scoped by `userId` + `mixId`: GET/POST `/api/cases/[id]/notes` and PATCH/DELETE `/api/case-notes/[id]` re-check the owned mix and answer 404 for foreign or malformed ids, writes are rate-limited (30/min), notes carry createdAt/updatedAt, deleting a saved mix removes its notes, and account deletion purges `case_notes`. `support_tickets`: GET/POST `/api/support-tickets` (5/hour); a ticket may carry case data only with an owned `mixId` and explicit `consent: true` (otherwise 400 `consent_required`), the strict schema rejects a client-supplied snapshot, and the server rebuilds the exact shared snapshot from the owned mix with the same overview module. The snapshot is stored immutably on the ticket; the UI shows the exact fields that will be sent, and the ticket is emailed to the existing contact inbox with the account as reply-to (best-effort: the ticket stays stored when mail is unavailable or fails, and `deliveredAt` is stamped only after the provider accepts). `support_tickets` are purged on account deletion; deleting a mix does not delete an already-sent ticket snapshot. UI: `DealWorkspace` (case picker and overview), `CaseNotesSection` (add, dated list, inline edit, confirmed delete), `SupportTicketPanel` (opt-in case checkbox, preview, consent checkbox, own ticket list); he/en keys in both language files; theme tokens and logical CSS. Tests: `dealOverview.test.ts` (7), `caseNotesRepo.test.ts` (6), `supportTickets.test.ts` (6), `supportTicketEmail.test.ts` (4), `caseRoutes.test.ts` (16), `supportTicketNotify.test.ts` (4), i18n parity; full unit suite 170 files / 2052 tests; typecheck, lint and production build pass. Not run: a signed-in browser pass for the new workspace (RTL/LTR, light/dark, 360px) because the e2e suite has no real session fixture; check it when signed in as a seeded client/advisor. Note for Step 36: a case is still the owner's own saved mix; advisor-to-client assignment and sharing are not added yet, so no cross-user access exists.
- [x] **Step 30:** Complete modular client reports, report-language coverage, and rate-validity notifications. Completed 2026-12-21: reports are generated from the same persisted input snapshots the UI uses and recalculated by the shared engine, never from stored numbers. `src/features/reports/reportModel.ts` builds a single-mix report (current calculator snapshot or saved mix), a 1-on-1 comparison report for two scenarios, and a multi-mix comparison report for three or more from `ComparisonSnapshot`; both compare builds call the shared `computeScenario` and `compareCashFlows`, and the single build reconciles with the calculator store after loading the same saved mix. Optional modules are yearly amortization schedule, monthly amortization schedule and advisor metrics (weighted rate, cost of credit, payback ratio, variable share, peak payment and year, 5-year balance, payment per ₪100k, recommended income, and comparison cash-flow deltas with break-even); inputs, assumptions (2% flat CPI, nominal/12 interest, one-time fees excluded from payments, PTI/DTI limits, 24-day rate-validity rule with source URL) and the disclaimer are always rendered, including when every module is off. `reportHtml.ts` renders one standalone printable HTML document with inline styles, logical CSS, `rtl` for Hebrew and `ltr` for English, escaped user labels/links, a print/save-as-PDF button, and no NaN/Infinity output for empty or error scenarios. `ReportButton.tsx` adds the report dialog (module checkboxes, download HTML, open/print) to the calculator results and compare page header; Russian stays unsupported because only `he` and `en` are enabled, and report copy was added to both language files. Rate-expiry alerts: `src/lib/rateExpiryAlerts.ts` derives due alerts from the verified 24-day rule with explicit issue and expiry dates, firing in the existing 3-day urgency window and once in the 7 days after expiry (`RATE_ALERT_EXPIRED_WINDOW_DAYS = 7`, a notification freshness bound, not a regulatory figure); blank, impossible, future, comfortably valid and older-than-7-days-expired dates never fire, and revalidation rejects offers whose approval date changed or left the window. `src/server/notifications/rateAlerts.ts` sweeps saved mixes and saved comparisons (owner-scoped, projected fields only), sends one digest per account through the existing Resend mail setup, records every alert in `rate_expiry_alerts` under a unique `(userId, dedupeKey)` index (dedupe per offer, approval date and stage), retries failed digests up to 3 attempts, reclaims abandoned claims after 15 minutes, re-reads the offer before sending and marks stale claims without mailing, skips accounts with no valid email, and purges the collection on account deletion. `POST /api/cron/rate-alerts` is POST-only with the existing constant-time `CRON_SECRET` gate (503 unset, 401 wrong, generic 500); the existing hourly `shop-reconcile.yml` workflow now calls it as an `if: always()` step and `.env.example` notes the shared secret. Email copy is in `rateAlerts.email` in both languages; the email language comes from the account's `locale`/`language` field when it says English, otherwise Hebrew because the site has no profile language preference yet. Note for Step 41: these expiry emails are transactional for saved account offers, not opt-in marketing subscriptions; opt-in preferences and unsubscribe belong to that step. Tests: `reportModel.test.ts` (9: hand-checked 100,000/5%/10y annuity figures, schedule sums to totals and closes, reconciliation with calculator and comparison stores, 1-on-1/multi modes, validity dates, empty/error safety), `reportHtml.test.ts` (7: directions, language copy, always-on assumptions, module toggles, escaping, warnings, no NaN), `rateExpiryAlerts.test.ts` (8: boundaries, invalid/future/stale dates, dedupe, revalidation), `rateExpiryEmail.test.ts` (4), `rateAlertsNotify.test.ts` (9: digest contents, dedupe, expiry stage, retries and attempt cap, stale/invalid dates, missing email, mail-off no-op, ObjectId owners, limit, purge), `rateAlertsCronRoute.test.ts` (4); full unit suite 176 files / 2093 tests, `npm run typecheck`, `npm run lint` and `npm run build` pass. Not run: a browser pass for the new report dialog/button (RTL/LTR, light/dark, 360px) and a live cron mail delivery (requires `CRON_SECRET`, a verified mail sender and a deployed scheduler); check both after signing in and deploying.
- [x] **Step 31:** Audit and implement secure account/profile roles and record ownership using existing auth and MongoDB patterns. Completed 2026-12-21: audited the Better Auth/Mongo stack, the saved-work, refinance-document, case-note, support-ticket and shop repositories, all API routes and server actions. The role ladder remains `client < advisor < admin` with `toRole` defaulting missing or forged values to `client` and sign-up unable to set a role; `admin` is the platform operator needed for shop admin pages/actions and public-comment moderation (not a customer organization role), advisor access beyond the signed-in account's own records waits for Step 36 explicit case assignment/sharing, and organization-admin permissions are deferred because no organization or share model exists yet. Documented the role matrix, enforcement rules, public/token routes, collection ownership/deletion policy, schema/legacy-read rules and logging rules in the new `docs/SECURITY.md` section `Roles, ownership and audit (Step 31)`. Fixed gaps found in the audit: account deletion (`src/server/auth/deleteAccount.ts`) now also purges `shop_addresses`, `shop_wishlists`, `shop_discount_user_counts` and signed-in `shop_review_votes` (`voterKey: user:<id>`) while retaining public comments/reviews and financial orders/redemptions; guest-order claiming (`src/app/api/shop/orders/claim/route.ts`) now requires a verified session email so an unverified sign-up cannot take over someone else's guest orders, delivery data or review eligibility; duplicate-sign-up warnings mask addresses through `src/lib/redact.ts`; both cron routes log only the error name so an error message cannot leak an address or database detail. Added the append-only `audit_logs` store (`src/server/audit/log.ts`) with fixed action names, a metadata allowlist that drops sensitive keys and caps lengths/strings, and best-effort `recordAuditEvent` that never blocks an already-completed change. Wired audit records for account deletion and first-password set, support-ticket creation (including whether a case was shared), and all admin shop actions for order fulfilment/refunds, review moderation, stock, discounts, product changes and subscriber broadcasts. No new dependency or schema migration was needed; saved snapshots remain normalized on read so legacy rows stay readable. Tests: new `tests/unit/accessPolicy.test.ts` (13 tests) covers negative access for saved mixes, saved comparisons, private refinance documents, addresses, wish lists, support tickets, shop reviews and comments plus admin moderation, account-deletion purge scope, audit metadata sanitizing, actor normalization and email masking; new `tests/unit/shopOrderClaimRoute.test.ts` (3 tests) covers signed-out, unverified/missing-email and verified order claiming; updated existing action-route mocks and `authAccountFlows.test.ts` assertions for audit writes, and the cron route test asserts the serialized error detail is not logged. Full unit suite 178 files / 2109 tests, `npm run typecheck`, `npm run lint` and `npm run build` pass. Existing login and account-deletion integration tests pass. No UI changed in Step 31, so no browser pass applies; Step 29 and Step 30 signed-in RTL/LTR, light/dark, 360px browser passes remain pending.
- [x] **Step 31A:** Add distinct public, client, professional and shop route shells/layouts/navigation inside the existing site, preserving current URLs and applying server-side access checks. Completed 2026-12-21: `src/lib/siteAreas.ts` classifies every locale-stripped path into public, client, professional or shop (lookalike prefixes such as `/profiles`, `/shopping` and `/administrator` stay public), selects area navigation (public links unchanged; client gets portal-focused links; professional shows the admin console only to admins; shop is product-focused and never shows admin controls) and records which areas show market strips, shop actions and footer. `SiteChrome` renders the Indexes/Markets strips only on public and shop pages, hides the public footer on the client and professional workspaces, passes the area to `Navbar` and `Footer`, and marks `<main>` with `data-site-area`; small CSS overrides zero the strip-height variables inside workspace shells so `.below-chrome` still clears the navbar exactly. `Navbar` uses the area nav items, hides the wishlist/bag controls outside public/shop and hides admin shortcuts/badges on shop pages; the shop uses its own compact footer; `GatedArea` no longer nests a second `<main>`. New nested route layouts under `(he)` and `(en)/en` for `/client`, `/advisor` and `/profile` call `src/server/auth/areaGate.ts` (`requireSignedInArea`, `requireAdvisorArea`) so the whole route segment is guarded server-side with exact locale login redirects and non-advisor redirects to the client area; existing page checks and admin page/action `requireAdminSession` checks stay in place as defense in depth. Added `nav.clientArea`, `nav.professionalWorkspace` and `nav.adminConsole` to both `src/i18n/he.ts` and `src/i18n/en.ts`. Tests: new `tests/unit/siteAreas.test.ts` (14 tests) covers area classification, lookalike prefixes, area capabilities, nav selection and active matching; new `tests/unit/areaGate.test.ts` (5 tests) covers signed-out/invalid-role redirects and advisor/admin admission; `tests/unit/siteChrome.test.ts` updated (8 tests). Full unit suite 180 files / 2129 tests, `npm run typecheck`, `npm run lint` and `npm run build` pass. Targeted browser pass: public nav and footer, English/Hebrew shop navbar readability and signed-out `/client` + `/advisor` redirects pass; the full signed-in RTL/LTR, light/dark, 360px visual pass remains pending because the e2e suite has no real session fixture.
- [x] **Step 31B:** Refactor the large global stylesheet into a documented, staged CSS architecture without changing visual behavior or adding a styling dependency. Completed 2026-12-22: split the 15,291-line `src/styles/globals.css` into ordered slices, all under `src/styles/`: `base.css` (Tailwind directives and heading defaults), `loader.css`, `tokens.css`, `site.css`, `navigation.css`, `services.css`, `calculators.css`, `charts.css`, `schedule.css`, `responsive.css`, `narrow-phone.css`, `dark-theme.css`, `compare.css`, `shop.css`, `shop-admin.css`. `globals.css` is now a documented entry point with the explicit `@import` order and a slice ownership map. The rules moved unchanged, in original source order, with no selector or specificity edits. Added `scripts/postcss-inline-imports.cjs` and wired it before Tailwind in `postcss.config.js` so the local imports are inlined into one PostCSS root. This keeps Tailwind's variant utilities after the legacy rules, which is their original cascade position; without it Tailwind emitted them before the imported slices. No dependency was added. Validation: `npm run build` passes; the single production CSS chunk is 250,417 bytes with the same SHA-256 (`92b2e5b5c0dd9b31b3ad31df8243fd5129c2b4b35a2575af25ff4fd87de2a7f4`) as the pre-split baseline. `npm run typecheck` and `npm run lint` pass. Full `npm test`: 180 files / 2,129 tests passed. Focused Playwright production-build pass: `theme.spec.ts` 10/10 passed, and `VISUAL_QA=1 qa-visual.spec.ts` 17/17 passed (Hebrew/English at 360px, 1024px and 1280px, light/dark auth shell).
- [x] **Step 32:** Persist the consumer's mortgage, other loans, pension/retirement records, insurance and chosen household-finance details. Completed 2026-12-22: added the private manual financial profile (`src/server/profile/schema.ts`, `src/server/profile/repo.ts`, collection `financial_profiles`, one document per Better Auth user id with a unique `userId` index). Sections: mortgages (label, optional lender, app track type, balance, optional rate/payment/reset date/end date), other loans, pension/retirement (balance, optional monthly contribution), insurance (provider, premium, renewal date), property value/equity source values and household income. Each record stores `provenance`: `source`, `asOfDate` and `lastVerifiedAt`; the server stamps `source: 'manual'` (client-sent source and unknown keys are rejected) so no import/OCR/verification is implied, and every missing optional value stays `null`, never 0. `GET/PUT/DELETE /api/financial-profile` and `GET /api/financial-profile/export` (JSON attachment, `no-store`) derive the owner only from the session, rate-limit saves (30/min), validate strictly with Zod (finite bounded amounts, real dates, section caps, unique entry ids) and audit saves/deletes with per-section counts only. Added `financial_profiles` to `ACCOUNT_OWNED_COLLECTIONS` so account deletion purges it, and documented the collection in `docs/SECURITY.md`. UI: `FinancialProfileSection` on `/profile` lists all six sections with add/edit/delete entry modals, whole-profile delete confirmation, export link and visible source/as-of/last-checked labels, in Hebrew and English with logical-direction styling. Tests: `tests/unit/financialProfileSchema.test.ts` (10), `financialProfileRepo.test.ts` (5, including ownership isolation and purge), `financialProfileRoutes.test.ts` (13, auth/validation/rate-limit/audit/export). Full unit suite 183 files / 2,157 tests passed; `npm run typecheck`, `npm run lint`, `npm run build` passed. Not checked: signed-in browser pass at 360px, light/dark and RTL/LTR, because the e2e suite has no session fixture; manual entry only, no provider import or OCR.
- [x] **Step 33:** Build the personal financial dashboard with balances, remaining terms, payment obligations, renewal/reset dates, source and freshness labels. Completed 2026-12-22: added `src/features/finance/dashboard.ts` (pure, `now`-injected view model) and `src/features/finance/FinancialDashboard.tsx`, rendered above the profile sections on `/profile` when the profile has entries. The dashboard separates assets (property values, pension/retirement balances), liabilities (mortgage and other loan balances), monthly outflows (known mortgage and loan payments and insurance premiums), monthly net income and pension contributions. Every total lists the records it was summed from, each source line links to its record card, and missing values are counted and shown as "not entered" instead of zero. Estimates are labelled: net value shows only when at least one asset and one liability record exist, and estimated equity (property value minus mortgage balances) only when both a property and a mortgage score exist. Notes: remaining term is calendar months to the entered end date (ended / under a month / years+months with Hebrew and English plural keys); upcoming dates list future mortgage resets and insurance renewals earliest first with a 30-day "soon" marker (`UPCOMING_SOON_DAYS`); an attention list flags records with key fields missing, undated records and records whose latest of as-of/last-checked is more than 90 days old (`STALE_AFTER_DAYS`, a UI freshness threshold, not a regulatory figure). Each attention row has an Edit button that opens the existing record editor so users can correct data. Insurance and pension values are not added to mortgage calculations. New bilingual keys live under `financialProfile.updatedAt`, `financialProfile.term*` and `financialProfile.dashboard` in both `he.ts` and `en.ts`. Tests: `tests/unit/financialDashboard.test.ts` (14 tests: totals reconcile to source lines, unknowns stay null, net/equity conditions, rounding, freshness boundary at 90/91 days, undated, upcoming boundaries at today/30/31 days, remaining-term boundaries, term plural formatting in Hebrew and English). Full unit suite 184 files / 2,171 tests passed; `npm run typecheck`, `npm run lint`, `npm run build` passed. Not checked: signed-in browser pass at 360px, light/dark and RTL/LTR, because the e2e suite has no session fixture; the dashboard recomputes "today" when the profile loads or changes, not at midnight while the page stays open.
- [x] **Step 34:** Add an explicit owner-occupied versus investment-property objective and collect relevant constraints. Completed 2026-12-22: added an optional goal profile (`src/lib/mortgageGoals.ts`) stored inside the saved-mix scenario (`goalProfile`, validated strictly by Zod in `src/server/mixes/schema.ts` with bounded amounts, 0-100 vacancy, whole payoff horizon 1-`MAX_YEARS`, strict unknown-key rejection and blank accepted as not entered). The profile captures occupancy (`ownerOccupied` or `investment`), a main goal, monthly payment limit, payoff horizon, cash reserve and risk tolerance; for investment/rental it adds expected rent, vacancy allowance, recurring expenses, insurance and optional tax/other costs. The pure module sums rent after vacancy and declared costs, compares net cash flow before and after the first mortgage payment, calculates rent coverage from effective rent, reports missing assumptions and the fixed omitted-cost list (arnona, income tax on rent, management/letting fees, maintenance beyond entered expenses), and checks limits without recommending a mix or track; gross rent above the payment is never treated as profitability and the 30-year term is labelled a scenario to compare. The calculator store persists and restores the goal profile with the scenario, omits it from the payload while untouched (old mixes and payloads stay unchanged), follows the purchase-purpose default while occupancy is unchosen, and clears it on reset and detach. New collapsed-by-default `GoalProfileSection` in the calculator (Hebrew and English keys under `calculator.goals`), using theme tokens and logical CSS. Tests: `tests/unit/mortgageGoals.test.ts` (19 concrete hand-checked cases including boundaries), `savedMixSchema.test.ts` goal-profile validation cases, `savedMixStore.test.ts` round-trip/reset tests. Full unit suite 185 files / 2,205 tests passed; `npm run typecheck`, `npm run lint`, `npm run build` passed. Not checked: the new panel was not viewed in a signed-in browser at RTL/LTR, light/dark or 360px (the e2e suite has no session fixture).
- [x] **Step 35:** Add calculation-backed mix/track explanations, Spitzer versus equal-principal comparisons, rental stress cases and a verified payoff-priority analysis. Completed 2026-12-22: added `src/lib/mixAnalysis.ts` (pure, shared-engine figures only) and `ScenarioAnalysisSection` in the calculator after the results, shown when valid tracks exist. Per track it explains first/highest payment, total paid, interest, indexation, payback ratio, term, method, payment trajectory and risk/reset/CPI/grace/equal-principal factors, with the calculation assumptions listed. It compares Spitzer and equal principal on identical inputs using `computeTrackResult` and states the fixed-rate/fixed-CPI caveat. From the Step 34 goal profile it shows, for owner-occupied homes, the current scenario as the lower-payment option next to the shortest whole term whose first payment is within the entered monthly limit (blank limit or an impossible limit yields a message, not a guessed term); for investment/rental properties it shows rental cash flow, four stated downside cases (rent down 10%, vacancy up 10 percentage points, first payment under a +1 point rate move on variable tracks, and all three combined), a yearly debt trajectory and listed missing assumptions. The existing prepayment section now adds a payoff-priority table built from its already-priced verified fee rows: rank by fee per shekel, balance, fee, interest and indexation avoided at full payoff, cost over the next 60 months, cash needed and monthly payment removed, with an explicit no-winner/liquidity disclaimer. Rental vacancy unknown leaves vacancy-related stress figures null; missing rent or payment shows not entered. New Hebrew and English keys live under `calculator.analysis` and `calculator.prepayment.priority`. Tests: `tests/unit/mixAnalysis.test.ts` (21 hand-checked cases: exact 12,000/12%/1y and 100,000/4.8%/30y comparisons, term search boundaries, rental shocks and boundaries, debt trajectory, payoff priority reconciliation and exempt-track ranking). Full unit suite 186 files / 2,226 tests passed; `npm run typecheck`, `npm run lint`, `npm run build` passed. Not checked: the new analysis panel and payoff-priority table were not viewed in a signed-in browser at RTL/LTR, light/dark or 360px (the e2e suite has no session fixture).
- [x] **Step 36:** Expand the advisor overview into a secure CRM workspace with client cases, pipeline, assignment and controlled team sharing. Completed 2026-12-22: added a separate `advisor_cases` record that links the client account and one existing `saved_mixes` document; the case stores only workflow fields (status, stage, next action, assignee, explicit collaborators and visible history) and reads deal figures live from the client saved mix, never a copy. Strict Zod input schemas and pure access helpers live in `src/server/crm/schema.ts`; Mongo access in `src/server/crm/repo.ts` reloads the case on every request and authorizes from the stored client/assignee/collaborator ids and revoked status, so revocation, reassignment and collaborator removal apply on the next request. A signed-in client shares one of their own mixes by advisor email with explicit consent; the assigned advisor accepts the pending case. An admin can create an active case for a client (with an admin-only client mix lookup) and can view every case. The assigned advisor or an admin can update stage and next action, reassign (removing old access), add or remove collaborators, and add dated case notes; collaborators get read and notes only. Per-advisor pipeline stages (`advisor_pipelines`, defaults `new`/`documents`/`offers`/`submitted`/`approved`/`closed`) support rename, add, reorder and remove, and a stage used by a non-revoked case cannot be removed. New API routes: `/api/advisor-cases` (list/create), `/api/advisor-cases/[id]` (detail/update), `/accept`, `/collaborators`, `/collaborators/[advisorId]`, `/notes`, `/client-mixes` (admin), `/api/case-shares` (client list) and `/api/case-shares/[id]` (revoke), plus `/api/advisor-pipeline`; all use session-derived actors, role checks, strict validation, rate limits and audit records. `/advisor` now renders the CRM workspace with search/pagination, live deal summary, workflow, sharing, history, notes, pipeline editor, admin case creation and curated official quick links (Bank of Israel, gov.il and verified bank mortgage pages); `/client` adds a share panel with status and revoke. `case_notes` gained `authorId`; deleting a mix removes its case, and account deletion purges cases, pipelines and authored notes. New Hebrew and English keys live under `caseWorkspace.share` and `crm`; the client notes hint now says notes are shared with advisors on the case. Tests: `crmSchema.test.ts` (12), `crmRepo.test.ts` (13) and `crmRoutes.test.ts` (16). Full unit suite 189 files / 2,267 tests passed; `npm run typecheck`, `npm run lint` and `npm run build` passed. Not checked: the new CRM workspace and client share panel were not viewed in a signed-in browser at RTL/LTR, light/dark or 360px because the e2e suite has no session fixture.
- [x] **Step 37:** Add configurable tasks, reminders, workflow automation and advisor productivity reports. Completed 2026-12-23: added `advisor_tasks`, `advisor_task_templates`, strict Zod input schemas and pure time/report helpers in `src/server/crm/tasks.ts`, and Mongo access in `src/server/crm/tasksRepo.ts` that reloads the task's case and recomputes access on every request (assigned advisor and admins manage, collaborators read, the client reads tasks on their own case read-only). Tasks support title, notes, optional case-pipeline stage, owner (an advisor or admin with case access), due time, time zone, priority, status, one email reminder and reminder delivery state. Routes: `GET/POST /api/advisor-cases/[id]/tasks`, `GET /api/advisor-tasks`, `PATCH/DELETE /api/advisor-tasks/[id]`, `GET /api/advisor-workload`, `GET/POST /api/advisor-task-templates`, `PUT/DELETE /api/advisor-task-templates/[id]`, `POST /api/advisor-cases/[id]/apply-template` and `POST /api/cron/task-reminders`, with rate limits and audit actions `crm.task.create/update/complete/delete` and `crm.task_template.update/apply` (ids, status and counts only; never title or notes). The reminder sweep claims due tasks atomically, retries up to three times, recovers stale claims after 15 minutes, cancels reminders older than 24 hours or on closed/revoked work, sends to the owner only, and passes a stable Resend `Idempotency-Key` per task and reminder instant (mail client gained an optional `idempotencyKey` field). The sweep is the third step in the existing hourly `.github/workflows/shop-reconcile.yml`. `/advisor` now shows a task dashboard (personal counts, filters, pagination), a counts-only workload report (admins see every advisor and admin account; advisors see themselves and advisors sharing an active case) and a per-advisor template manager; case detail has a task panel with add/edit/complete/delete and template apply; `/client` shows the client's case tasks read-only. All strings are in `src/i18n/he.ts` and `src/i18n/en.ts` under `tasks`. Deleting a saved mix deletes its case tasks; account deletion purges templates and removed-case/client tasks and unassigns kept tasks with reminder cancelled. Tests: `crmTasks` (10), `crmTasksRepo` (9), `crmTaskRoutes` (8), `taskRemindersNotify` (7), `taskRemindersCronRoute` (5). Not checked: the new task UI was not viewed in a browser at 360px, light/dark or RTL/LTR because the e2e suite has no session fixture.
- [x] **Step 38:** Add the secure case document vault, document checklist and client portal. Completed 2026-12-23: added the private case document vault, checklist and client portal plus a minimal admin-managed official link registry. Pure shapes, limits, strict Zod schemas, status transitions, magic-byte sniffing and filename cleanup live in `src/server/crm/documentsSchema.ts`; Mongo access in `src/server/crm/documentsRepo.ts` reloads the case on every request (client owner, assigned advisor, admin and collaborators read; assigned advisor and admin manage/review on non-revoked cases; the client keeps read and upload after revocation; collaborators are read-only) and enforces caps of 50 checklist items per case, 10 MB per file (exact boundary tested), 10 files per item, 50 files per case and 100 MB per case; bytes are stored in `case_document_files` like `refinance_documents` and only served by the session-scoped attachment download with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`. Checklist statuses (`requested`, `received`, `needs_correction`, `verified`, `cancelled`) move only through the pure transition table; uploads move `requested`/`needs_correction` to `received`, verified/cancelled items refuse uploads until reopened, deleting the last file of a `received` item returns it to `requested`, and every move appends history with the actor and a fixed token. Official links live in a separate `document_library` collection (title, publisher, https-only URL without credentials, language, optional version label and effective date, server-set reviewedAt; cap 200; admin writes through `requireAdminSession`, signed-in reads; starts empty, no copied content). Routes: `GET/POST /api/advisor-cases/[id]/checklist`, `PATCH/DELETE /api/case-checklist/[id]`, `POST /api/advisor-cases/[id]/documents`, `GET/DELETE /api/case-documents/[id]`, `GET/POST /api/document-library`, `PUT/DELETE /api/document-library/[id]`; rate limits 60/min for checklist writes and file deletes, 20/hour for uploads and 30/min for library writes; audit actions `crm.document.request`, `crm.document.review`, `crm.document.upload`, `crm.document.file_delete`, `crm.document.delete` and `document_library.update` record ids, doc type, status, size, counts and booleans only (never filename, title, note, URL or bytes). Deleting a saved mix removes case checklist items and files; account deletion removes documents on removed cases and where the deleted account was the client, while files uploaded by a deleted advisor on another user's active case stay with the opaque uploader id. UI: `CaseDocumentsPanel` in advisor case detail and `ClientDocumentsPanel` per client share (including revoked shares), `DocumentLibraryPanel` read-only for signed-in users with an admin editor on `/advisor`; Hebrew and English `documents` keys and error tokens added. Malware scanning is not integrated in v1 and is recorded as a pre-production blocker in `docs/SECURITY.md`. Tests: `caseDocuments.test.ts` (10), `caseDocumentsRepo.test.ts` (11), `caseDocumentRoutes.test.ts` (10). Full unit suite 197 files / 2,356 tests passed; `npm run typecheck`, `npm run lint`, `npm run build` passed. Not checked: the new document UI was not viewed in a browser at 360px/RTL/LTR or in both themes.
- [x] **Step 39:** Add reviewed bank-letter generation, document package export and only the bank submission integrations that are verified and supported. Completed 2026-12-23: added `src/server/crm/lettersSchema.ts` (strict Zod input schemas, limits, server-side snapshot capture from the case, saved mix and checklist through the shared deal helper, missing-field tokens, canonical JSON and SHA-256 snapshot/content hashes), `src/server/crm/letterHtml.ts` (versioned `bank_cover_letter` v1 default draft text in Hebrew and English, printable letter and package HTML, escaping, RTL/LTR, no uploaded file bytes) and `src/server/crm/lettersRepo.ts` (per-request case access: assigned advisor and admin manage non-revoked cases, collaborators read, client owner reads and downloads approved letters including after share revocation, drafts advisor/admin only; caps 10 letters per case, 20 drafts created per user per hour, writes 60/min, exports 30/min). Approval requires `acknowledgeMissing: true` when fields are missing and stores template version, snapshot hash, content hash, approver and time; any edit after approval returns the letter to draft; export renders only from the stored approved letter and frozen snapshot. No bank API exists or was verified, so v1 never claims a bank receipt or approval: the self-contained HTML package contains the letter, deal summary, checklist summary, approval metadata and official channel links (existing verified CRM quick links plus the admin-managed `document_library` entry chosen at edit time and frozen on the letter). A separate `case_submission_events` log stores advisor-reported entries (`source: 'advisor_reported'`) with channel allowlist, date, optional reference/note and linked approved letter, visible to the assigned advisor, admins and collaborators (not to clients), capped at 20 events per case. Routes: `GET/POST /api/advisor-cases/[id]/bank-letters`, `PATCH/DELETE /api/bank-letters/[id]`, `POST /api/bank-letters/[id]/regenerate`, `POST /api/bank-letters/[id]/approve`, `GET /api/bank-letters/[id]/export` (private attachment: `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`), `GET/POST /api/advisor-cases/[id]/submissions`, `DELETE /api/case-submissions/[id]`. Audit actions `crm.bank_letter.create`, `crm.bank_letter.update`, `crm.bank_letter.approve`, `crm.bank_letter.delete`, `crm.bank_letter.export`, `crm.submission.record` and `crm.submission.delete` record ids, template/version, locale, statuses, counts and booleans only (never recipient, subject, body, snapshot values, reference or note). Deleting a saved mix removes the case's bank letters and submission events; account deletion removes them on removed cases and where the deleted account was the client, while letters created or approved by a deleted admin on another user's active case stay with the opaque actor id. UI: `CaseBankLettersPanel` in the advisor case detail (create draft, edit recipient/subject/body and official link, missing-field list, regenerate, approve with acknowledgement, download package, delete, preview, history, submission log), `ClientBankLettersPanel` read-only approved letters in the client deal workspace, Hebrew and English `bankLetters` keys and new `crm.errors` tokens. Tests: `bankLetters` (10), `bankLettersRepo` (8), `bankLetterRoutes` (9). Full unit suite 200 files / 2,383 tests passed; `npm run typecheck`, `npm run lint`, `npm run build` passed. Not checked: the new bank letter UI was not viewed in a browser at 360px/RTL/LTR or in both themes.
- [x] **Step 40:** Add a controlled partner/affiliate directory, clear referral disclosures, client consent and insurance records/reminders. Completed 2026-12-24: added `src/lib/partners.ts` and `src/lib/insurancePolicies.ts` shared constants, `src/server/partners/{schema,repo,http}.ts` (admin-managed `partners` directory with allowlisted categories, service region/specialty, contact fields, https-only website without credentials, enabled flag, admin-only internal notes and optional affiliate terms; no commission, payment or sponsorship field and alphabetical ordering with a stable id tie-breaker; `partner_referrals` owner-scoped explicit-consent requests with a partner disclosure snapshot, status history and terminal owner withdrawal that clears contact email, phone and note; `insurance_renewal_reminders` sync/clear and an admin role gate), `src/server/profile/{schema,repo}.ts` (insurance policy type, coverage amount and opt-in renewal reminder; legacy rows normalize to null/false on read), `src/lib/insuranceReminders.ts`, `src/server/mail/insuranceReminder.ts` and `src/server/notifications/insuranceReminders.ts` (date-only today-to-30-day due window, atomic claims, 15-minute stale claim recovery, 3-attempt cap, past-date cancellation, stable per-user/entry/renewal-date idempotency key, localised email linking to the profile finance section and omitting coverage/premium). Routes: `GET/POST /api/partners`, `GET /api/partners/admin`, `PATCH/DELETE /api/partners/[id]`, `GET/POST /api/partner-referrals` (admin `?scope=all`), `GET/PATCH/DELETE /api/partner-referrals/[id]` (owner withdrawal) and POST-only `CRON_SECRET`-gated `/api/cron/insurance-reminders` wired as an `if: always()` step in `.github/workflows/shop-reconcile.yml`. Audit actions `partner.create`, `partner.update`, `partner.delete`, `partner.referral.create`, `partner.referral.update` and `partner.referral.withdraw` record ids, category, affiliate/enabled flags and status only; account deletion purges `partner_referrals` and `insurance_renewal_reminders`, and the profile route best-effort syncs/clears reminders while logging only the error name. UI: `src/features/partners/{types,api,PartnerDirectoryPanel,AdminPartnersPanel}.tsx` mounted in the client deal workspace and admin CRM workspace, extended insurance editor in `src/features/finance/{types,profileForm,FinancialProfileSection}`, Hebrew/English `partners` and `financialProfile` keys, theme roles and logical CSS. Tests: `partners` (13), `partnersRepo` (13), `partnerRoutes` (14), `insuranceReminders` (9), `insuranceRemindersCronRoute` (5), plus extended `financialProfileSchema` (13), `financialProfileRepo` (6), `financialProfileRoutes` (14), `financialDashboard` (14) and `taskRemindersCronRoute` (5). Full `npm test` 205 files / 2,441 tests passed, `npm run typecheck`, `npm run lint` and `npm run build` passed. Not checked: the new partner/insurance UI was not viewed in a browser at 360px/tablet/desktop, RTL/LTR or light/dark because no signed-in session fixture is available; live cron mail delivery still needs a deployed `CRON_SECRET`, verified sender and scheduler.
- [x] **Step 41:** Add opt-in email subscriptions for verified rate changes and personal mortgage reset/expiry alerts. Completed 2026-12-24: added opt-in public rate-change subscriptions (`rate_subscriptions`) for the Bank of Israel prime rate and published average mortgage-rate buckets, each with optional percentage-point threshold, immediate or one-per-UTC-day digest frequency, language, explicit consent timestamp and a one-click token unsubscribe. Only fresh `ok` official snapshots enter comparison; the first observation is a baseline and later published changes are stored once under a unique event key, with delivery claims unique per subscription and event, retry up to 3 attempts, periodic threshold recheck and source/as-of labels. Saved-offer rate-expiry emails now honour an account preference (default on) and carry a token unsubscribe link. Personal mortgage reset reminders are opt-in per mortgage entry (`resetReminder` with required reset date, legacy rows normalize to false), synced on profile save, cancelled for past dates or unsubscribe, and emailed once inside the 30-day window only to the account address using the account locale. New `CRON_SECRET` cron routes for rate-change and mortgage-reset sweeps are added as `if: always()` hourly steps. See the Step 41 implementation record at the end of this file.
- [x] **Step 42:** Add configurable customer feedback surveys and properly scoped business analytics/reports. Completed 2026-12-24: added `src/server/crm/surveys.ts` (strict Zod schemas and limits: up to 10 questions of rating 1 to 5, single choice with 2 to 6 unique options or free text up to 1000 characters, milestone allowlist, retention days allowlist 30/90/180/365, explicit consent, named or anonymous attribution, answer validation, expiry helpers, rounded aggregates and small-sample flags below 5), `src/server/crm/surveysRepo.ts` (per-request case access recomputed from the stored case, assigned advisor/admin manage non-revoked cases, collaborators read and view results, the client owner answers once while the case is active, configuration locked after a response, responses expired and purged on every read with a TTL index, anonymous responses hide client identity, mix and account purge helpers), `src/server/crm/reports.ts` and `reportsRepo.ts` (scoped report from cases by stage, open/overdue tasks, acceptance average and completed stage durations, survey totals/response rate/rating average with low-sample flags, and a CSV export built from the same report object), routes `GET/POST /api/advisor-cases/[id]/surveys`, `GET/PATCH/DELETE /api/surveys/[id]`, `GET/POST /api/surveys/[id]/responses`, `GET /api/advisor-reports` and private attachment `GET /api/advisor-reports/export`, audit actions `crm.survey.create`, `crm.survey.update`, `crm.survey.delete`, `crm.survey.response.submit` and `crm.report.export` with ids, flags and counts only, and UI `CaseSurveysPanel` in the advisor case detail, `ClientSurveysPanel` in the client deal workspace, `ReportsPanel` on `/advisor`, `surveys` and `advisorReports` i18n keys in Hebrew and English, theme roles and logical CSS. Tests: `surveys` (12), `surveysRepo` (9), `surveyRoutes` (8), `reports` (5), `reportsRepo` (1), `reportRoutes` (5).
- [x] **Step 43:** Design and implement a secure, versioned API and selected external integrations where there is a verified need. Completed 2026-12-24: added the `/api/v1` contract (`src/server/api/contract.ts`: scopes `mixes:read`, `cases:read`, `cases:workflow`, `tasks:write`, `reports:read`, `mfk_` 256-bit secrets stored as SHA-256 hash plus 12-character display prefix, canonical request hashing, 24-hour idempotency keys and read/write rate limits), credential repository (`credentialsRepo.ts`, collection `api_credentials`: cap 20 active per owner, one-time secret, live owner role reload, immediate rotation/revocation), idempotency repository (`idempotencyRepo.ts`, collection `api_idempotency_keys`: unique per credential and key, claim/replay/conflict/expiry, purge helper) and shared HTTP guard (`http.ts`: key extraction, scope/minimum-role checks, per-credential rate limits, stable `apiVersion`/`requestId`/`error.code` envelope, `no-store`, redacted failure logs). Admin-only routes `GET/POST /api/admin/api-credentials`, `DELETE /api/admin/api-credentials/[id]` and `POST /api/admin/api-credentials/[id]/rotate` use `requireAdminSession`, return the secret once, and audit `api.credential.create/rotate/revoke` with ids, scope counts and owner id only. v1 routes: `GET /api/v1`, `GET /api/v1/mixes`, `GET /api/v1/mixes/[id]/summary`, `GET /api/v1/cases`, `GET /api/v1/cases/[id]`, `PATCH /api/v1/cases/[id]`, `POST /api/v1/cases/[id]/tasks` (requires `Idempotency-Key`, replays stored responses, releases claims on failure, logs only ids/flags) and `GET /api/v1/reports`; all enforce owner-scoped repos and record API-source audit metadata without request content. Account deletion now purges `api_credentials` and `api_idempotency_keys`. Documented auth, scopes, endpoints, errors, idempotency, limits and v1 compatibility in `docs/API.md`; updated `docs/SECURITY.md`. No external provider integration was added because no verified need, contract and authorization exist; no sample credentials or undocumented endpoints. Tests: `apiContract` (8), `apiCredentialsRepo` (7), `apiAdminRoutes` (4), `apiV1Routes` (13). Full suite: 220 files / 2,561 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- [ ] **Step 44:** Evaluate and, if justified, implement a read-only, source-grounded AI assistant with strict authorization and explicit confirmation for actions.
  - **Evaluated 2026-12-24; deferred by user decision:** the grounding sources already exist (owner-scoped `saved_mixes` and `saved_comparisons`, the shared calculation engine, documented assumptions and source/as-of rate snapshots), and a read-only explainer is feasible with a server-built fact sheet, fixed fact ids, server-side number checks, owner-scoped reloads, no tools, no stored conversations and explicit consent. The user chose not to build it now. No provider account, key, dependency, route, collection or UI was added. Provider check for a future resume: Anthropic Claude Haiku 5.5 costs $0.10 input and $0.50 output per million tokens for prompts under 100k tokens (Anthropic pricing page read 2026-12-22; checked 2026-12-24); Anthropic states API inputs and outputs are not used for training by default and default API retention deletes them within 30 days, while zero data retention requires a separate agreement (privacy pages checked 2026-12-24). Resume only after a provider and key decision and a fixed Hebrew/English quality check. The user's preferred future first slice is explanations plus click-to-fill proposals that only fill the local calculator after explicit confirmation and use the shared engine, with no automatic save; financial profile, pension, insurance, cases, notes and documents stay excluded by default. See the Step 44 evaluation record at the end of this file.
- [ ] **Step 45:** Build the merchandise storefront at `/shop` as an isolated commerce module under the same domain, with product variants, cart, inventory/order handling and secure payment-provider integration.
  - **Initial slice at 2026-11-28 (user chose PayPal only; superseded by the storefront expansion below):** `/shop` and `/shop/products/stonks-only-go-up` (plus `/en` mirrors and a localized thank-you page) listed one shirt and took payment through PayPal's hosted approval page. Nothing card-related enters the app. The price and flat shipping come only from server env (`SHOP_PRODUCT_PRICE_ILS`, `SHOP_SHIPPING_ILS`); missing values close checkout instead of inventing a figure. Per-size stock (`SHOP_STOCK_S` through `SHOP_STOCK_XXL`, all required) seeds each size once; a sold-out size is disabled in the picker and refused server-side. Stock is reserved atomically when checkout starts (not on payment), so two buyers cannot both take the last shirt: the reservation is released on PayPal cancel, on a failed capture, or by a one-hour hold expiry sweep, and capture refuses to charge if an expired hold cannot re-take stock. A successful capture keeps the sale; restocking is an explicit admin action because an env edit deliberately does not reset stock. Admin fulfilment lives at `/admin/orders` (English mirror included), shows paid orders newest-first with buyer, item, total, shipping address and a status of `unfulfilled`, `packed` or `shipped`, and stores `fulfillmentStatus` with `fulfillmentUpdatedAt` on the order. Only paid orders are listed and only paid orders can be updated; that first slice did not email the buyer, which the expansion added. `POST /api/shop/orders` validates the product, size (`S`-`XXL`), quantity (1-5) and locale, recomputes the total server-side, rate-limits by IP, creates a CAPTURE order with `GET_FROM_FILE` shipping, and stores a `shop_orders` document before the redirect. `GET /api/shop/paypal/return` captures server-side, and `POST /api/shop/paypal/webhook` verifies every delivery with PayPal and settles idempotently; both require a COMPLETED capture whose amount and ILS currency match the stored order. Guest checkout is allowed; a signed-in buyer's id is recorded but no route lists orders. PayPal is used because the user selected it; sources checked 2026-11-28 confirm ILS is supported for in-country PayPal accounts (Stripe cannot onboard an Israeli business, which matters if the provider is revisited). A shop nav entry ships with it.
  - **Security review:** `/admin/orders` and its status server action each call `requireAdminSession` (session plus `admin` role) rather than relying on the proxy or on the form having been rendered; the action validates its status against the three-value allowlist, and the store update is filtered to `status: 'paid'` so a forged reference cannot touch a failed/created order. The browser never supplies an amount, the client secret never reaches the client bundle, no public route can read an order, card data never reaches this app, webhook deliveries are verified through PayPal before the amount is compared, and logs carry generic error codes rather than provider bodies or buyer data. `SHOP_PUBLIC_ORIGIN` is the explicit, spoof-proof source for return links; without it the proxy headers are used. Decision needed: `shop_orders` is deliberately NOT in `ACCOUNT_OWNED_COLLECTIONS` yet, because deleting financial/order records on account deletion may conflict with record-keeping duties; confirm the retention rule before changing that.
  - **Storefront expansion 2026-11-29 (user request: modern shop, wishlist, cart, multiple designs, working pay buttons):** the catalogue is now thirty-four designs of one shirt (`src/features/shop/product.ts`), each with its own page and a three-slide gallery, sharing one server-set price and per-size stock. `/shop` is an editorial hero plus a four-column grid; the product page has size pills, a quantity stepper, add-to-bag, buy-now, wishlist and shipping/care details. The bag is a Radix slide-over plus `/shop/bag`, and `/shop/wishlist` lists saved designs; both are localStorage-backed through a small `useSyncExternalStore` store, so no dependency was added. Checkout validates up to eight lines and ten units, refuses duplicate design/size lines, prices the whole cart server-side, and reserves every size atomically with rollback before PayPal. Orders store `items[]`; admin and the shipping email render every line. Only paid orders can change; the shipped notification is sent once via Resend and marked only after the provider accepts it. Admin restock adds units per size, capped at 500, and is audit-free by design (the order trail is the audit record). PayPal sandbox credentials supplied by the user were written only to the local, git-ignored `.env`; the client id/secret pair was verified against the sandbox token endpoint (HTTP 200). The user was told to rotate them because they were shared in chat.
  - **Buyer receipt 2026-12-01:** a paid order now emails the buyer its own receipt through Resend, separate from the shipped mail (`src/server/mail/shopReceipt.ts` and `notifyPaidOrder` in `src/server/shop/notify.ts`). It renders every line with its unit price, then subtotal, shipping (or "free") and total from the stored order, in the buyer's checkout language, with every value HTML-escaped. `receiptNotifiedAt` is written only after Resend accepts the message, so the webhook and the browser return cannot both send it, and a retry of an already-paid order heals a settlement that paid the order but died before mailing. A mail failure never undoes a payment or turns settlement into a failure. The thank-you page and the shipping accordion now say the receipt comes from us. Tests: `shopReceipt.test.ts` (4), `shopNotify.test.ts` (17, now covering both mails), `shopSettle.test.ts` (7, a failed receipt does not undo payment); full unit suite 107 files / 1440 tests; typecheck and lint pass.
  - **Size guide, returns and delivery 2026-12-01:** the product page now opens a real size chart next to the size picker (`SizeGuide.tsx` and `SHOP_SIZE_MEASUREMENTS` in `product.ts`), plus delivery and returns details. The chart is a standard cotton-tee table (S-XXL, chest width and body length, stated +/-2 cm tolerance) and has NOT been checked against a real blank yet: confirm it before launch, the same as the price. The returns copy states the 14-day statutory right, buyer-paid return shipping unless the item is faulty or wrong, a refund within 14 days of the cancellation notice, no cancellation fee, and size exchanges by arrangement. Delivery is stated as 3-7 business days after payment, subject to stock. Every string is in both languages. The first-card e2e test now opens the design it names, because the grid keeps catalogue order and the featured design is no longer first. Tests: `shopSizes.test.ts` (4), `shop.spec.ts` 14/14 (adds a keyboard-opened chart and policy test and opens both at 360/768/1440 in both locales and themes); full unit suite 108 files / 1444 tests; typecheck, lint and production build pass.
  - **Shop discovery, SEO and admin search 2026-12-01:** catalogue colour, theme, search and sort now live in the URL; clicks and sort create history entries, typing replaces, and back/forward restore the view. Cards and the bag show sold-out/low-stock state from the live snapshot, and a 409 names the short sizes without returning counts. Each of the 50 designs has its own one-sentence copy in both languages (the shared template is gone). Product pages emit Product and BreadcrumbList JSON-LD plus Open Graph metadata against `metadataBase`; `/sitemap.xml` and `/robots.txt` are new; every print theme has a locked `/shop/themes/<theme>` page in both locales. Admin orders gained reference/email search, a fulfilment-status filter and 20-per-page paging. A card fetches its back image only after pointer/focus intent and only on hover-capable devices. Absolute URLs use `SITE_URL`, then `RENDER_EXTERNAL_URL`, then localhost; a custom domain needs `SITE_URL` in the environment. Tests: `shopFiltersUrl`, `shopSeo`, `shopThemePages`, `shopDesignCopy`, `shopCheckout` and `shopAdminOrderSearch` added, plus search/paging cases in `shopOrderRepo`; full unit suite 114 files / 1488 tests; typecheck, lint and the production build pass; `shop.spec.ts` 18/18 locally (deep links, theme pages, hover requests, JSON-LD, per-design copy) alongside the existing 360/768/1440 and light/dark layout checks. Still open here: visual baselines are a CI decision, not code that was skipped silently; `shop-improvement-plan.txt` records each shape.

  - **Responsive shop images and stale-order reconciliation 2026-12-01:** shop photos now go through the Next image optimizer (`next.config.ts` no longer sets `images.unoptimized`; `images.qualities` is `[75]`, required by Next 16). Cards, the gallery, its viewer thumbnails, the catalogue hero, bag and drawer use `next/image` with per-layout `sizes`, so a card fetches a 256-828px variant instead of the 900px original and no shop photo bypasses the optimizer. `POST /api/cron/shop-reconcile` is POST-only and compares `Authorization: Bearer $CRON_SECRET` in constant time (503 when unset, 401 otherwise); it polls orders whose hold expired or that are over 30 minutes old, settles a COMPLETED payment through the existing settlement path, and releases an expired hold when PayPal reports no payment. `.github/workflows/shop-reconcile.yml` calls it hourly and no-ops with a warning until the repo has the `SITE_URL` variable and `CRON_SECRET` secret; `CRON_SECRET` is documented in `.env.example` and `render.yaml`. Tests: `shopReconcile.test.ts` (7), `shopCronRoute.test.ts` (4), a stale-listing case in `shopOrderRepo.test.ts`, and three `shop.spec.ts` widths that assert optimizer URLs, the chosen width range and no direct `/merch/` request; full unit suite 117 files / 1505 tests, typecheck, lint and the production build pass, and `shop.spec.ts` is 21/21 locally. Caveat: the scheduled workflow has not run against a live deployment, and reconciliation only backs up the webhook, it does not replace it.
  - **PayPal sandbox verification 2026-12-01:** the credentials already in the local `.env` created a real sandbox order through `POST /api/shop/orders` (HTTP 201, approval link on `www.sandbox.paypal.com`), which confirms the client id, secret, Orders v2 request shape and ILS amount are accepted. The sample app's `PAYPAL_MODE` and `PAYPAL_SECRET_KEY` names are accepted as aliases for `PAYPAL_ENV` and `PAYPAL_CLIENT_SECRET`, with the canonical names winning if both are set, so its working pair can be moved in without renaming. The legacy `paypal-rest-sdk` v1 calls in that sample were not ported: the shop already uses the Orders v2 capture flow with server-side amount checks and a verified webhook, which is the stronger implementation. Still open: buyer approval in a browser, return/capture, receipt, admin order, and webhook registration.
  - **Refunds and first-party analytics 2026-12-01:** the admin order card now offers a full PayPal refund, gated by the existing admin session and an explicit confirmation checkbox. `refundPayPalCapture` calls the Captures refund endpoint with a request id derived from the capture, so a double click or a retried action cannot refund twice; `markShopOrderRefunded` stores one record (id, status, amount, currency, admin, date) and keeps the first if two attempts race. Full refunds only, and no automatic restock: a returned shirt is added back through the existing stock form. Shop analytics are first-party and cookieless: the browser reports product view, add to bag and checkout start to `POST /api/shop/analytics`, while a purchase is counted server-side in settlement and de-duplicated by the order reference. Rows are UTC daily counters in `shop_analytics_daily`; no IP, visitor id, user id or revenue is stored, and the public route allowlists events and real design ids and limits each IP to 120 requests a minute. Tests: `shopPaypal` (refund request, idempotency key, refusal), `shopAdminActions` (authorization, confirmation, paid-only, no-op, failure), `shopOrderRepo` (one refund record), `shopFulfillment` (refund in the admin view), `shopAnalytics` (day buckets, per-design counts, purchase dedupe), `shopAnalyticsRoute` (validation, 429, failure), and `paypalDoctor` (alias, mode and webhook verdicts). The admin orders page now shows a 7-day analytics summary (views, add to bag, checkout starts, purchases) and the top five designs, read from the same daily counters. Tests: `shopAnalyticsSummary` (window, totals, ranking, day clamp). Full unit suite 121 files / 1533 tests, typecheck, lint and the production build pass; `shop.spec.ts` is 21/21 and produced real `product_view` counter rows in Mongo. The analytics panel and refund button were checked in a real signed-in admin session at 360 and 1440 in Hebrew and English, with seeded counters and a seeded paid order: values, top designs and the refund control rendered with no horizontal overflow and no console errors. Caveat: no real refund was submitted because that needs an approved sandbox capture.
  - **Wishlist back-in-stock alerts 2026-12-01:** the wishlist now offers a back-in-stock form for sold-out sizes, with an explicit consent checkbox and a confirmation mail before anything is activated. `shop_stock_notifications` stores one row per address/design/size with `pending`, `waiting`, `notifying`, `notified` and `unsubscribed` states, a 7-day confirmation token and a stable unsubscribe token. The public signup route validates every field, refuses a size that is already in stock, limits each IP to five submissions an hour, requires configured mail, and always answers the same way so it cannot probe whether an address is subscribed. Confirmation and unsubscribe links redirect to the wishlist with a localized status banner. After an admin restock, `notifyStockWatchers` claims confirmed rows for that size up to 50, sends the localized mail with product and unsubscribe links, and marks each row only after the provider accepts it; a failed send returns to the waiting pool, and a missing design retires the alert. The admin restock still succeeds if the mail run fails. The form and status banner were checked at 360 and 1440, in Hebrew RTL and English LTR, light and dark, with no overflow or console errors. The hourly `/api/cron/shop-reconcile` run now also sweeps confirmed watchers whose size has stock again, so a cancelled or expired hold reaches them within an hour without any page read sending mail; failed sends stay waiting for the next run. Tests: `shopStockNotifications` (11), `shopStockNotify` (7, including the stock sweep and its run budget), `shopStockEmail` (5), `shopStockNotifyRoutes` (11), `shopCronRoute` (5), updated `shopAdminActions` (19); full unit suite 125 files / 1569 tests, typecheck, lint and the production build pass, and `shop.spec.ts` is 21/21.
  - **PayPal readiness tooling 2026-12-01:** `npm run paypal:doctor` checks the configured credentials, prints sandbox or live, and lists the app's webhooks without printing a secret. It currently reports accepted sandbox credentials and zero registered webhooks. `npm run paypal:webhook -- --url=https://<site>/api/shop/paypal/webhook` registers the one event the route handles, `PAYMENT.CAPTURE.COMPLETED`, and prints the id to set as `PAYPAL_WEBHOOK_ID`. The legacy sample's v1 SDK was not ported; the shop keeps the Orders v2 capture flow.
  - **Admin buyer receipt resend 2026-12-24:** `/admin/orders` and its English mirror now show the receipt state per paid order (`receiptNotifiedAt`) and, when mail is configured and no receipt was accepted yet, an explicit-confirmation form that calls the admin-only `resendOrderReceipt` server action. The action re-checks the admin session, requires a reference and `confirm=yes`, refuses unpaid orders, is a no-op once `receiptNotifiedAt` is set (so a double click cannot mail the buyer twice), calls `notifyPaidOrder`, records `shop.order.receipt` with the reference id and `source: admin` only after the mailer accepts the message, and refreshes both admin pages. When `canSendMail()` is false the form is replaced by a short "email is not configured" note. New Hebrew and English `shop.admin.receipt*` keys are in both language files; `docs/SECURITY.md` names the audit action. Tests: `shopAdminActions.test.ts` (6 new cases) and `shopFulfillment.test.ts` (1 new view case); focused run 55 tests in 3 files passes; full suite 220 files / 2,568 tests pass; typecheck, lint and build pass. Not checked: the updated admin card was not viewed in a signed-in browser at 360px, RTL/LTR or light/dark, and no real buyer receipt was sent.
  - **Online cancellation link 2026-12-24:** added the dedicated online cancellation notice required by section 14I(b) of the Consumer Protection Law. The bilingual `/shop/cancellation` and `/en/shop/cancellation` pages explain the 14-day right and other ways to send a notice (email, phone, registered mail) and require the details the law lists (full name and ID number, plus the order number). `POST /api/shop/cancellation` validates strictly, rate-limits by IP, checks a honeypot, looks up the paid unrefunded order by its unguessable reference, stores the notice on the order (`cancellationRequests`, oldest first, name and ID number kept on the order only) and sends a localized confirmation to the order's stored buyer email when mail is configured. It audits `shop.order.cancellation` with the reference and `source: online` only, never the name, ID number or reason. The admin order card shows each notice and points to the existing full-refund action; no automatic refund or eligibility decision is made. Both home pages now carry a prominent dedicated link next to the cancellation channels and notice details, the shop footer and product returns block link to the page, and the buyer receipt email includes the cancellation link and channels. Tests: `shopCancellation` (8), `shopCancellationRoute` (10), extended `shopReceipt`, `shopNotify`, `shopFulfillment` and `shopOrderRepo`; focused run 123 tests in 9 files passes. Not checked: the new pages and home band were not viewed in a browser at 360px/RTL/LTR or in both themes, and the Hebrew and English legal wording has not been reviewed by a lawyer. Order retention still applies to the stored name and ID number.
  - **Partial refunds 2026-12-25:** the admin order card supports partial and full PayPal refunds. The admin enters an ILS amount up to the remaining unrefunded total; `src/features/shop/refund.ts` parses positive two-decimal amounts in integer agorot, computes refunded and remaining totals, builds the capture+attempt `PayPal-Request-Id` and validates attempt ids. `refundPayPalCapture` sends an explicit ILS amount in the request body; each rendered form carries a server-generated attempt id, so a double click or retry reuses the same idempotency key. `recordShopOrderRefund` appends to `refunds` atomically once per attempt or refund id, and sets the legacy full-refund fields only when cumulative refunds reach the order total. Partial refunds stay review-eligible, hide reviews only when fully refunded, never restock automatically, and keep older full-refund orders readable as one synthetic history row. The admin card shows refund history, total refunded and remaining, with Hebrew and English keys. Tests: `shopRefund` (4), `shopPaypal` (10), `shopAdminActions` (40), `shopOrderRepo` (18, including review eligibility), `shopFulfillment` (16); full unit suite 223 files / 2,607 tests pass; typecheck, lint and the production build pass. Not checked: the updated admin refund form and history were not viewed in a signed-in browser at 360px, RTL/LTR or both themes, and no real partial refund was issued through PayPal.
  - **Still open:** register the real webhook and set `PAYPAL_WEBHOOK_ID` (the local return flow works without it), confirm the placeholder price (129 ILS), shipping (25 ILS), starting stock (10/15/15/10/5) and the size chart before taking real money, a sandbox end-to-end payment in a browser (order and approval-link creation are now verified live; the buyer approval and capture are not), fee handling, invoices and VAT handling, carrier API integration (tracking is entered manually), and a decision on order retention. Tests at 2026-11-29: `shopOrder.test.ts` (15, cart validation, totals and stock aggregation), `shopStock.test.ts` (19, concurrent last-shirt reservation, all-or-nothing cart reservation with rollback, expiry, re-take, restock bounds), `shopFulfillment.test.ts` (10, status allowlist, tracking parsing, history view and legacy normalization), `shopAdminActions.test.ts` (11, authorization, tracking validation, shipped-only notification, restock), `shopNotify.test.ts` (10, gating, idempotence, localization, escaping), `shopOrderRepo.test.ts` (7, paid-only updates, trail append, notification mark), `shopSettle.test.ts` (6), `shopPaypal.test.ts` (6), `adminGuard.test.ts` (4); full unit suite 104 files / 1407 tests; typecheck and lint pass; production build passes; `shop.spec.ts` 7/7 (catalogue, product, wishlist, bag, cancel, thank-you, malformed cart) at 360/768/1440 in Hebrew and English, light and dark. The populated storefront was also viewed at 1440 in English and 390 in Hebrew and English: the hero, grid, product detail, bag page and bag drawer render without horizontal overflow. The live PayPal approval/capture redirect and the role redirect for a signed-in non-admin were not exercised in a browser (the guard, action and PayPal request shapes are unit-tested, and the sandbox token endpoint returned 200).

**Step completion note template:** `Completed YYYY-MM-DD: <files/features>; tests: <commands and results>; exceptions: <none or details>.`

**Blocked/partial note template:** `Blocked at Step N: <what is incomplete>; reason: <blocker>; next action: <specific action>.`

## Step 0 baseline audit (verified 2026-11-20)

The supplied notes described an archived project; this audit was run against the live repository.

### Baseline checks

- `npm test`: 79 files, 1163 tests passed.
- `npm run typecheck`: passed for both the app and e2e tsconfigs.
- `npm run lint`: passed.
- Focused e2e: `npx playwright test e2e/tests/ui/compare.spec.ts --project=ui-chromium` passed 32/32 against a production build. The full e2e suite and the calculator specs were not run in this pass.
- Stack confirmed: Next.js 16.3 App Router, React 19, TypeScript, Zustand, Better Auth 1.7 with the MongoDB adapter, MongoDB driver 7, Zod, Vitest, Playwright, Tailwind 3 plus the handwritten global stylesheet.

### Verified implementation state

Already implemented and tested (Steps 1-17):

- Shared `paymentComposition` helper with reconciled CPI accounting, plus `totalIndexation` on track results and totals.
- Calculator and compare composition charts both consume the shared helper.
- Separate limits: `MAX_TRACKS = 6` and `MAX_MIXES = 3` in `src/lib/amortization.ts`, enforced by the stores and UI.
- Backward-compatible grace fields in the saved-mix schema, interest-only and full-deferral grace, and `firstAmortizingPayment` feeding affordability while compare uses the average payment for suggested income.
- Monthly CPI factor and cumulative rate-reset steps in `computeTrackResult`, with the event order documented in code (reset, then CPI drift, then interest/payment). `ForecastSection` states the assumptions and renders charts plus tables.
- Payoff and partial-prepayment logic, including shorten-term and reduce-payment modes, and the released fee panel.
- Statutory early-repayment fee based on the Banking Order (2002, 2014 amendment) and BOI circular 2103, with the published worked example reproduced in unit tests, plus the origination cap, age tiers, exemptions and the operational, no-notice and CPI-compensation add-ons.

Not implemented (confirmed absent):

- Compare-page unsaved-changes guard and saved comparison snapshots (Steps 5A/5B). Compare state is in-memory Zustand only; there is no `saved_comparisons` collection or `/api/comparisons` route.
- Cash-flow savings and break-even metrics (Steps 18-19).
- Refinance, balloon schedules, staged disbursement (Steps 20-23).
- OCR, combined-loan view, eligibility workflow, advisor CRM/reporting (Steps 24-30).
- Consumer financial profile, dashboard, goal-based recommendations (Steps 32-35).
- Commerce/`/shop` (Step 45).
- The account route shells and CSS split (Steps 31A/31B); `/client` and `/advisor` already exist as gated pages.

### Current URL map (baseline to preserve)

| Current URL (Hebrew root) | English mirror | Access today |
|---|---|---|
| `/` | `/en` | Public |
| `/calculators` | `/en/calculators` | Public |
| `/compare` | `/en/compare` | Public |
| `/rates` | `/en/rates` | Public |
| `/articles` and four article routes | `/en/articles/...` | Public |
| `/services` | `/en/services` | Public |
| `/contact` | `/en/contact` | Public |
| `/login` | `/en/login` | Public |
| `/profile` | `/en/profile` | Signed-in user |
| `/client` | `/en/client` | Signed-in client |
| `/advisor` | `/en/advisor` | Advisor or admin |
| `/admin/orders` | `/en/admin/orders` | Admin only |

API: `/api/auth/[...all]`, `/api/mixes` and `/api/mixes/[id]`, `/api/comments` and `/api/comments/[id]`, `/api/replies`, `/api/articles` and `/api/articles/[slug]`, `/api/contact`, `/api/rates/average`, `/api/market/quotes`.

There is no `/learn`, `/account`, `/pro` or broader `/admin` dashboard; `/admin` today is only `/admin/orders`. The proposed URL map in the architecture section remains the target; the current Hebrew-root and `/en` paths are the compatibility contract, and any rename needs tested redirects.

### Roles and data ownership

- Better Auth is the identity source (`user`, `account`, `session` collections). `user.role` defaults to `client`; the hierarchy is `client < advisor < admin` via `roleSatisfies`. The role field is `input: false`, so a sign-up cannot inject a role.
- `/advisor`, `/client` and `/admin` re-check the session and role on the server (`getServerSession` plus `roleSatisfies`), not only in the proxy. `/admin` additionally protects every server action with the same check.
- Owned data today: `saved_mixes` (scoped by `userId`, max 4 per user), `article_comments` (public thread data), `rate_limit_counters`. `purgeUserData` deletes only `saved_mixes` on account deletion; comments are deliberately retained as deleted-account thread entries.
- Saved mixes use a versioned input shape (`savedTrackSchema`) with optional grace fields for old data. Note: the current compare snapshot work should follow the same owner-scoped repository and Zod-validation pattern, then add its collection to `ACCOUNT_OWNED_COLLECTIONS`.

### Step 0B stylesheet inventory

- Entry point: `src/styles/globals.css`, 13,190 lines / 375,748 bytes, imported once by `src/app/(he)/layout.tsx` and `src/app/(en)/layout.tsx`. Tailwind directives are the first three lines; PostCSS runs Tailwind and autoprefixer. There are no CSS Modules and no other stylesheet files.
- Top-level sections (line ranges):
  - 1-36: Tailwind directives, legacy-port preamble, heading reset.
  - 37-110: legacy `loader.css`.
  - 111-291: design tokens in `:root`.
  - 292-1919: legacy `main.css` base: chrome, page shells, home sections, forms, modals, animations.
  - 1920-2038: legacy `navigation.css`: stacking bands and navbar.
  - 2039-3427: Markets tracker subsystem.
  - 3428-3904: compact strip marquee at <=1200px.
  - 3905-4293: legacy `services.css`.
  - 4294-6429: legacy `calculators.css`.
  - 6430-7284: hand-rolled SVG charts.
  - 7285-9401: schedule tables and calculator schedule UI.
  - 9402-10242: responsive pass.
  - 10243-10383: narrow-phone pass at <=400px.
  - 10384-11205: dark theme token overrides.
  - 11206-13190: compare page styles.
- Cascade facts: 111 `@media` blocks, 70 `!important` declarations, 32 `@keyframes`, and 1,271 top-level selector lines. Media queries are interleaved with the rules they modify, so extraction must preserve source order.
- Migration map for Step 31B: extract in this order, verifying the production build and the routes that use each slice: tokens plus dark theme, loader, navigation/chrome, services, calculators, charts and schedule, responsive and narrow-phone passes, then compare. Keep one global entry point with an explicit import order. Do not rename selectors or change specificity during the move.

### Open decisions raised by this audit

1. `MAX_MIXES`: the plan text says 4 compare scenarios, the shipped layout and tests are built for 3. Raising it is a layout product decision, so the constant was left at 3.
2. CPI forecast input: the engine uses one annual CPI assumption converted to a monthly factor; there is no per-month editable CPI grid. Confirm whether Step 9's "monthly CPI input" means that derived factor or a new input surface.
3. Compare persistence shape: saved comparisons need a versioned input snapshot (shared inputs plus scenario configs), recalculated from the shared engine on load, and independent of later edits to source mixes. That data model should be confirmed before Step 5B is built.

## Project review and recommended improvements

The foundation of the plan is good: it prioritizes calculation integrity, separates CPI indexation from cash-payment components, calls for shared calculator/compare logic, protects old saved mixes, and gates regulated fee estimates until the rules are verified. The order that puts the cash-flow engine ahead of OCR, reporting polish, and advanced advisor metrics is appropriate.

The main improvements are:

- Make this master document the working source of truth instead of splitting work between several documents that can drift. The legacy roadmap and step lists are retained below for completeness; follow the updated order in this opening section.
- Add the compare-page unsaved-changes guard and persistent saved comparisons as explicit product requirements, not optional polish. A calculation scenario is valuable only if the user can safely leave it and return to it.
- Store comparison **inputs and configuration** as a versioned snapshot, then recalculate derived results from the shared calculation engine when loading. Avoid treating chart output or cached results as the financial source of truth.
- Save compare scenarios as independent snapshots. A saved comparison must not silently change when one of its source mixes is later edited or deleted. Optional source-mix identifiers may be retained for traceability, but saved snapshot data is authoritative.
- Treat `MAX_TRACKS` and `MAX_MIXES` as separate constraints, including server validation, load/restore, duplication, profile persistence, and tests.
- For financial changes, specify event order and accounting definitions before UI work. In particular, interest accrued is not always the same as interest paid once full grace is supported, and CPI must not be counted twice in a balance or payment composition.
- Verify current official Bank of Israel rules and worked examples before implementing statutory early-repayment fees. The tutorial summary is a feature reference, not a legal specification.
- Keep external data failures visible. Show source, as-of date, stale/unavailable state, and assumptions rather than fabricating current or future values.
- Avoid unrelated rewrites. Preserve Better Auth, existing custom SVG charts, current routes, saved-mix behavior, and the existing dependency stack unless the repository audit establishes a specific reason to change them.

## One website, separate experiences: recommended architecture

**Decision:** Keep Makeyev Finance under one brand and one primary domain, but divide it into distinct product areas with their own navigation, page layouts, permissions and feature modules. Do not put marketing, public calculators, a consumer financial portal, advisor CRM and merchandise checkout into one crowded interface. Also do not create separate sites or microservices at the outset without a demonstrated need.

Start with a modular monolith: one existing Next.js application, one deployment and shared authentication/backend conventions, with clear boundaries between modules. Reuse the same domain and session where authorized, while keeping each experience visually and functionally distinct. Next.js App Router route groups can organize code without appearing in URLs, and nested layouts can provide different shells for each area. Prefer one root layout plus nested layouts initially; multiple root layouts can cause a full page reload when navigating between them. See the official [Next.js Route Groups documentation](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups), checked 2026-10-23. Verify the actual router in Step 0 before choosing the implementation.

### Suggested URL map

| URL | Experience | Intended access |
|---|---|---|
| `/` | Public brand homepage, overview and entry points | Public |
| `/calculators/...` | Selected free mortgage calculators and educational tools | Public; sign-in only for saving or personalizing persistent work |
| `/learn/...` | Mortgage explanations, guides and public content | Public |
| `/shop` and `/shop/products/[slug]` | Merchandise catalogue, product pages, variants and cart | Public; account optional unless needed for a chosen checkout workflow |
| `/account/...` | Consumer portal: financial overview, own mortgage records, saved mixes/comparisons, documents and reminders | Authenticated consumer, own records only |
| `/pro/...` | Professional workspace: advanced simulator, CRM cases, assigned clients, documents, tasks and reports | Authenticated advisor with explicit permissions |
| `/admin/...` | Internal operations such as managing products, provider links, workflows and user access | Authorized admin only |

These are proposed routes, not permission to rename existing routes blindly. Step 0 must inventory current URLs and saved links. Preserve them where practical; otherwise add tested redirects and avoid breaking bookmarks, search indexing or existing navigation.

### Keep the experiences visually separate

- **Public website:** simple marketing navigation to calculators, learning content and the shop. Do not expose client or advisor data in public pages.
- **Public calculators:** lightweight tools designed for discovery and SEO. Use the shared mortgage calculation engine. Clearly explain which inputs are temporary and require sign-in to save.
- **Consumer portal:** its own dashboard/sidebar focused on the user's household finances, mortgage status, saved mixes and comparisons, documents, alerts and settings.
- **Professional workspace:** its own denser advisor navigation for clients, cases, mortgage simulations, compare, documents, tasks and reports. Do not show professional menu items to consumers.
- **Shop:** its own product-focused header, product pages, cart and checkout flow. Do not mix CRM controls or sensitive financial data into shopping UI.
- **Shared sign-in:** use the existing auth system where possible. After login, route users to an appropriate permitted landing page, but allow one person to have multiple authorized contexts when needed. Do not use one mutually exclusive global role if the same person can be both a consumer and an advisor.

### Architecture boundaries

- Organize by product/domain, not only by generic UI component type. Candidate boundaries are public site/content, calculators, consumer portal, advisor CRM, commerce, and shared platform services. Match actual project conventions during Step 0 rather than forcing a wholesale directory restructure.
- Keep one canonical mortgage calculation engine and shared schedule for public calculators, consumer views, advisor simulation, compare, reports and recommendations. Public and professional features may expose different controls, but must not independently implement the same financial formulas.
- Use separate server-side modules and schemas for commerce products/orders versus financial profiles, advisor cases and mortgage scenarios. A shared MongoDB cluster may be adequate initially, but collections, validation, retention and service-access rules must remain distinct. Do not copy financial records into shop/customer records simply because the person uses the same login.
- Enforce access on the server for every record operation. Public URLs and hidden navigation are not security boundaries. Client records must be scoped by owner and, where relevant, organization, assignment or explicit share. Commerce order access must be scoped to the order's customer or authorized commerce staff.
- Keep payment processing with a reputable payment provider. Never store raw card numbers or security codes. Decide between a hosted secure checkout and an embedded provider UI after reviewing the actual storefront needs; a provider-hosted payment page is a checkout step, not a second storefront.
- Treat login identity as shared platform identity, not permission to merge every data category. Keep marketing consent, store orders, financial records and advisor-client relationships separately scoped, and do not use financial profile data for marketing without an appropriate, explicit basis and consent.
- Do not split into microservices or separate deployments initially. Consider independent deployments later only if real operational, security, scaling or team constraints justify the cost. A single domain does not require every area to share one page layout or one set of permissions.

### Merchandise shop approach

Build the storefront UI at `/shop` in the same website, while isolating product/order logic behind a commerce module. Before choosing an integration, compare a managed commerce backend with a small custom catalogue/cart backed by a supported payment provider. Choose based on real requirements for product variants (size/color), inventory, shipping, returns/refunds, taxes, order emails, discounts and operational effort. Do not build a full custom commerce engine merely to sell a small first batch of shirts.

The first version should support catalogue and product details, available variants, stock-aware add-to-cart, shipping details where needed, a secure checkout, order confirmation based on provider confirmation, and an admin workflow to update products and stock. Store order/payment status separately from mortgage/profile models. Never claim a payment succeeded based only on a client redirect; verify provider-side payment status/webhook signatures, use idempotent order updates and record failures safely. Make guest checkout possible unless a concrete requirement justifies forcing account creation. Keep the storefront on the main domain and branded consistently, even if the secure payment step is hosted by the payment provider.

### Rollout order and done criteria

1. At Step 0A, document current paths, the proposed URL map, layouts, roles, domain ownership and migration/redirect constraints. Do not move working routes yet.
2. At Step 31, verify the account and role model. At Step 31A, create only the distinct route shells, navigation and server-side guards needed for the existing public, consumer and professional features. Preserve all working paths and share design primitives without forcing identical layouts.
3. Implement client and advisor pages in their respective shells as their existing steps are reached. Keep public calculators public where appropriate and make saving a deliberate sign-in action.
4. Implement Step 45 after the storefront and commerce requirements have been confirmed. Keep it independently testable and deploy it as part of the same site initially.
5. Later, consider a separate commerce provider/backend or split deployment only when measurement or operational requirements justify it. Keep the primary URL and customer experience coherent.

Acceptance criteria: public, consumer, advisor and shop navigation are distinct; URLs remain on the main domain; existing routes work or have tested redirects; the correct role can enter each protected area; cross-user and cross-organization access is denied server-side; public and professional mortgage calculations reconcile to the same engine; shop orders cannot leak financial records; and the shop does not handle raw payment-card data.

### Global stylesheet refactor: approximately 10,000 lines

**Recommendation:** Refactor the large global stylesheet, but treat this as a controlled maintainability change, not a rewrite or a performance fix by assumption. A 10,000-line source file is difficult to navigate and makes cascade ownership harder to reason about. Splitting the source does not automatically reduce the CSS shipped to the browser; bundle size and route delivery must be measured separately.

**Step 0B: audit only, no CSS behavior changes.**
- Locate the actual stylesheet and record its line count, byte size, all import sites, the root layout or app entry point, the router type, CSS/PostCSS configuration and any existing CSS Modules or Sass conventions. The current notes mention `src/styles/globals.css`, but verify that path rather than assuming it is still correct.
- Inventory logical sections: resets/base element styles, design tokens and themes, typography, layout primitives, utilities, shared components, page/feature-specific rules, responsive breakpoints, RTL/LTR handling, print styles and third-party overrides.
- Identify repeated selectors, duplicate declarations, high-specificity selectors, `!important`, broad element selectors, global state classes and order-sensitive media rules. Search component markup before classifying any selector as unused.
- Create a mapping from existing CSS ranges/sections to proposed destination files. Capture representative baseline screenshots or visual references and record any existing failing checks. Do not delete duplicates or reorder declarations during this inventory.

**Step 31B: refactor incrementally after the route/layout boundaries are understood.**
- Keep one clear global stylesheet entry point imported in the project's supported root entry point. Move the existing rules into a small, documented set of logical files, with an explicit deterministic import order. Confirm the supported import pattern in the actual Next.js router and build configuration before choosing CSS `@import`, JavaScript imports or another existing mechanism. Next.js CSS ordering can depend on import order and production chunking, so verify with a production build, not only `next dev`. Reference: [Next.js CSS documentation](https://nextjs.org/docs/pages/getting-started/css).
- A reasonable target grouping, adjusted to fit the actual codebase, is: `tokens-and-themes.css`, `reset-and-base.css`, `typography.css`, `layout.css`, `utilities.css`, and a limited set of shared-component styles. Keep global CSS for genuinely app-wide rules such as CSS custom properties, theme/dir state, reset, body defaults and shared utilities. Do not create a separate file for every small block.
- Move component- or feature-owned styles into nearby `.module.css` files when practical, especially for calculator, compare, account, professional CRM and shop components. CSS Modules provide local class scoping and are supported by Next.js; adopt them gradually and only where existing selectors can be mapped safely. Do not mechanically convert all selectors or force a new CSS framework.
- Preserve existing selectors, class names, custom properties, media queries, selector specificity, directionality and cascade semantics during the first extraction pass. Move rules with minimal edits and keep source order stable. Avoid renaming classes, combining similar-looking rules or changing selectors in the same patch as file moves unless the effect is separately tested and documented.
- Keep responsive and stateful rules next to the styles they modify where safe, but do not reorder `@media`, dark-theme, RTL/LTR, hover/focus, reduced-motion or print rules without checking their cascade effect. Do not introduce `@layer`, Sass, Tailwind or another styling dependency solely to split the file.
- Remove dead or duplicate CSS only after searching for usage across the entire repository and verifying dynamic class construction, portals/dialogs, SVGs, data attributes and test-only states. If usage is ambiguous, keep it and record it for later cleanup. Do not use broad selector changes or new `!important` declarations as a shortcut.
- Make small, reviewable commits or substeps: extract an identified section, run checks, compare screenshots, then continue. Keep a mapping or concise extraction note in this master plan's completion note so future edits know where styles belong. Do not leave the old rules duplicated in both old and new files after a migration slice is verified.

**Required validation for each CSS extraction slice:**
- Run formatting/lint, typecheck and the existing relevant tests where configured; run `npm run build` or the repository's production build command after changing CSS imports.
- Compare before/after visuals for the homepage and public calculators, calculator results, compare page and save/discard modal, account/profile, professional workspace and shop shell as those routes exist. Check Hebrew RTL and English LTR, light and dark themes, narrow widths around 360px, desktop widths, dialogs/portals, charts/tables, keyboard focus and print behavior where applicable.
- Test in production build output because CSS ordering/chunking may differ from development. Check browser console/build warnings and verify that route navigation does not cause missing, late or conflicting styles.
- Remove a legacy rule only when repository-wide usage searches and rendered checks show it is safe. Document any known baseline difference instead of silently accepting it.

**Step 31B acceptance criteria:** `globals.css` becomes a manageable entry point or is replaced by a clearly documented equivalent; each stylesheet has clear ownership; feature-specific selectors are locally scoped where appropriate; global import/order behavior is explicit; all existing routes remain visually and functionally equivalent; no unapproved dependency is added; and relevant production build, unit, e2e and RTL/LTR/theme/responsive checks pass. Record exactly which files were created, which sections moved and the test results before marking the checklist item complete.

## Updated priority order

1. **Step 0: Baseline audit.** Verify repository state, tests, current save/restore behavior, existing unsaved-changes modal in the calculator, and the actual profile/saved-mix data model.
   Complete Step 0A at the planning level as well: map current URLs and document the separate same-domain experiences. This must not delay the calculation-only phases.
2. **Phase 0: Calculation integrity and compare capacity.** Fix additive CPI/payment chart composition, expose total indexation, and separate `MAX_MIXES = 4` from the existing per-mix `MAX_TRACKS` limit.
3. **Phase 0B: Compare lifecycle and profile persistence.** Add the compare-page save/discard/stay prompt and saved comparisons in the profile, using the same persistence/authentication conventions as saved mixes. This phase is a required addition to the supplied roadmap.
4. **Phase 1: Grace periods.** Implement partial/full grace and separate first versus representative payment.
5. **Phase 2: CPI forecast paths and variable-rate resets.** Use explicit scenario assumptions and one shared monthly event order.
6. **Phase 3: Internal early-repayment and payoff events.** Keep the user-facing fee-dependent flow gated.
7. **Phase 4: Complete, officially verified early-repayment-fee calculation.** Do not release unsupported cases as complete quotes.
8. **Phase 5: Compare cash flows, cumulative savings, and break-even analysis.** Include fees only when verified.
9. **Phase 6: Refinancing with historical reset dates and explicit fee treatment.**
10. **Phase 7: Explicit balloon schedules and staged releases.**
11. **Phase 8: Verified advisor metrics and reviewed OCR extraction.**
12. **Phase 9: Additional mortgage-advisory foundations.** Complete the verified rate/anchor workflow, combined-loan view, eligibility flow, advisor overview/case notes/support, reports and notifications through Steps 26-30.
13. **Phase 10: Accounts, site shells and CSS architecture.** Reuse the existing Better Auth and MongoDB patterns after Step 0 verifies them. Establish secure roles and route/layout boundaries. Complete the CSS inventory in Step 0B, then perform the staged stylesheet refactor in Step 31B before adding substantial new interface areas.
14. **Phase 11: Goal-based mortgage scenarios and explanations.** Distinguish an owner-occupied home from an investment property; generate transparent, calculation-backed alternatives only after the related engine features are trusted.
15. **Phase 12: Advisor CRM and collaboration.** Expand client records, pipeline, team access, tasks, reminders and advisor reporting without duplicating the financial source of truth.
16. **Phase 13: Documents and client portal.** Add document checklists, private uploads, digital document workflows, reviewed bank-letter generation and supported bank submission paths.
17. **Phase 14: Partner directory, insurance and rate-change email alerts.** Build consent-based referrals and configurable, deduplicated rate notifications with clear source and effective-date information.
18. **Phase 15: Feedback, API integrations and optional AI assistant.** Add business feedback/reporting and external integrations with authorization and audit trails. Add AI only after data access boundaries and source-grounded answer behavior are established.

The phases may be split into smaller pull requests, but do not skip prerequisites. Existing rate-validity behavior and the Bank of Israel average-rate tables must not regress. The later CRM, document, partner and AI features are planned scope, not a claim that comparable features are already implemented.

## Additional product scope: personal finance, mortgage guidance, advisor CRM and service workflows

This section integrates the additional product ideas supplied for Makeyev Finance and feature categories described in the user-provided SmartNPV material. Public SmartNPV API documentation also exposes concepts for client records, client workflows, document uploads, reminders, simulations and related integration endpoints. Use these as capability references, not as permission to copy SmartNPV's UI, texts, document library or implementation. Build Makeyev Finance's own UX and data model. Source reviewed 2026-10-23: [SmartNPV API documentation](https://api.snpv.co.il/). Verify current provider endpoint contracts, product availability and commercial permissions before any integration.

### Product principles and dependencies

- Treat the core mortgage schedule and verified source data as the calculation source of truth. Recommendations, graphs, reports, emails and AI answers must use that same data and must not create their own mortgage calculations.
- Build in layers. Secure persistence and role boundaries come before exposing mortgage, pension, insurance or client data in additional screens. Calculation-backed recommendations come after the relevant calculation phases. Do not let CRM polish delay core calculation and compare lifecycle work.
- Keep one primary domain with distinct public, consumer, professional and shop experiences. Follow the route/layout and module-boundary decisions in "One website, separate experiences"; do not collapse them into one UI or create separate deployments by default.
- At Step 0, inspect the actual repository and decide which existing user/profile/database/auth features already exist. Reuse Better Auth, current MongoDB models, mail delivery configuration and existing UI patterns where present. Do not create a second auth system or database layer by default.
- Treat the global CSS refactor as a separate staged engineering task. Inventory selectors and import order first, preserve the cascade during extraction, and gradually scope feature-owned styles with CSS Modules where practical. The stylesheet's line count is a maintainability signal, not proof that runtime performance is poor.
- Separate a consumer's personal financial workspace from an advisor's workspace. An advisor may see a consumer's records only through explicit, revocable authorization or a valid case/team assignment. Organization membership does not automatically grant unrestricted access to every client.
- Use least-privilege server-side authorization for every read, update, export, upload, download, sharing action and notification. Hiding controls in the UI is not access control. Audit sensitive access and sharing actions.
- Distinguish manually entered, OCR-extracted, official-source and estimated data. Store source, as-of date, last-verified date and unknown status where relevant. Never invent missing balances, pension values, rates or insurance data.
- Treat suggestions as explainable scenarios, not guaranteed outcomes or individualized professional advice. Show inputs, assumptions, risks and data coverage. Do not automatically change a user's real records or submit information to a third party without explicit confirmation.
- Persistently track each implementation step using the existing checklist and resume protocol. Add a completion note only after acceptance criteria and tests pass.

### Consumer account, roles and MongoDB persistence

Create or extend account capabilities after inspecting the actual project. Keep the current auth stack unless the audit proves it cannot support the required role and session model.

Minimum access concepts:
- **Consumer:** manages their own profile, household financial records, saved mixes/comparisons, documents, reminders, notifications and sharing permissions.
- **Advisor:** views and manages only clients/cases assigned to them or explicitly shared, subject to permissions.
- **Organization admin:** manages team membership, permitted case assignments and organization-level reports, but cannot bypass case-sharing and audit rules.
- **Platform admin:** add only if a real operational need exists. Keep platform administration separate from customer organization roles.

Define final role names and policies after checking existing models. Persist profile data, mortgage/loan/pension/insurance records, tasks/reminders, CRM case metadata, document metadata and notification preferences through the existing MongoDB data layer. Store uploaded file bytes in the repository's supported secure file/object storage when appropriate, with MongoDB retaining the metadata and authorization links, rather than assuming large binaries belong in a document record. Add indexes for ownership, organization/case lookups and due dates where justified.

Enforce owner, organization and share boundaries in server/database operations. Never trust a user ID, advisor ID, organization ID or role supplied by a client request. Use schema validation, safe migrations, audit records for sensitive changes, data minimization, secure file access and predictable deletion/export behavior. Avoid logging full financial profiles, identity numbers, documents, credentials or secrets.

### Personal financial profile and dashboard

Allow the user to save and maintain a private view of the household finances they choose to provide:
- Current mortgage and tracks, remaining balance, estimated remaining term, next variable-rate reset, linkage type, payment, rate and last verification date.
- Other loans and recurring debt obligations, with balances, rates, payments, maturity and optional payoff information.
- Pension and retirement-savings details, with provider/product, reported balance, contribution fields where appropriate, investment track, fees, report date and source. Do not assume a live pension-provider connection exists. Begin with reviewed manual entry/import unless a supported integration is confirmed.
- Insurance details, especially mortgage life insurance and property/structure insurance, including provider, premium, coverage, renewal date and documents. Keep insurance records distinct from mortgage cash flows unless a calculation explicitly includes the premium.
- Property value/equity and household income/expenses only where the user elects to store them.

Dashboard summary should surface known liabilities, monthly debt payments, mortgage balance/remaining term, insurance renewal dates and the date each figure was last confirmed. Label estimates, stale data and missing details clearly. Do not present pension balances as guaranteed future income or estimate retirement benefits from incomplete inputs.

Acceptance criteria: a signed-in user can create, edit, review, export where supported, and delete their own records; another user cannot access them; data survives reload; timestamps/source labels display correctly; unsupported integrations are not implied; and legacy user accounts still work.

#### Suggested persistence boundaries

Adapt this conceptual model to the application's existing MongoDB collections and naming conventions. It is a design guide, not an instruction to create duplicate collections if equivalent records already exist.
- `User` and existing Better Auth records remain the identity source. Keep roles/memberships and profile data separate where that fits the existing adapter.
- `FinancialProfile` stores user-selected goals/preferences and links to personal `MortgageRecord`, `LoanRecord`, `PensionSnapshot` and `InsurancePolicy` records. Financial records carry owner, source/as-of metadata and created/updated timestamps.
- `SavedMix` and `SavedComparison` keep their existing persistence contracts, including the independent comparison snapshot requirements above.
- `AdvisorOrganization`, `OrganizationMembership`, `ClientCase` and `CaseShare` represent team scope, assignments and explicit sharing. `CaseNote` keeps author/time metadata and belongs to a case.
- `WorkflowTask` and `Reminder` link to a case/client, owner, due time, state, channel preference and delivery status. `NotificationSubscription` stores opt-in, watched source, thresholds, locale and unsubscribe state.
- `DocumentMetadata` and `DocumentRequirement` store secure file references, case/owner, type, status, source/version, review and retention metadata. Do not store a public raw file URL as an authorization mechanism.
- `Partner` and `ReferralEvent` store provider categories, disclosure/consent status and referral history. `FeedbackSurvey` and `FeedbackResponse` retain their own access and retention policies.

All records must have a documented ownership and deletion/retention policy. Prefer references to canonical source records over duplicated values. Use immutable snapshots only where reproducibility requires them, such as saved comparisons or approved exports.

### Goal-based mortgage recommendations: home to live in vs investment property

At the start of a recommendation flow, explicitly ask for the property purpose:
- **Owner-occupied home:** prioritize sustainable affordability, payment resilience, total financing cost, rate/indexation exposure, flexibility and desired payoff horizon. Where affordable, compare a shorter-term option with a lower-payment option and show the extra monthly burden versus interest/time saved. Do not recommend the shortest term regardless of affordability or emergency reserves.
- **Investment/rental property:** collect expected monthly rent, expected vacancy, recurring property/management/maintenance costs, insurance, optional user-entered tax/other costs, available equity, financing details and the investor's cash-flow/risk goal. Model a 30-year mortgage as one possible scenario, not a mandatory recommendation. Compare shorter and longer terms on a common horizon and show effects on monthly cash flow, lifetime cost, equity and remaining balance.

For rental properties, calculate and explain at least:
- Gross rent minus mortgage payment as a simple first view.
- Estimated net monthly property cash flow after user-entered recurring expenses, insurance and vacancy allowance.
- Rent coverage of the mortgage payment, with numerator and included/excluded expenses clearly labelled.
- Stress scenarios such as lower rent, vacancy, higher expenses and future payment increases when the forecast engine can represent them.
- Break-even and remaining debt/equity on a common horizon.

Do not claim a rental property is profitable merely because gross rent exceeds the mortgage payment. Taxes, vacancy, repairs, insurance, transaction costs and terminal debt can change the result. If key inputs are missing, show a partial analysis with an explicit list of missing assumptions rather than a confident recommendation.

For an owner-occupied property, do not optimize only for lowest lifetime interest. Show payment volatility, CPI exposure, affordability, liquidity needs and flexibility alongside total cost. Recommendations must be generated from scenarios computed by the shared engine, not from a single hard-coded rule.

Acceptance criteria: the interface captures purpose and constraints; produces reproducible alternatives; every recommended metric links to inputs and assumptions; identical inputs return identical results; missing assumptions and stress cases are visible; and the user can save alternatives as independent mixes or comparisons.

### Mix and track explanations, amortization-method choice and what to repay first

Provide a plain-language explanation for every mix and track. Each explanation should identify the structure, expected payment path, nominal interest assumptions, CPI/indexation exposure, reset risk, grace period, term, expected total repayment and main trade-offs. State whether figures are forecast-based or verified current data. Do not guarantee that one mix is best for every borrower.

Explain schedule methods:
- **Spitzer:** generally offers a more level scheduled payment while rate and assumptions remain unchanged.
- **Equal principal (קרן שווה):** repays a more uniform amount of principal, so payments generally start higher and decline as interest falls. At the same rate and term, it commonly pays less interest than Spitzer because more principal is repaid earlier, but CPI, changing rates, fees and contract rules must be simulated rather than approximated.
- **Balloon and grace:** explicitly explain that a balloon leaves a maturity balance due, while grace is a separate period followed by amortization within the original term. Do not conflate them.

When asked which track to close first, generate a payoff-priority analysis from supported payoff scenarios. Compare interest avoided, CPI/indexation avoided, expected future reset risk, remaining term/balance, verified early repayment fees, monthly payment changes, cash reserves and the user's alternative use of cash. Rank only supported cases and show assumptions and trade-offs. Do not automatically recommend the highest nominal-rate track, or claim a definitive ranking if its statutory fee cannot be calculated reliably. Keep fee-dependent recommendations gated until the existing prepayment-fee phase is complete.

Acceptance criteria: explanations reconcile to outputs; the user can see why each option is ranked; method choice is simulated per track rather than assigned by a blanket rule; payoff recommendations include verified fees and common-horizon comparisons where supported; unsupported cases say that verified data is insufficient rather than inventing precision.

### Advisor panel and CRM workspace

Expand the existing deal overview and case-note foundation into an advisor workspace, reusing current persistence and UI patterns. A case should support client profile/contact details, household/deal summary, property and mortgage details, saved mixes/comparisons, reviewed offers and documents; configurable pipeline stages, stage history, owner/assignee, next action, follow-up date and dated notes; and tasks/reminders linked to the client, case or document.

Add a quick-action area for frequently used bank portals and official forms. Use an allowlisted, admin-maintained link registry with labels and checked URLs. Do not imply an external bank action completed merely because a link was opened. Provide client/business reports such as cases by stage, upcoming deadlines and task backlog only when metrics are available from stored data.

Support sharing a client/case between authorized advisors with explicit share/unshare actions, role/organization checks, visible collaborators and audit trail. Do not duplicate mortgage or comparison data into competing CRM-only records. Store references to canonical records and preserve independent snapshots only where the saved-comparison requirement calls for them. Define assignment transfer, revocation, archival and deletion. Add pagination and search for larger lists.

Acceptance criteria: access is limited by owner/team/share permission; task and stage history persists; reminder sends do not duplicate; case records survive reload; reassignment/revocation takes effect immediately; reports agree with source records.

### Digital documents, document checklist and customer portal

Build a document center with clear separation between:
- Private case documents and reviewed bank statements.
- A configurable checklist of documents required for a case, with required/optional status, requested/received/needs-correction/verified state, owner, due date and reviewer note.
- A digital document/reference library containing only official, licensed or otherwise authorized material. Store source, publication/effective date, version, locale and review/expiry status. Do not scrape or copy SmartNPV's document library.
- A client portal where clients can securely view requests, upload documents and see case status under specifically granted permissions. Share links must be revocable, scoped, expiring where appropriate and protected against enumeration.
- A bank-letter generator that fills an editable template from known client/deal data, flags missing fields and requires advisor approval before export/sending.
- Bank submission only where a supported and authorized integration exists. Otherwise prepare a download package/checklist and link to the bank's official channel. Never claim a bank received or approved an application without verified acknowledgement.

OCR-extracted figures remain untrusted candidates until a reviewer accepts them. Keep the original file, extraction uncertainty/confidence and source page/field where practical, plus reviewer approval history. Upload validation, private storage, size/type limits, malware scanning where available, retention rules, access logging and secure deletion are required before production use.

Acceptance criteria: checklist and files are case-linked; client/advisor permissions are tested; document changes are auditable; bank letters have a preview/approval path; uploads are never public by default; unsupported bank submission is clearly distinguished from a completed submission.

### Professional partners, affiliates and insurance

Add a service-provider directory next to the relevant client-service workflow. Configurable categories may include real-estate lawyers, mortgage/lending lawyers, realtors, mortgage/structure/life insurance agents, appraisers, accountants/tax professionals, pension/retirement professionals and other approved providers.

Support internal notes, contact details, service region/specialty, enabled state, referral tracking and optional affiliate terms. Clearly disclose when Makeyev Finance or an advisor may receive a referral fee or other benefit. The user must be able to decline a referral. Do not rank partners as objectively best based on payment or commission, and do not share client contact or financial data until the client explicitly consents to the specific sharing.

Insurance should initially support records, coverage/premium reminders and optional referrals. A future comparison feature must use current, comparable policy data and display exclusions, cover limits, fees and source/as-of timestamps. Do not present generic insurance information as an individualized coverage recommendation or assume a policy is suitable because it is affiliated.

Acceptance criteria: referral source and disclosures are visible; consent is recorded and revocable where applicable; only necessary data is shared; partner records are permission-controlled; commissions cannot silently influence financial recommendations.

### Email subscriptions and rate-change alerts

Support opt-in email alerts in two distinct categories:
1. **Public/reference rate updates:** alerts when a watched official benchmark or published dataset actually changes.
2. **Personal mortgage alerts:** reminders about a saved mortgage's known reset date, a manually updated offer, an expiring rate commitment, or a recalculation triggered by a relevant verified rate change when supported by the model.

For each subscription, store the watched source/rate/track, threshold if used, frequency/digest preference, locale, consent timestamp and unsubscribe state. Identify old and new values, percentage-point change, source, as-of/effective date, and whether a value is official or merely indicative. Do not describe a benchmark change as an automatic change to the bank's offer or a borrower's contractual rate.

Implement idempotent scheduled checks or webhooks only after verifying the source update mechanism. Deduplicate alerts, record send status and failures, retry safely, prevent repeated notifications for the same published change, and provide one-click unsubscribe/preferences. Email contents must not expose sensitive loan/pension data by default. Reuse the existing mail provider after auditing it, and keep credentials server-side.

Acceptance criteria: opt-in/out works; one source update produces at most the intended alert; stale/unavailable sources do not generate false alerts; source and dates are present; failures are observable/retryable; unsubscribe suppresses future sends.

### Customer feedback and business analytics

Allow an advisor or organization to create a short feedback survey linked to a client/case and workflow milestone. Support configurable questions, completion status, optional anonymous/attributed responses and clear purpose/consent. Report response rates and aggregated trends. Do not expose one client's response to unrelated advisors or treat a small sample as representative. Retain feedback under a documented policy.

Business reports should include only metrics calculable from trusted data, such as case stages, overdue tasks, processing times, reminder completion, mix/comparison activity and survey outcomes. Define each metric and denominator. Restrict organization-wide reports to authorized roles, minimize personal information, and ensure exports apply the same access rules as on-screen data.

Acceptance criteria: survey permissions, localization, aggregation rules and retention are tested; reports reconcile to source records; exports do not bypass authorization.

### API and external integrations

Design a versioned server-side API only after the core data model and authorization policy stabilize. Initial integrations may create/update leads and clients and retrieve authorized case/simulation summaries or workflow status. Add webhooks only when an event contract, signature validation and retry strategy are defined.

API keys/tokens must never be embedded in the browser bundle. Secrets are stored server-side. Keys need scopes, rotation/revocation and rate limits; endpoints validate payloads and enforce the same owner/team permissions as the UI; logs redact financial/personal values; and create/update operations use idempotency where retries could duplicate records. Document versioning, errors, permissions and limits. Integrate with SmartNPV or any bank/provider only if there is a clear product need, valid authorization and a supported contract. Do not use sample credentials or build to undocumented endpoints.

Acceptance criteria: documented API contract and permission tests exist; secrets remain private; repeated requests behave safely; errors are stable; all data access is auditable.

### Optional AI assistant

AI chat is a later, optional layer, not a prerequisite. Start with a read-only assistant that explains an existing mortgage, saved mix, chart or comparison using the exact records and assumptions selected by the user. It may summarize verified data and propose scenarios for review, but it must not invent rates/balances, guarantee savings, autonomously change a profile, send email, share documents or submit to a bank.

Every calculation-based answer should identify the saved record/scenario and as-of data used, state important assumptions, and link to the detailed calculation. If data is missing or unsupported, say so. If the assistant proposes an alternative mix, run the shared calculation engine and save it only after explicit user action. Enforce the same authorization boundaries as the rest of the application; never expose another user's records. Minimize third-party data transfer, exclude sensitive records by default and obtain explicit consent before processing sensitive financial documents. Treat document text as untrusted input rather than instructions. Provide a way to report incorrect answers and test against known calculations.

Acceptance criteria: access is scoped to authorized data; grounded answers identify selected records/assumptions; calculations are reproducible; no external action occurs without confirmation; privacy, prompt-injection and unsupported-answer tests pass.

### Source and scope notes

- User-provided feature descriptions are the source for the requested digital documents, feedback, overview, customer documents, bank letter, checklist, case notes, bank submission, client portal, business reports, workflow automation/reminders, advisor collaboration and API ideas.
- The public [SmartNPV API documentation](https://api.snpv.co.il/) is a reference for categories such as clients, status/workflow, documents, reminders, products and simulations. Confirm current endpoint contracts and commercial permissions before integration.
- These are product goals, not claims that SmartNPV's current service or Makeyev Finance's repository implements every feature. Build original components and wording; do not copy proprietary UI or content.

## Required feature: protect unsaved compare changes

When the user tries to leave the compare page while compare inputs have unsaved changes, show a confirmation modal consistent with the existing calculator's unsaved-changes experience. Inspect and reuse the actual calculator modal/component and navigation guard rather than creating a visually or behaviorally different mechanism.

### Dirty-state behavior

- Establish a canonical persisted-input baseline. Loading a saved comparison sets the baseline to that saved snapshot. A new comparison that already contains meaningful scenarios but has never been saved is unsaved and must be treated as dirty from initialization; a truly empty, untouched compare editor may remain clean until data is entered. Reset the baseline only after a successful save or successful load.
- Mark the comparison dirty when the user changes persisted comparison data, including scenario names, scenario count, scenario order, loan tracks, amounts, rates, terms, grace settings, approval dates that belong to the compare scenario, forecast assumptions, early-repayment settings, baseline selection, or other saved comparison options that actually exist in the application.
- Do not mark it dirty for transient presentation state such as a tooltip being open, hover, chart animation, or a tab change unless the project already saves that preference as comparison data.
- If the comparison matches its persisted baseline, navigate away without showing a prompt. A populated new comparison with no saved comparison ID has no persisted baseline and must prompt before its data is abandoned, even if the user has not edited it since opening compare. A blank, untouched compare editor should not prompt.
- Intercept internal app navigation using the app's established navigation mechanism. When the user attempts to reload or close the browser tab, use the native `beforeunload` warning if supported. Browsers do not permit a custom app modal for tab close, reload, or navigation outside the app, so do not promise one there.

### Modal actions

Provide three safe actions, with wording consistent with the calculator:

- **Save changes:** Save the current comparison. If this is a new, not-yet-saved comparison, create a saved comparison and request or confirm its title using the existing naming UX. Navigate only after persistence succeeds.
- **Discard changes:** Drop the unsaved changes and continue to the requested destination. Do not mutate a previously saved snapshot.
- **Stay on page:** Close the modal and keep all current edits intact.

If saving fails, show the normal error state, keep the user on the compare page, keep the edits intact, and do not continue navigation. Prevent duplicate submissions and duplicate prompts. A failed save must never clear the dirty state. After a successful save, reset the baseline to the saved snapshot. When discarding a previously saved comparison, restore that last persisted snapshot in the store before navigating; when discarding a new unsaved comparison, clear/dispose its draft so it cannot reappear when the user returns.

The guard must cover app navigation actions and the browser back/forward path where the routing framework allows interception. Add the native browser warning for true page unloads. Do not create an unsafe navigation loop or break the calculator's current modal behavior.

## Required feature: save comparison details in the profile

Add a **Saved comparisons** section to the user's profile using the existing saved-mixes UX and persistence conventions. A saved comparison contains up to four scenarios and must reopen as the same editable comparison, not merely as a screenshot or flattened results table.

### Persistence and data model

- Inspect the existing saved-mix model, server validation, API/actions, database conventions, and Better Auth session usage first. Extend the existing patterns rather than adding a separate auth or database stack.
- Store a stable comparison ID, authenticated owner, title, schema version, creation/update timestamps, scenario order, selected baseline (if applicable), and the complete supported editable inputs for every scenario. Include all calculation-relevant inputs needed to recreate the result, including rates/anchors/margins, track type, schedule type, principal, term, CPI assumptions, reset assumptions, grace and repayment settings when implemented, plus per-scenario approval-date inputs where present.
- Persist the input snapshot, not only derived totals or rendered chart points. Recalculate outputs through the same shared calculation engine after load. If result caching is retained for performance, treat it as disposable and validate it against the inputs/schema version.
- Save an independent snapshot. Editing/deleting a source saved mix later must not silently alter or invalidate a saved comparison. Source-mix IDs may be optional provenance only; never rely on them as the only stored scenario representation.
- Add schema validation and explicit versioned migrations for older records. Reject invalid, non-finite, oversized, or unsupported data rather than silently dropping values. If a record uses a newer schema the app cannot read, explain that it cannot be opened safely and preserve the original record; do not downgrade or overwrite it. Do not trust a client-supplied owner ID; derive ownership from the authenticated server session and enforce ownership on every read, update, and delete operation.
- Persist only data needed to reproduce the compare. Do not persist ephemeral UI state unless there is a clear existing convention for doing so.

### Profile and comparison actions

- List saved comparisons with title, updated date, scenario count, and a useful compact summary, following the saved-mix profile design.
- Open/load a saved comparison and restore all editable values, scenario order, and selected baseline.
- Rename, duplicate, and delete a saved comparison. Confirm destructive deletion, and keep deleting a comparison separate from deleting any saved mix.
- Allow saving a new comparison and saving changes back to the current comparison. Make **Save as new** available when it is useful to preserve a variant without overwriting the current snapshot.
- Show loading, empty, success, and error states. Do not display a saved-success state until the server confirms persistence.
- A loaded comparison becomes the clean baseline. Editing it makes it dirty. Saving updates the baseline. Duplicating creates a new identity and timestamp while preserving the scenario data. A populated unsaved comparison is dirty until its first successful save; an empty untouched editor can remain clean.
- Keep the maximum at four scenarios, and verify each stored comparison is still valid when loaded after a schema change.

### Acceptance criteria

- Leaving a dirty compare opens the modal; leaving a clean compare does not.
- Save succeeds and navigates only after the server confirms success. Save failure retains every edit and keeps the page open.
- Discard abandons only the unsaved draft. Stay preserves it.
- New and existing comparisons can be saved, listed in the profile, reopened, renamed, duplicated, and deleted.
- Saving/loading preserves scenario inputs, order, selected baseline, and calculation-relevant assumptions. Results after reload reconcile to the shared schedule.
- Editing or deleting an original saved mix does not change a previously saved comparison snapshot.
- Cross-user reads/updates/deletes are denied by server-side ownership checks.
- The feature is tested for Hebrew RTL and English LTR, light and dark themes, keyboard/accessibility behavior, error states, browser navigation, and a narrow viewport around 360px.
- Saved mixes, existing routes, calculator save behavior, and financial golden tests remain intact.

## Notes on statuses and correctness

- The source notes claim that the Bank of Israel average-rate tables and the first rate-validity slice are already shipped. Verify this in the live repository and preserve it if present.
- The approval date is described in the supplied notes as session-only for saved mixes. The new saved-comparison snapshot should preserve the date as part of that comparison's own scenario so reopening a saved comparison recreates its prior state. This does not automatically require changing the separate saved-mix schema.
- Early-repayment event simulation and statutory fees are separate. A payoff simulation without a verified applicable statutory fee must remain internal/test-only or explicitly marked incomplete.
- Monthly CPI indexation is a balance movement, not a separate cash payment. Any chart claiming payment composition must follow the reconciled components defined below.
- SmartNPV is a product reference for capabilities, not a source for copying its UI or wording. Build original UI and copy.

---


## Validation audit and corrections (reviewed 2026-10-23)

### Scope and confidence

This is a review of the written master plan plus checks against current public Bank of Israel pages. It is **not** a source-code audit: the repository itself was not provided in this review. File paths, shipped-status claims, test counts, APIs, current calculation behavior, and schema descriptions below remain assertions from the supplied October 20, 2026 archive notes until Step 0 verifies them against the actual repository.

The corrections in this section and the calculation specification below override conflicting statements in the retained tutorial notes. Tutorial-derived details are useful feature discovery, not proof of a current legal rule or the reference product's exact internal formula.

### Findings that are supported by current official sources

- **Approval-in-principle validity:** The Bank of Israel says the approval in principle is valid for 24 days from issue, subject to the customer information being correct and policy-rate changes affecting the prime component as specified. Do not repeat the unsupported additional claim that the document itself has a separate validity of approximately three months. Source: [Bank of Israel mortgage-transparency reform](https://www.boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/).
- **Prime rate:** Prime is the Bank of Israel policy rate plus 1.5 percentage points. The model must still represent when the policy rate changes and how the contractual prime margin applies. Source: [Bank of Israel mortgage-transparency reform](https://www.boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/).
- **Bank of Israel average mortgage rates:** The published mortgage average rates are effective annual rates, published monthly, with separate indexed and non-indexed tables and an applicability period. They are not a universal current bank offer. Any use in discounting or statutory fee calculations must preserve the rate basis, linkage class, remaining-term bucket and effective date. Source: [Bank of Israel average mortgage rates](https://www.boi.org.il/information/interestrates/mortgage).
- **Payment-to-income (PTI):** The Bank of Israel consumer guidance describes PTI above 40% as high-risk. It does not support treating 40% as a universal hard validation limit for every application. The product must implement the currently applicable regulatory definition and display a high-risk warning where appropriate. Source: [Bank of Israel mortgage-transparency reform](https://www.boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/).
- **Early-repayment fees:** Bank of Israel publishes mortgage rate tables specifically for the fee calculation and identifies the rates as effective annual. Circular 2103 is a source for the formula, but must be checked together with the currently applicable Banking Order and subsequent amendments. Do not implement the simplified `min(original rate, average rate at origination)` rule or the tutorial's age-based discount tiers as a universal legal formula. Sources: [BOI mortgage average rates](https://www.boi.org.il/information/interestrates/mortgage) and [BOI Circular 2103](https://www.boi.org.il/roles/supervisionregulation/circulars/cir2103/).
- **Capital risk-weight claims:** The tutorial's 35% / 50% / 60% capital-allocation figures and the asserted 100% treatment for selected borrowers are not approved current rules for this application. An older official BOI publication described a 35% / 50% / 75% risk-weight framework, illustrating that the supplied 60% figure is not safe to hard-code. Verify the current operative directives, separate regulatory risk weights from bank pricing, and do not map a risk weight directly to an interest-rate increase without a documented, calibrated pricing model. Historical reference: [BOI guidance on housing-credit risk weights](https://www.boi.org.il/en/communication-and-publications/press-releases/draft-guidelines-on-credit-for-housing-and-real-estate/).

### Calculation and product corrections required by this review

1. **The imported equation block was corrupted by formatting.** It has been rewritten below as readable formulas. Never implement from the broken fragments that appeared in the pasted source.
2. **Rate bases must be explicit.** `annualRate / 12` is a nominal-annual-rate convention, not a universal conversion. For an effective annual rate, the equivalent monthly rate is `(1 + annualEffectiveRate)^(1/12) - 1`. Bank of Israel average mortgage rates are effective annual rates. Do not feed them into a nominal-rate formula without conversion where conversion is required.
3. **Annual CPI must not accidentally be applied as a full annual rate every month.** If the simulation uses an annual-effective CPI assumption as an approximation, convert it to a monthly-effective rate with `(1 + annualCpi)^(1/12) - 1`. For a more faithful Israeli mortgage model, use the appropriate published CPI index levels, base index and contractual publication/indexation lag. Preserve the current month-one behavior only as a verified compatibility rule, not as an assumption about every real mortgage contract.
4. **Payment composition is valid only under its stated field definitions.** The three-way chart identity is `netPrincipal + indexation + interestPaid = scheduledPayment` for the existing no-capitalized-interest model. Once grace, capitalization, extra payments or staged draws exist, track accrued interest, interest paid, capitalized interest, cash principal repayment, indexation, draw events, fees and payoff events separately. Do not reuse the old identity blindly.
5. **Return per shekel is not a time-value-of-money metric.** `sum(all scheduled cash payments) / amount borrowed` is an undiscounted nominal repayment ratio. It does not discount early versus late payments. Keep it separately named from NPV, IRR and duration.
6. **NPV and duration need a consistent time basis.** For monthly cash flows and an effective annual zero-coupon yield `y_t`, use a discount factor consistent with `t / 12` years, e.g. `(1 + y_t)^(t/12)`, or use exact dates/day-count conventions when available. Do not exponentiate an annual yield by the number of months.
7. **A lower lifetime payment total does not automatically mean refinancing is better.** Use a common comparison horizon. If either loan has a remaining balance at that horizon, include the terminal debt position or an appropriately defined payoff value. Show cash-flow break-even separately from economic/NPV break-even. Account for fees paid in cash versus capitalized into principal exactly once.
8. **PTI is not automatically the first post-grace payment divided by income.** Keep first payment and representative/planning payment as distinct outputs. Calculate regulatory PTI from the current applicable legal definition and required payment measure, which may differ from both.
9. **Rate-reset behavior is track-specific.** Prime follows changes in the policy/prime path subject to the contract. Other variable tracks update at their contractual reset dates. Fixed tracks do not reset. Do not force every track through one generic periodic reset rule.
10. **Mortgage-linked CPI is not just an arbitrary monthly percentage.** The detailed model should document the CPI series, base index, publication lag, index ratio, floors/negative-index treatment where relevant, and which event date applies. A monthly percentage forecast is acceptable as a transparent scenario simplification but must not be described as a bank-accurate payoff statement.
11. **OCR can reduce manual entry but cannot eliminate errors.** Extracted data must be shown for human review, with source-page/field confidence where practical. Missing values remain unknown; never silently guess them.
12. **Automatic rate suggestions are estimates unless a verified bank-specific offer is loaded.** Distinguish official public data, derived curves, internal pricing heuristics and a bank's actual offer. Show source and as-of date, stale/unavailable states, and model assumptions.
13. **Risk-weight and LTV data are different concepts.** Do not place capital risk weights in a generic pricing dropdown or infer loan eligibility from them. Every regulatory value needs a current source, effective date and test fixture.
14. **Legacy calculations should be preserved only if verified as correct.** Golden tests protect against accidental change, but a confirmed financial bug requires an explicitly reviewed correction and updated golden fixtures, not indefinite preservation of the bug.

### Reference status labels

Use these labels when reviewing the plan or implementation:

- **Verified externally:** Supported by an official source linked above, for the scope stated.
- **Source-derived:** Described in the supplied SmartNPV tutorial summary, not independently established as a legal or technical specification.
- **Repository-claimed:** Described as shipped or missing in the October 20, 2026 archive notes; must be checked in source code during Step 0.
- **Requires official verification:** Do not ship as a complete legal/regulatory calculation until the current official rule and worked examples are documented.

## Supplied reference brief and detailed implementation requirements
The following normalizes the original SmartNPV tutorial analysis, architecture sketch, data-model idea, formulas, chart list and advisor workflow into readable form. The tutorial is a product-capability reference. It is not a legal specification, and it does not override the validation corrections above or the phased implementation plan below.

### Product and workflow capability inventory

#### 1. Mix construction and setup (video: 00:03-05:18)

- Give each mortgage mix a descriptive name, optionally including bank, date or strategy (video 00:18).
- Allocate the requested loan amount across tracks either by exact ILS amounts or percentages (video 00:40). The tutorial's example uses a 33% allocation. Show unallocated or over-allocated amounts clearly and validate that percentages/amounts reconcile to the intended total.
- Track setup includes repayment schedule, track/rate type, principal amount, percentage of total, term in months, contractual anchor/margin where applicable, and reset frequency for eligible variable tracks (video 01:36; example reset periods are 12, 36 or 60 months).
- Referenced track families include fixed unindexed (קל"צ), fixed CPI-linked (ק"צ), variable unindexed (מל"צ), variable CPI-linked (מ"צ), prime, and Ministry eligibility loans.
- Referenced schedules include Spitzer, equal principal, partial balloon and full balloon, plus bank-specific variants. Implement a bank-specific schedule only when its mechanics have been documented and tested.
- The tutorial demonstrates scanning an in-principle approval PDF to prefill bank, tracks, amounts, terms, anchors and rates (video 02:12). OCR reduces manual work but must not be claimed to eliminate input errors; the user reviews extracted fields before accepting them.
- The Ministry of Housing eligibility flow takes applicable borrower/eligibility details, including the source-mentioned points, marital status, children, years married and location (video 03:39), and uses verified official rules or an official eligibility source. It may populate an eligibility track only after review.
- The reference product uses explicit saving and a support-ticket modal (video 04:28). Keep unsaved changes visible and protect navigation. A support-ticket workflow may allow the user to attach/share a case only after explicit consent.

#### 2. Rates, anchors, margins, grace and payment summaries (video: 05:18-14:45)

- When a track is created, an indicative rate may be suggested from validated current data and a documented model (video 05:20). The tutorial claims BOI published averages may lag the current market by about two months and contrasts them with daily estimates; treat this as a tutorial claim, not a fixed latency fact. Do not claim real-time bank rates unless the data source and refresh cadence substantiate that claim. Public BOI averages are reference data, not a bank's guaranteed quote.
- The tutorial cites LTV buckets up to 45%, 45%-60% and above 60%, with claimed capital weights of 35%, 50% and 60%, and says some large (over ILS 5 million), high-debt-to-income or all-purpose/pledge loans can receive a 100% weight (video 06:55). These figures are **unverified and must not be implemented as current rules or direct rate multipliers**; see the audit above.
- An anchor is the benchmark defined by the relevant track/contract; a margin is the contractual addition or subtraction (video 09:00). A user can negotiate the bank margin, but should not be allowed to rewrite a market anchor as if it were negotiable. The available anchor and reset rule depend on the actual track.
- An anchor-refresh action may sync the selected bank/product's published anchor (video 10:08), displaying its source and as-of date. Missing or stale data must be explicit.
- Partial grace means scheduled interest payments without scheduled principal amortization, subject to contract-specific indexation. Full grace means no scheduled payment and accrued unpaid interest is capitalized if that is the contract assumption (video 11:25). Grace remains separate from a balloon schedule.
- Show the first actual scheduled payment separately from a representative/planning payment (video 13:46). Do not treat the post-grace payment alone as regulatory PTI unless the applicable current rule says to do so.

#### 3. Staged releases and early repayment (video: 14:45-30:14)

- Staged releases support construction and phased-purchase scenarios (video 14:45). The video demonstrates milestones such as 1, 5 and 8 months, either a uniform percentage (example: 20% per milestone) or manually entered amounts per track. Interest and CPI apply only from the applicable draw date under the selected date/day-count convention. The tutorial describes a safety lock while staged release is active (video 18:38); implement it only with a clear exit/recovery path and prevent inconsistent partial state.
- Support a full mix payoff, full track payoff and partial extra-principal payment at a selected event time (video 19:15). The plan's default monthly convention places the event after that month's scheduled payment and must say so in the UI.
- Partial prepayment has two common modes (video 20:07): shorten the remaining term while keeping the payment basis as constant as the contract permits, or keep the original maturity and recalculate the payment. For CPI-linked or variable-rate tracks, do not promise a constant nominal ILS payment if CPI or the rate can change.
- A regulatory prepayment-fee tool may include an interest-differential/discounting component and other applicable fee components, discounts or exemptions (video 22:51). The tutorial's simplified condition and its suggested age bands (no discount in years 1-3, 20% in years 3-5 and 30% after year 5) are not a formula to implement. Verify the current order, amendments, supported loan type and official examples before public release.
- A hypothetical rate-drop stress test (video 26:30; examples: 0.5, 1 or 2 percentage points, or a labeled historical-minimum scenario) must be labeled as a scenario assumption. A penalty trajectory (video 27:10) is recalculated for each date/rate scenario and is not guaranteed to decrease monotonically.
- An effective-rate surcharge may be considered only after a complete fee calculation is verified; define exactly what cash flows and fee treatment it compares. The tutorial's proposed calculation is `annualized IRR with the verified fee capitalized - base annualized IRR`; validate the fee capitalization, IRR basis, and comparison scenario before using or labeling this derived metric.

#### 4. Financial data, forecasts and advisor metrics (video: 30:14-48:19)

- The proposed financial repository includes historical Bank of Israel rates, CPI and construction-cost indices, and nominal/real government zero-coupon curves (video 29:18). Each dataset needs source, as-of date, availability/staleness status, validation and a safe fallback.
- Scenario forecasts can contain up to 360 monthly CPI assumptions, policy/prime rates and variable-rate anchors. The tutorial describes BOI research forecasts (video 31:40) and custom forecasts with autocomplete/interpolation (video 38:39). User-entered milestones may be filled using deterministic interpolation. A curve inferred from market prices is an implied market scenario, not an authoritative prediction of future CPI or policy rates.
- The effective loan IRR (שת"פ) is calculated from borrower cash flows, including the actual schedule, indexation and rate changes represented by the scenario (video 30:31). The source gives an illustrative 2.7% initial-rate scenario that could have a higher projected IRR than prime after forecast changes; that example is illustrative, not a verified result. Its nominal/real interpretation and fee treatment must be stated.
- Return per shekel is the undiscounted lifetime scheduled payments divided by the initial amount borrowed. It is useful for nominal-total comparison, but does not encode timing or present value. The tutorial gives example values of 1.60 versus 1.83 and claims a time/duration element; that claim conflicts with the supplied ratio formula. Preserve the values only as illustrative source examples. Before implementing this metric, either keep the plain undiscounted ratio or define a separate, explicitly named time-value metric with its own tested formula.
- An app-defined market-spread metric may compare a track's rate with a matched nominal or real government zero-coupon benchmark at a compatible duration (video 33:46 and 41:50). The source proposes `trackSpread_i = compatibleTrackRate_i - matchedCurveYield_i`, then `mixSpread = sum(w_i * trackSpread_i)` using `w_i = trackPrincipal_i / totalPrincipal`. Treat that weighting as a source-proposed convention, not a proven standard. Before implementation, confirm the annualization/compounding and nominal-versus-real basis, define whether weights use original principal or current outstanding balance, document curve interpolation and duration, and test the result. It is not the same as the bank's contractual margin and is not a regulated universal measure.
- PTI is shown in the source video around 47:45 and requires its own source-verified rule and relevant payment measure. The BOI consumer page characterizes PTI over 40% as high-risk; do not implement 40% as a universal absolute rejection rule based only on the tutorial.

#### 5. Compare tools and comparative charts (video: 48:19-58:52)

- Duplicate a mix to test one controlled change, such as reallocating ILS 50,000 from variable to fixed (video 48:30).
- The source demonstrates a head-to-head comparison (video 49:17), a multi-mix summary for up to four mixes (video 50:17), and merging a standard mortgage with a supplementary loan (video 51:00), for example a loan that supports the borrower's equity. A combined view must preserve each original schedule.
- Compare two mixes head-to-head and support a multi-mix table/chart for up to four scenarios if accepted by the app's design. Blue/red/green were the reference video's color convention only; use the app's existing accessible palette.
- A merged/consolidated view may show the combined obligation of multiple loans. Preserve each original track's separate schedule, dates and contractual assumptions. Do not bypass `MAX_TRACKS` by pretending several loans are one ordinary mix; use a separate loan-group/portfolio aggregation model if needed.
- Useful charts include monthly repayment, remaining debt, reconciled payment composition (nominal principal reduction, CPI indexation and interest actually paid), annual cash-flow difference, cumulative savings/break-even, estimated payoff fees, and scenario forecast curves.
- A cumulative-savings chart (video 55:40-57:35) must use an explicit sign convention and a common comparison horizon. The source gives an illustrative case with ILS 700 higher monthly payments over the first ten years but ILS 31,000 cumulative savings by years 20-30; this is a video example, not a verified model result. If remaining balances differ at the horizon, include the terminal debt position or clearly label the chart as cash-flow-only. A lower monthly payment caused by extending the term must not automatically be presented as net financial savings.

#### 6. Reports and advisor workflow (video: 58:52-64:05)

- Suggested outputs include a single-mix report, 1-on-1 comparison, multi-mix summary, and monthly amortization schedule (video 59:00). The reference supports Hebrew, English and Russian; the project should implement all languages it actually supports and not add a language without complete translations.
- Allow report sections/metrics to be included or hidden where appropriate (the source mentions IRR/שת"פ, NPV/ענ"ן and market spread), but do not hide legally or financially material assumptions without a clear indication that the report is abbreviated.
- A compact overview may show client/property details, equity, property value, requested loan and income alongside simulation results (video 63:00).
- A case log can record client notes, requests and advisor recommendations (video 63:16). Support-case sharing must be opt-in and should expose only the selected case data.
- Rate validity should show the issue date, status, expiry date and an actionable warning (video 63:26). A notification countdown can be added after the underlying date logic and notification delivery are verified; the tutorial's seven-days-before-expiry reminder is an example of a configurable threshold, not a legal rule.

#### 7. Refinancing workflow (video: 64:05-75:29)

- Model the existing mortgage separately using the payoff statement's date, outstanding balance, track details, current and historical rates where available, next reset date, remaining term and each applicable fee (existing-mortgage view video 64:18; payoff statement scan video 65:16). Extract monetary values no more precisely than the source supports and require review. Multiple reports must be merged deliberately without overwriting earlier tracks (video 65:55).
- Bank-specific document handling, including the tutorial's noted Mizrahi Tefahot report nuance (video 67:44), requires fixtures for each supported document version. The tutorial claims some report layouts may bundle operational management fees into quoted interest/spread figures; only normalize this when the source layout and mapping are verified. OCR must not infer anchors/margins that are not present or derivable from verified fields.
- Duplicate the existing mortgage into a proposed comparison without modifying the source record. Make fee handling explicit: cash-paid fees enter the comparison cash flows once; capitalized fees increase the new principal and must not also be counted as a separate paid cash outflow.
- A visual marker for historical tracks (the video's "purple dot", video 69:22) is useful only if the calculations actually preserve the old rate-reset calendar. For a variable track, the next reset is determined from the original reset schedule and current as-of date, not blindly from month zero.
- Compare keep-versus-refinance cash flows on the same horizon, accounting for fees and end-of-horizon liabilities (feasibility video 71:00). The source also proposes a break-even IRR for refinancing (שת"פ לצורך מחזור, video 73:16), but does not provide a sufficiently specified equation; its stated link to total lifetime repayment is not enough to implement this as an IRR threshold. Break-even is a cash-flow/NPV comparison, not simply a comparison of two lifetime repayment totals. Any proposed break-even IRR must have a separately documented equation and test cases.

### Suggested data model (conceptual, adapt to the actual repository)

These interfaces describe the required concepts, not a mandate to copy them literally. Reuse the current app's types, schema validation and database conventions.

```ts
interface Deal {
  id: string
  clientName: string
  propertyValue: number
  requestedLoanAmount: number
  ltv: number
  monthlyNetIncome: number
  dealType: 'FIRST_HOME' | 'UPGRADER' | 'INVESTMENT' | 'ALL_PURPOSE'
  eligibilityPoints?: number
  mixes: MortgageMix[]
  existingMortgage?: ExistingMortgage
}

interface MortgageMix {
  id: string
  name: string
  bankCode?: string
  approvalDate?: string // YYYY-MM-DD; rate validity is derived from this and the current date
  tracks: MortgageTrack[]
  stagedReleases?: StagedRelease[]
  isLocked: boolean
}

interface MortgageTrack {
  id: string
  type: 'PRIME' | 'FIXED_UNLINKED' | 'FIXED_LINKED' | 'VARIABLE_UNLINKED' | 'VARIABLE_LINKED' | 'ELIGIBILITY'
  scheduleType: 'SPITZER' | 'EQUAL_PRINCIPAL' | 'BALLOON_PARTIAL' | 'BALLOON_FULL'
  principal: number
  percentageOfLoan?: number // derived from principal and mix total, or validated against it
  termMonths: number
  baseAnchor?: number
  margin?: number
  contractedAnnualRate?: number // authoritative for fixed-rate tracks; derived for anchor/prime tracks
  rateBasis: 'ANNUAL_NOMINAL' | 'ANNUAL_EFFECTIVE'
  balloonAmount?: number // required for a partial balloon when using an amount-based structure
  balloonPercentage?: number // alternative to balloonAmount; validate that only one representation is authoritative
  adjustmentFrequencyMonths?: number
  gracePeriodMonths?: number
  graceType?: 'PARTIAL' | 'FULL'
  historicalReferenceDate?: string // YYYY-MM-DD when relevant to existing-loan reset timing
}

interface StagedRelease {
  id: string
  monthIndex: number // one-based; use an actual date instead when day-level accrual is supported
  mode: 'PERCENTAGE' | 'TOTAL_AMOUNT' | 'PER_TRACK_AMOUNT'
  percentageOfApprovedAmount?: number
  totalAmount?: number
  trackAllocations?: Array<{ trackId: string; amount: number }>
}

interface ExistingMortgageTrack extends MortgageTrack {
  currentBalance?: number // unknown until verified from a payoff statement or entered and reviewed
  originalPrincipal?: number
  originalStartDate?: string
  lastRateResetDate?: string
  nextRateResetDate?: string
  maturityDate?: string
  dataStatus: 'VERIFIED' | 'USER_REVIEWED' | 'PARTIAL' | 'UNKNOWN'
}

interface ExistingMortgage {
  id: string
  asOfDate: string
  totalPayoffBalance?: number // unknown if not supported by verified source data
  tracks: ExistingMortgageTrack[]
  sourceDocumentIds?: string[]
  dataStatus: 'VERIFIED' | 'USER_REVIEWED' | 'PARTIAL' | 'UNKNOWN'
}

interface ValidatedAssumptionsSnapshot {
  schemaVersion: number
  capturedAt: string
  items: Array<{
    id: string
    kind: 'CPI_MONTHLY' | 'POLICY_RATE' | 'PRIME_RATE' | 'VARIABLE_ANCHOR' | 'ZERO_CURVE'
    scope: 'MIX' | 'TRACK'
    trackId?: string
    monthValues?: number[]
    datedValues?: Array<{ date: string; value: number }>
    rateBasis?: 'ANNUAL_NOMINAL' | 'ANNUAL_EFFECTIVE' | 'MONTHLY'
    sourceKind: 'USER_ENTERED' | 'OFFICIAL' | 'MARKET_DERIVED' | 'APP_DEFAULT'
    sourceUrl?: string
    asOfDate?: string
    effectiveFrom?: string
    effectiveTo?: string
  }>
}

interface SavedComparison {
  id: string
  ownerId: string // assigned by the authenticated server, never trusted from client input
  title: string
  schemaVersion: number
  calculationModelVersion: string
  createdAt: string
  updatedAt: string
  scenarioOrder: string[]
  baselineScenarioId?: string
  scenarios: MortgageMix[] // store full editable snapshots, not only source-mix IDs or chart output
  assumptionsSnapshot: ValidatedAssumptionsSnapshot // versioned forecast/rate inputs, provenance, and as-of metadata actually used
}
```

Notes:
- The source's `capitalAllocationRate` and `rateHoldExpiryDays` should not be copied as unqualified persisted facts. A capital risk weight needs a verified current legal source and a distinct meaning. Remaining days are derived from `approvalDate` and `now`, not stored as a value that quickly becomes stale.
- Avoid persisting both allocation amount and percentage as independent truth. Use the amount or percentage selected by the user as the authoritative input and derive the other value, with a visible unallocated remainder.
- Avoid storing rate, anchor and margin as three independently editable fields with no reconciliation. Use a track-type-specific rate definition and derive its current effective rate from the applicable contract terms.
- `isLocked` may be derived from a validated staged-release state rather than persisted as a free-standing value that can become inconsistent. If it is stored, define and test how it is reconciled after load/migration.
- Persist date-only values as normalized strings where they represent calendar dates. Use real timestamps for events that require time-of-day or day-count accrual.
- Define `ValidatedAssumptionsSnapshot` with a schema/version, the exact values or curves used, date/month alignment, source kind (user-entered, official, market-derived or app default), source URL where available, and as-of/capture timestamps. Validate the payload server-side; do not treat an arbitrary `Record<string, unknown>` as validated merely because it is typed as unknown. A saved compare is an independent input snapshot. Store source-mix IDs only as optional provenance; changing or deleting a saved mix must not mutate a saved comparison.

### Calculation specification: formulas and units

The following definitions are the mathematical starting point for tests. The legal contract, indexation method and actual app's verified conventions determine which variant is used for a given track.

#### 1. Rates and repayment schedules

Use one internal periodic-rate unit, and convert input rates explicitly:

- If a contract rate is specified as an annual nominal rate compounded monthly, `r = annualNominalRate / 12`.
- If a source gives an effective annual rate, its equivalent monthly rate is `r = (1 + annualEffectiveRate)^(1/12) - 1`.
- Do not mix these conventions. In particular, BOI's average mortgage-rate tables are effective annual rates.

For a standard fully amortizing Spitzer schedule with opening balance `P`, periodic rate `r` and `n` remaining monthly payments:

`PMT = P * r / (1 - (1 + r)^(-n))`, when `r != 0`.

For `r = 0`, use `PMT = P / n`. Use numerically stable handling for rates close to zero. This formula is the baseline for an unindexed constant-rate track; CPI linkage and rate resets require their explicit balance/payment update convention.

For equal-principal amortization on an unindexed track, the scheduled principal installment is `opening amortizable principal / remaining amortization periods`; the payment is scheduled principal plus interest for that period. For indexed or resettable tracks, define how the contract adjusts the nominal principal installment and payment rather than assuming the nominal ILS amount stays fixed.

For the source brief's illustrative 100,000 ILS loan over 360 months at a 6% annual nominal rate, `r = 0.06 / 12` and the standard Spitzer payment is approximately **599.55 ILS per month**, before fees and any indexation. At a zero rate, 100,000 / 360 is approximately **277.78 ILS per month**. These are formula sanity checks, not complete bank quote reproductions.

#### 2. CPI indexation and balance ledger

Let `B_open` be the opening balance, and let `q_t` be the contractual index ratio for the period. Then, in a simplified monthly model, `B_after_index = B_open * q_t` and `indexation_t = B_after_index - B_open`. The index ratio should be based on the relevant published CPI index levels, contractual base index and applicable lag. If the product offers a simpler user-entered monthly-rate scenario, label it as an approximation.

Keep these concepts separate in the calculation ledger:

- `indexation`: change in balance caused by CPI linkage; not a separate cash payment by itself.
- `interestAccrued`: interest earned by the lender during the period.
- `interestPaid`: interest covered by the actual scheduled payment in the period.
- `interestCapitalized`: accrued interest not paid and added to the balance.
- `cashPrincipalPaid`: cash applied to principal/balance repayment.
- `scheduledPayment`, `extraPrincipalPaid`, `fullPayoffAmount`, `drawAmount` and `feeAmount`: explicit cash flows/events.

Validate each month's balance with an explicit roll-forward. For a model that records the components above separately, a general form is `B_close = B_open + indexation + interestCapitalized + drawAmount + capitalizedFeeAmount - scheduledPrincipalPaid - extraPrincipalPaid - payoffPrincipalPaid`. Omit event terms that do not occur in the period. A fee paid in cash is not added to the balance; a fee capitalized into a refinance balance is added exactly once as `capitalizedFeeAmount` and remains separately identifiable as a fee. Do not include interest already paid in `interestCapitalized`. Every term must follow the app's declared event order and contract convention.

For the current fully amortizing model only, where no interest is capitalized and row `principal` means `scheduledPayment - interestPaid`, the chart components are:

- `netPrincipal = row.principal - row.indexation`
- `indexation = row.indexation`
- `interestPaid = row.interest`

Therefore `netPrincipal + indexation + interestPaid = scheduledPayment`, within a specified floating-point tolerance. Preserve negative `netPrincipal` if it occurs; do not clamp it to zero. Both the calculator and compare charts must call the same pure helper.

The lifetime identity `sum(cashPrincipalPaid) = original principal + total indexation` is only valid for a fully amortized indexed loan with zero ending balance and no other principal events or capitalized interest. The corresponding `total payments = original principal + total indexation + total interest` identity also assumes the same simplified case, with no fees or external cash-flow events. Tests must encode the scope, not apply these equations unconditionally to grace, payoff, staged-release or refinance cases.

#### 3. Monthly event order

Use one documented event order across calculator, compare, payoff and refinance schedules:

1. Validate input values and resolve events effective at the start of the period, including eligible disbursements and contractual rate resets.
2. Determine the rate effective for the period. Prime follows the modeled BOI/prime path; other variable tracks reset only on their contractual dates; fixed tracks do not reset.
3. Apply the contract-appropriate CPI index ratio to eligible balances. Preserve the current month-one behavior only if Step 0 verifies it and compatibility requires it; document any deviation from contract-level indexation.
4. Accrue interest under the selected periodic-rate/day-count convention on the contractually correct balance.
5. Calculate scheduled payment using current balance, remaining term, schedule type, rate and grace state.
6. Apply the scheduled payment. Record interest actually paid and cash principal separately; in full grace, scheduled payment may be zero and unpaid accrued interest may capitalize.
7. Apply a configured extra principal payment or full payoff after that month's scheduled payment. The UI must state this timing convention. Apply the payoff balance and any verified statutory fee as separate amounts.
8. Record closing balance, all component ledger movements and cash flows. Validate the balance roll-forward.

For events occurring mid-month, either support actual dates and day-count accrual correctly or constrain them to documented month boundaries. Do not silently model a mid-month release or payoff as if it occurred on day one.

#### 4. IRR, NPV, duration and return per shekel

- **Effective loan IRR (שת"פ):** Construct borrower-perspective dated cash flows. Loan advances are positive inflows to the borrower; repayments and borrower-paid fees are negative outflows. For uniform monthly periods, place the initial loan advance at `t = 0` and monthly repayments/fees at their corresponding period indexes, then solve `0 = sum(CF_t / (1 + r_m)^t)` for the monthly rate and annualize as `(1 + r_m)^12 - 1`. With dated/irregular cash flows, use a date-aware XIRR-style equation and state the day-count basis. For staged draws, include each draw on its actual modeled date. IRR solvers must detect missing or non-unique roots; prefer a bracketed/safeguarded method over unguarded Newton-Raphson alone.
- **NPV against a government zero curve:** For a cash flow at month `t`, if `y_t` is an effective annual spot yield matched to that maturity, discount using the matching annual time fraction, for example `PV_t = CF_t / (1 + y_t)^(t/12)`. Prefer actual payment dates and the curve's required compounding/day-count convention when supported. Do not use `(1 + annualYield)^t` where `t` is counted in months.
- **Macaulay duration:** `DurationYears = sum((t/12) * PV(payment_t)) / sum(PV(payment_t))`, where `payment_t` is a positive future repayment cash flow and the initial loan advance is excluded from this duration weighting. For conventional Macaulay duration, discount payments consistently at the loan's yield/IRR basis so the positive repayment PV denominator corresponds to the loan value; if discounting each maturity at a government spot curve, label the result as a curve-discounted weighted-average time unless the chosen definition explicitly calls for it. Do not use the signed borrower IRR cash-flow stream whose PV sums to zero as the duration denominator.
- **Return per shekel:** `sum(scheduled borrower payments) / original amount disbursed` is an undiscounted nominal total ratio. Decide and document whether it includes indexation, fees and payoff payments. Do not describe it as accounting for time value.
- **Market spread:** Only compare rates with matching annualization/compounding and a matching nominal versus real curve, linkage, duration and date. For example, compare unindexed nominal loan rates with nominal yields and CPI-linked real loan rates with real yields. Define interpolation and portfolio weighting. Label this as an app-defined benchmark metric, not the contractual bank margin or a statutory metric.

#### 5. Grace, payoff, fees and refinance comparisons

- **Partial grace:** scheduled principal is zero during the grace months; interest is paid under the assumed contract convention. CPI linkage may continue on indexed tracks.
- **Full grace:** scheduled payment is zero; accrued unpaid interest capitalizes if that is the scenario's stated contract assumption. The post-grace schedule amortizes the resulting balance over the remaining original term, not an automatically extended term.
- **First versus representative payment:** first payment is the actual first scheduled cash payment. Representative payment is a separate planning output. It must not be treated as the legally required PTI amount unless the current rule has been verified.
- **Payoff events:** after the scheduled payment, apply the extra principal or full closure to the remaining balance. Report future scheduled payments avoided separately from cash paid today. Keep the statutory fee separate from principal/indexation/interest.
- **Prepayment fee:** use the currently applicable official order, amendments, correct BOI rate table and term/linkage buckets, all applicable fee components, discounts, exemptions and rounding rules. Document source/version/date and fixtures. A fee model that covers only selected loan types must say unsupported for all others and stay gated from public complete-fee wording.
- **Refinancing and break-even:** compare keeping the current loan with refinancing using the same analysis date and horizon. Include any cash-paid fees at the refinance date once; if fees are capitalized, reflect them in the new balance once. At the comparison horizon, account for the remaining debt of each scenario or compare present values including terminal liabilities. Distinguish monthly-payment relief, cumulative cash-flow break-even and economic/NPV break-even. Do not decide that refinancing is beneficial solely from a lower monthly payment, lower nominal lifetime payments, or a comparison of two standalone IRRs.

### Forecast data and charts

- Support monthly CPI scenario values and month-specific rate assumptions over the modeled horizon. The common UI autofill can interpolate milestone values deterministically, but must show the exact path used in calculations and label all future values as assumptions.
- `Prime_t = BOI_t + 1.5 percentage points` when that definition and the applicable dates are used. Other variable anchors may use contractual government-bond benchmarks and the specified reset cadence. Interpolation across 1-, 3- and 5-year curve points is a model choice and must be documented/tested.
- The reference chart inventory is: (1) monthly repayment by track and total mix, (2) remaining debt balance, (3) annual payment composition by net nominal principal reduction, CPI indexation and interest actually paid, (4) annual payment difference, (5) cumulative savings with a zero crossing, (6) estimated prepayment-fee trajectory and (7) CPI / policy-rate / prime / anchor forecast curves.
- Every chart must reconcile to the same schedule and component definitions as the results cards and amortization table. Negative chart components require an honest diverging or otherwise clear display, not clamping. The indexed balance already contains indexation; never add cumulative CPI to it a second time.

### Conceptual screen layout

- Top summary: property value, total loan, LTV and correctly defined PTI status.
- Actions: add/duplicate mix, scan an approval, merge/aggregate loans, export report.
- Mix controls: names, bank/product, validated rate source/as-of date, approval-date validity, track editor and grace/reset controls where supported.
- Track rows: schedule, type, allocated amount/percentage, rate basis, anchor/margin, term, reset frequency, grace and actions for payoff/delete.
- Result summaries: first payment, representative/planning payment, total scheduled payments, total indexation, interest paid/accrued where distinguishable, cash fees, modeled IRR and only those additional metrics whose definitions are implemented.
- Lower views: compare table, monthly/yearly amortization, monthly payment, remaining balance, payment-composition and fee-aware savings charts.
- Keep the small-screen no-overflow requirement; do not add a narrow data-table column if the existing responsive pattern uses a detail view instead.

### Architecture and rollout notes from the source

The original sketch suggested a React/Next.js client, REST/GraphQL API, a Node.js or Python/FastAPI application layer, a separate calculation engine (C++/Rust/Python), document OCR/parsing (LLM, AWS Textract or PyMuPDF), and market-data sync for Bank of Israel and government-bond data. This is conceptual, not a mandate. The actual repository notes say the project already uses Next.js/TypeScript, Better Auth and custom SVG charts, so keep that stack unless the repo audit documents a concrete need to change it.

The original rough estimate was financial core in weeks 1-3, Bank of Israel/regulatory rules in weeks 4-5, OCR in weeks 6-7, comparative analytics/refinancing in weeks 8-9, and reporting/alerts/eligibility in weeks 10-12. These are historical brainstorming estimates, not delivery commitments. The current step checklist and dependencies below are authoritative.


Roadmap: reference-tool parity
This is a working plan, not a commitment to build all of it. It tracks shipped
slices and remaining parity work inspired by the professional Israeli mortgage
simulation demonstrated in the "סימולצייה מקצועית בסמארט" YouTube walkthrough
saved in examples/, with proposed shape, effort, risk and source for each item.

Effort is S (a day or less), M (2-4 days), L (a week or more) for a first
slice, including unit tests, i18n for every supported language, and e2e.

The reference product's layout and copy belong to it. We borrow the ideas and
build our own components and strings.

This unified master plan contains the file-level engineering requirements, accounting rules, acceptance criteria and tests. The `docs/ROADMAP.md` and `docs/SMARTNPV_IMPLEMENTATION.md` paths may both exist in the repository; inspect them during Step 0 for context and reconcile any conflicts, but do not let an older copy silently override this master plan.
1. Indexation visibility (הצמדה)
Status. The core calculation and several UI surfaces are shipped. The
remaining work is to make the payment-composition charts use reconciled,
additive components and to make the total CPI amount easier to find in results.

Already shipped.
- src/lib/amortization.ts records monthly/yearly indexation and
  TrackResult.totalIndexation; combined rows aggregate these values.
- The schedule table shows an indexation column only when the mix has an
  indexed track, for monthly/yearly and combined/per-track views.
- The cost donut splits total repayment into nominal principal, indexation and
  interest. The cumulative-indexation compare chart is also shipped.
- The total-payments caption identifies indexation where relevant. Unit tests,
  Hebrew/English keys and e2e coverage already exist for the first slice.
Accounting definition. principal in the existing schedule is the amount
of the payment allocated to paying down the CPI-adjusted balance. Its lifetime
sum therefore includes CPI indexation. For a payment-composition chart, derive
netPrincipal = row.principal - row.indexation, then display
netPrincipal + indexation + interestPaid = paid. Implement this in one pure
helper in src/lib/amortization.ts and reuse it in the calculator and compare
charts. Do not add indexation to a balance that already includes it, and do
not clamp a negative net-principal result to zero. The implementation plan
explains how to handle negative values and how grace-period capitalization
will require separate accrued-interest and interest-paid fields.

Remaining work.
- Update src/features/calculator/AmortizationChart.tsx and
  src/features/compare/CompareTrendChart.tsx to use the shared three-part
  helper and an honest rendering for negative values.
- Add an explicit total-indexation amount to calculator results, with Hebrew
  and English labels and matching tests.
- Keep the current schedule columns, cost donut and cumulative-indexation chart.
  Do not add a narrow comparison-table column that violates the existing
  no-horizontal-scroll contract.
Effort M. Risk medium-high because the display depends on financial
accounting invariants. See Phase 0 in this master plan.
2. Rate-validity / approval-date warning (התראת תוקף ריבית)
Status. The first slice is shipped: approval date, rate-validity status and
warnings exist in calculator and compare as session inputs. The date is not yet
persisted with a saved mix, and the UI does not print an "as of" date next to
the validity figure.

Shape.
- New pure module src/lib/rateValidity.ts: RATE_VALIDITY_DAYS = 24 (cited
  below) and rateValidityStatus(approvalDate, now) returning
  valid | expiring | expired plus daysRemaining, with now injected.
- Mix-editor date input; a status chip near the mix title; a banner in results
  and compare when expired.
- i18n (he + en); dates formatted through the existing i18n/Intl path.
- Tests: the boundary at exactly 24 days, 0/negative, and date-only arithmetic
  so timezone/DST cannot drift. e2e for the chip in both languages at ~360px.
Effort S. Risk low.

Shipped (first slice).
- src/lib/rateValidity.ts: RATE_VALIDITY_DAYS = 24, EXPIRING_SOON_DAYS = 3,
  rateValidityStatus(approvalDate, now), parseDateOnly, formatDateOnly,
  rateValidityText. now is injected, and both sides of the comparison are
  normalised to UTC midnight so a timezone or DST change cannot shift the day
  count.
- Shared src/components/ui/RateValidityChip.tsx (renders nothing without a
  real date; data-status carries valid | expiring | expired).
- Calculator: approvalDateText + setApprovalDate on the store (session
  input, NOT part of a saved mix), a date field with the shared chip under the
  limits row, and an ⓘ/❌ summary note when the rate is lapsing or lapsed.
- Compare: approvalDateText per scenario (each mix is its own offer), the same
  field + chip in each scenario editor, and the same actionable warning as a
  status line in that mix's result card. The calculator's date travels into the
  first mix on seeding.
- he/en keys; 18 pure-module tests, 13 store tests, a placeholder-parity test,
  and 11 e2e cases (states, boundaries, both languages, 360px, and the seed
  carrying the date).
Not done (deliberately). The approval date is not persisted with a saved
mix: that would add a field to the stored mix scenario (server zod schema,
serialize baseline, load/restore), which is a data-model change to flag rather
than slip in. Today the date is session input, cleared on reset, on detaching
from a mix, and on loading one.

Wording split. The chip beside the field is the compact sentence; the
results area (calculator summary note, compare status line) carries the
actionable warning ("ask the bank for an updated rate"). One rule, both pages.

Open decision (resolved). Per mix. In the calculator that is the single
mix; in the comparison each scenario is its own offer and gets its own date.

Source. The Bank of Israel mortgage-transparency reform describes an approval in principle whose offered terms are valid for 24 days from issuance, subject to the conditions described by the Bank of Israel. Re-checked on 2026-10-23 against
boi.org.il/information/bank-paymnts/financial-education/competition-in-mortgages/
and the Kol-Zchut rights guide, which restates the BOI amendment's 24-day
minimum. EXPIRING_SOON_DAYS = 3 is a UI urgency threshold, not a regulatory
figure. The UI does not yet print an "as of" date next to the figure.
3. Early-repayment fee calculator (עמלת פירעון מוקדם)
Gap. We carry static education copy only
(src/components/education/PrepaymentPenaltyFacts.tsx); there is no fee
calculation. This is a high-value feature, but the fee is a regulated financial
figure and must not be approximated in the public UI.

Shape.
- Build a pure calculation module at src/lib/prepayment.ts only after the
  applicable official rules, fee components, exemptions, discounts, rate
  buckets and examples have been documented.
- Report applicable fee components separately and keep fees separate from
  scheduled principal, CPI and interest.
- Create authoritative fixtures from official Bank of Israel examples and
  match at least two or three worked cases before presenting any result as a
  complete statutory fee.
- If only one fee component or a subset of loan types is supported, keep the
  calculator internal-only. Never label a partial calculation as the complete
  fee or return a confident-looking zero for unsupported cases.
- Add stress scenarios only as clearly labeled assumptions. Effective-rate
  surcharge is a follow-up sub-ticket after the base fee result is verified.
Dependency. Phase 3 builds the underlying early-payoff events internally.
The public payoff feature remains gated until this phase can calculate the
applicable fee completely for its supported cases.

Official starting points include [BOI Circular 2103](https://www.boi.org.il/roles/supervisionregulation/circulars/cir2103/), the [Banking Order on early repayment of housing loans](https://www.boi.org.il/roles/supervisionregulation/legislation/leg116/), the [2012 rules on early-repayment fees for housing loans](https://www.boi.org.il/roles/supervisionregulation/legislation/leg166/), applicable later amendments, and the [official BOI average mortgage-rate tables](https://www.boi.org.il/information/interestrates/mortgage). The implementer must verify the currently applicable consolidated text, effective dates, and official examples rather than treating this roadmap or the tutorial summary as a legal specification.

Effort XL. Risk very high. See Phase 4 in this master plan.
4. BOI average-interest table (ריבית ממוצעת)
Gap (closed). The calculator's average-rate card used to deep-link to the
BOI page without showing the data. /rates now renders the official tables and
the card links there.

Shape.
- New src/server/rates/ following the src/server/market/ pattern (provider
  - service + cache + typed snapshot), exposed at
    src/app/api/rates/average/route.ts.
- Two accessible tables with each workbook's official bucket layout: indexed
  has 25+, 20-25, 15-20, 10-15, 5-10 and up-to-5 buckets; non-indexed adds
  1-5 and up-to-1-year buckets. Current publication plus dated history.
- Show an "as of" and degrade honestly (never invent a value), like the market
  strips' stale flag.
- Parse-fixture-to-table unit tests, plus e2e.
Effort M. Risk medium (external shape drift).

Shipped (first slice).
- src/server/rates/ parses the two official BIFF8 workbooks with SheetJS,
  validates the column count before reading, converts Excel date serials and
  normalizes every row; rows are deduped and sorted newest first.
- GET /api/rates/average returns both tables independently, each with
  ok / stale / unavailable. A six-hour in-memory cache, in-flight
  collapsing and a 45-day disk snapshot under .cache/ keep one BOI outage
  from blanking the page.
- /rates and /en/rates show the current rate plus 12 monthly rows per
  table, the official bucket layout for each kind, a source link, and honest
  stale/unavailable messages. The calculator's average-rate card now links
  there instead of leaving the site.
- Unit tests cover the pinned real workbooks, date serials, shape mismatches,
  caching, stale fallback and the API contract. E2e covers both locales at 360
  and 1280, stale/partial/500 states, dark theme, and the calculator entry.
Source (decided). The two official BOI workbooks, not the series database:
https://www.boi.org.il/boi_files/Pikuah/pribmash.xls (indexed) and
https://www.boi.org.il/boi_files/Pikuah/mashfix.xls (non-indexed). The series
database (edge.boi.gov.il, BIR_MRTG_99) exposes only total series, not the
term-bucketed table. Pinned fixtures live in tests/fixtures/rates/.

Open decision (resolved). An external data source was approved, and the
tables live on their own /rates page linked from the calculator's existing
average-rate result card.
5. Monthly CPI forecasts and variable-rate resets
Gap. Variable-rate reset periods are described in the help content but are
not modeled in the amortization schedule. CPI currently uses one annual
assumption for the full term rather than a changing monthly path.

Shape.
- Keep the current annual CPI input as the compatibility fallback.
- Add a validated monthly CPI path and month-indexed interest-rate reset
  assumptions. A reset takes effect at the start of its declared month, before
  CPI and interest are calculated for that month.
- Start with explicit user-provided milestones and deterministic interpolation.
  Label all future values as assumptions, not predictions or official data.
- Recalculate scheduled payments after rate changes using the then-current
  balance and remaining term. Use the same assumptions in calculator and
  compare views.
- The forecast chart must render the exact path used by the engine, and a chart
  tooltip or text summary must explain that these are scenario values.
Effort L. Risk high because the full future cash flow depends on the
assumptions. See Phase 2 in this master plan.
6. Advisor-metric rows
Status. The first derived-metrics slice is shipped. snapshot.totalPrincipalPaid
is the amount repaid that was not interest and therefore includes the CPI drift
already captured in the balance repayment. It is displayed as סך ירידת הקרן;
its caption identifies indexation where relevant. peakPaymentYear(rows) is
also shipped and reads the combined monthly series, with a relative tolerance
to avoid a false peak from floating-point drift.

Known nuance. The highest-payment card's amount is the sum of each track's
own peak, while its year comes from the actual combined monthly payment series.
For mixes with both rising and falling tracks, those may differ. Changing the
card amount to the true combined peak is a separate behavior decision.

Not done. Do not add a combined "interest + indexation" value by simply
summing totalInterest and totalIndexation against סך ירידת הקרן. Indexation
is already included in the principal column, so a poorly defined aggregate can
double-count it. Phase 0 instead defines additive chart components explicitly.
The per-track מרווח שוק field remains a separate product/data-model decision;
true market spread belongs with later advisor metrics after the forecast and
cash-flow model is trusted.

Effort S-M for additional derived rows. Risk low for values derived from
the current schedule, medium for any new market-spread field.
7. Grace periods (גרייס)
Gap. Tracks cannot model partial grace (interest-only) or full grace (no
scheduled payment and unpaid interest capitalized).

Shape. Per-track gracePeriodMonths and graceType: partial | full fields;
backward-compatible saved-mix defaults; re-amortization over the remaining
original term; separate first actual payment and representative post-grace
payment; first and representative payments remain separate. Regulatory PTI must use the current verified rule and must not be assumed to equal the post-grace payment. CPI continues during grace according to the selected linked-index convention. Grace remains distinct from an explicit balloon schedule.

Effort L. Risk high. See Phase 1 in this master plan.
8. Early repayment and full payoff scenarios (פרעון מוקדם)
Gap. There is no scheduled payoff or extra-principal event in the monthly
engine.

Shape. Support full-mix close, full-track close and partial prepayment at a
selected month after that month's scheduled payment. For partial prepayment,
implement shortenTerm and reducePayment with clearly defined behavior for
both Spitzer and equal-principal methods. Compare resulting cash flows to the
baseline. The prototype remains internal-only until the applicable statutory
fee is complete and verified.

Effort L. Risk high. See Phase 3 in this master plan.
9. Compare scenario cap and savings break-even
Gap. MAX_TRACKS = 3 is used both for tracks within one mix and the number
of compare scenarios, even though the compare chart already has four mix colors.

Shape. Introduce MAX_MIXES = 4 separately. Keep the per-mix track limit
unchanged. Then add baseline/candidate monthly cash-flow deltas, fee-aware
cumulative savings, and a break-even month/year after the prepayment fee model
is trusted. State explicitly when savings do not break even during the horizon.

Effort S for the cap split, M-L for savings analytics. Risk low for the
cap split and medium-high for finance comparisons. See Phases 0 and 5 in this master plan.
10. Refinancing (מחזור)
Gap. There is no separate existing-mortgage model or refinance simulation
that preserves historical reset dates and balances.

Shape. Store current payoff balance and each track's historical rate/reset
information; duplicate an existing mortgage without overwriting it; choose
whether verified fees are paid from cash or capitalized into the new loan; and
compare the old and proposed schedules on a shared horizon. Add a visual
historical-track indicator only after the reset calendar is preserved in the
math. Show cumulative net cash flow and the break-even point including fees.

Dependency. Do not start until the schedule, grace, forecast, payoff-event,
fee, and comparison phases are stable.

Effort XL. Risk very high. See Phase 6 in this master plan.
11. Balloon and staged releases
Gap. The model cannot represent explicit balloon maturity payments or loan
draws made in stages.

Shape. Add full and partial balloon as explicit schedule types. Add staged
draw events with dates/months, amount, and destination track. Interest and CPI
must apply only to amounts already disbursed. Do not infer balloon behavior
from grace fields.

Effort L-XL. Risk high. See Phase 7 in this master plan.
12. Advisor metrics, OCR and reporting
Gap. True forecast-driven IRR (שת"פ), market spread, automated scanning of
אישור עקרוני and דוח יתרה לסילוק, and modular client reports are not complete.

Shape. Add advisor metrics only after the monthly cash flows are trusted and
each metric has a documented definition. Treat OCR as an untrusted extraction
candidate that requires user review; never fill missing financial data with a
guess. Reports must reflect the same calculations used in the app.

Effort XL, split into independently reviewable tickets. Risk high to
very high depending on the feature. See Phase 8 in this master plan.
13. Compare lifecycle and saved comparisons
Gap. The compare workflow does not yet document a complete save/discard-on-exit guard or a persistent Saved Comparisons area in the profile.

Shape.
- Reuse the calculator's unsaved-changes modal and navigation-guard pattern.
- Track dirty state from persisted comparison inputs, not transient chart or hover state.
- On exit with changes, offer Save changes, Discard changes, and Stay on page. Navigate only after a successful save or an explicit discard. On discard, restore the persisted snapshot or clear a new unsaved draft so abandoned edits cannot reappear from in-memory store state. On a save error, remain on the page with all edits intact.
- Add a profile Saved comparisons section with create/save, list/open, rename, duplicate, and delete actions.
- Save a versioned input snapshot containing up to four scenarios, names/order, selected baseline, and all calculation-relevant fields. Recalculate results on load using the shared schedule engine.
- Store snapshots independently from source mixes. Later edits or deletion of a source mix must not mutate an already saved comparison.
- Use the existing saved-mix persistence conventions and Better Auth server session. Validate ownership on every server read/write/delete, and never trust a client-provided owner ID.
- Include schema-version handling, Hebrew/English localization, loading/error/empty states, and accessibility/e2e coverage.

Acceptance criteria. Dirty navigation prompts, clean navigation does not, failed saves cannot lose edits, saved comparisons survive reload, and all data restores to the same calculated results. The browser tab-close/reload warning must use the native browser warning where available because a custom app modal is not supported for true page unload.

Recommended implementation order
1. Phase 0: payment-composition accounting, chart consistency, explicit
   indexation total, and MAX_MIXES separation.
2. Phase 1: grace periods and separate first/representative payments.
3. Phase 2: monthly CPI scenario paths and variable-rate resets.
4. Phase 3: internal early-payoff event simulation.
5. Phase 4: complete, source-verified prepayment-fee engine and release gate.
6. Phase 5: compare deltas, cumulative savings and break-even analysis.
7. Phase 6: refinancing with historical reset dates and fee capitalization.
8. Phase 7: explicit balloon and staged-release schedules.
9. Phase 8: IRR, market spread, OCR and reporting.
Already-shipped rate-validity and BOI average-rate work should remain stable and
must not be regressed by these phases. See this master plan for the file-level tickets, event order, accounting invariants, and definition of done.


Mortgage Simulation Implementation Plan
Status: implementation plan only. No calculation or UI feature is implemented by this document.

This section was originally drafted for `docs/SMARTNPV_IMPLEMENTATION.md` and is retained here to keep the requirements in one file. This master plan is the consolidated task source of truth. `AGENTS.md` at the repository root still defines the repository-wide engineering rules and must be inspected during Step 0.

The objective is to evolve Makeyev Finance into a more capable Israeli mortgage simulation and refinancing tool while preserving the existing calculator, saved mixes, URLs, and golden calculation results.
1. Verified current state
The following findings are based on the project source in the October 20, 2026 project archive.
- src/lib/amortization.ts contains the pure monthly amortization calculation, track and schedule types, schedule aggregation, totals, and most derived metrics.
- The existing calculation supports Spitzer and equal-principal schedules, indexed and unlinked track types, and a single annual CPI assumption. For indexed tracks, the notes claim CPI starts after month 1 and use a single annual inflation assumption across the remaining term. Verify the actual annual-to-monthly conversion and CPI application in source code; never apply a full annual rate independently in each month. The month-one behavior is an app-specific compatibility convention, not a universal contract rule.
- YearlyRow, MonthlyRow, TrackResult, combined rows, and TotalsSummary already carry indexation amounts. principal is the amount of payment allocated to paying down the indexed balance, so its lifetime sum includes indexation.
- The schedule table conditionally displays an indexation column. The cost donut already separates nominal principal, indexation, and interest. Compare already has a cumulative-indexation chart.
- The calculator's AmortizationChart and compare's composition bars still plot principal and interest as two segments. They need a mathematically reconciled three-component representation.
- ResultsCards.tsx does not currently show a dedicated total-indexation amount. The existing donut, schedule, and comparison chart provide partial visibility.
- Grace periods, scheduled early-payment events, repayment-mode selection, prepayment-fee calculations, variable-rate reset projections, monthly CPI forecast paths, balloon schedules, staged releases, and refinancing workflows are not present in the core calculation model.
- MAX_TRACKS = 3 is also used to cap the number of compare scenarios. The chart theme already defines four mix-series colors, so a track limit and a scenario limit need to become separate concepts.
- The app has Hebrew and English locale files at src/i18n/he.ts and src/i18n/en.ts. New user-facing strings must be added to every locale currently supported.
- The project already uses Better Auth and custom SVG charts. Do not add an authentication or chart dependency as part of this roadmap without a separate reason and explicit review.
2. Non-negotiable calculation rules
2.1 Keep one schedule as the source of truth
The calculator, compare view, results cards, schedule tables, charts, payoff scenarios, and refinancing calculations must consume the same calculated schedule. Do not recreate mortgage arithmetic in a React component or maintain separate formula implementations for calculator and compare.
2.2 Preserve compatibility
- Existing tracks with no new fields must calculate exactly as before.
- New track fields must be optional when reading old saved mixes and must hydrate to safe defaults.
- Existing golden tests must keep passing unless a changed result is an intentional, reviewed correction with a replacement golden case.
- Keep MAX_TRACKS as the maximum number of loan tracks in one mix. Introduce a separate MAX_MIXES for compare scenarios.
- Do not silently rewrite stored mixes or drop unknown legacy-safe fields during serialization.
2.3 Indexation definitions and accounting
The current row fields use this convention:
- principal: the cash payment allocated to balance repayment, equal to paid - interest in the existing non-grace model. On an indexed track, its lifetime sum includes the CPI increase added to the balance.
- indexation: the CPI drift added to the outstanding debt during the period. It is a balance movement, not a separate cash payment made to the bank that month.
- interest: interest accrued and, in the existing model, paid in the same month.
- paid: the actual scheduled cash payment for the period.
For the existing fully amortizing model, the total identities are:

sum(principal) = original principal + sum(indexation)

total paid = original principal + total indexation + total interest

For an additive payment-composition visualization, use one pure helper in src/lib/amortization.ts to derive the three displayed components from a schedule row:
- netPrincipal = row.principal - row.indexation
- indexation = row.indexation
- interestPaid = row.interest for the current no-grace model
The required period identity is:

netPrincipal + indexation + interestPaid = row.paid

The helper must be used by both calculator and compare charts. Do not independently reimplement the subtraction in each UI component. Do not clamp negative netPrincipal to zero, because that breaks reconciliation. The chart must handle negative values explicitly or use a different visual treatment when the data cannot honestly be represented by a conventional positive stacked bar.

When grace periods are implemented, split interestAccrued from interestPaid. During full grace, interest accrues but is not paid and is capitalized. A later payment can repay capitalized interest, so the schedule must not label that amount as repayment of original nominal principal without a component ledger to support the claim. Revisit and test the composition helper when these fields are added.

Do not add indexation to a balance or principal series that already incorporates CPI. The outstanding balance line already includes accumulated indexation. Show the CPI drift as its own series, an explanatory overlay, or a clearly defined counterfactual, not as a second addition to the indexed balance.
2.4 Define the monthly event order once
Use this order for new schedule events, with all edge cases documented in tests:
1. Validate the month inputs and identify any rate reset effective at the start of this month.
2. Apply the effective annual rate for this month.
3. Apply CPI indexation to eligible indexed balances. Preserve the current app-specific month-one rule only if Step 0 confirms it; do not imply it is universal contract behavior.
4. Accrue interest on the balance after indexation using the effective rate for this month.
5. Determine the scheduled payment based on the amortization method, remaining term, current balance, and grace state.
6. Apply the scheduled payment. Track the interest actually paid and the principal amount paid separately. In full grace, scheduled payment is zero and unpaid interest capitalizes.
7. Apply a configured extra repayment or full payoff after the scheduled payment for that month. The user-facing scenario must explicitly say that the selected event happens after that month's scheduled payment.
8. Calculate the closing balance and record the period outputs.
A statutory prepayment fee is a separate amount calculated by the fee engine. Never hide a fee by silently adding it to principal or treating it as interest.
2.5 Assumptions must be visible
A forecast is a user-selected scenario, not a prediction. Show its CPI assumptions, rate-reset dates and assumed rates, and the timestamp/source for any official data. Do not imply the app knows future inflation or bank rates.
3. Implementation phases and file-level tickets
Effort values are rough first-pass estimates and include unit tests, localization, and relevant end-to-end coverage. They are not promises.
Phase 0: Accounting charts, explicit indexation, and compare limits
Priority: P0. Effort: M. Risk: medium because the chart data comes from core financial rows.
Ticket 0.1: Add the shared payment-composition helper
Files:
- src/lib/amortization.ts
- tests/unit/amortization.test.ts
- tests/unit/trend.test.ts
Implement a pure helper that accepts the relevant period fields and returns netPrincipal, indexation, and interestPaid. Use the formula and definitions in section 2.3. The helper must not mutate rows, apply rounding, or format currency.

Tests must cover:
- Indexed and unlinked periods.
- Zero indexation.
- Normal periods where all components are non-negative.
- A period where netPrincipal is negative. Keep the exact negative value and prove the components still sum to the period's payment within a defined floating-point tolerance.
- Yearly aggregation equals the sum of monthly components.
- Lifetime identities for existing fully amortizing indexed fixtures.
Ticket 0.2: Update the calculator amortization chart
Files:
- src/features/calculator/ScheduleSection.tsx
- src/features/calculator/AmortizationChart.tsx
- src/features/calculator/PerTrackChart.tsx only if its chart semantics are changed
- src/i18n/he.ts
- src/i18n/en.ts
- Relevant calculator schedule e2e specs
Feed the chart the shared helper's values. The composition must reconcile to the actual payment for each period. Retain the remaining-balance series on its existing scale and do not add cumulative CPI to a balance that already includes CPI. Make the tooltip and accessible text explain the displayed components. If a negative component makes an ordinary stacked bar misleading, use a diverging or otherwise explicit treatment instead of clamping it.
Ticket 0.3: Update compare composition bars
Files:
- src/features/compare/trend.ts
- src/features/compare/CompareTrendChart.tsx
- src/features/compare/computeScenario.ts
- tests/unit/trend.test.ts
- tests/unit/compare.test.ts
- e2e/tests/ui/compare.spec.ts
Use the same helper as the calculator. All scenarios must use the same component definitions and negative-value handling. Keep the existing cumulative-indexation chart; this ticket improves payment composition and must not remove the already-shipped indexation line.
Ticket 0.4: Make total indexation easy to find
Files:
- src/features/calculator/ResultsCards.tsx
- src/features/calculator/useCalculatorViewModel.tsx if a view-model field is needed
- src/i18n/he.ts
- src/i18n/en.ts
- Calculator results-card unit/e2e coverage
Show the total indexation amount for mixes that have indexed tracks. Follow the existing card and details-dialog patterns. If adding a card, update the expansion/collapse timing and card-count tests instead of leaving animation constants out of sync. The value must reconcile to snapshot.totals.totalIndexation and the schedule totals.
Ticket 0.5: Separate track and mix limits
Files:
- Add src/features/compare/constants.ts for MAX_MIXES = 4, unless a closer existing shared location is found during implementation.
- src/features/compare/ComparePage.tsx
- src/stores/comparisonStore.ts
- src/styles/globals.css
- Relevant compare unit and e2e tests
Use MAX_TRACKS only for the number of tracks inside a mix. Use MAX_MIXES only for the number of scenarios being compared. Confirm that add, duplicate, seed, load, and compare controls all respect the four-scenario limit and that each mix remains limited to the existing track count. Keep the four chart colors aligned with the four-mix maximum.
Ticket 0.6: Protect unsaved compare changes
Files: inspect the current implementations and follow the established patterns. Likely touchpoints include:
- src/features/compare/ComparePage.tsx
- src/stores/comparisonStore.ts
- The existing calculator unsaved-changes modal and navigation guard
- src/i18n/he.ts and src/i18n/en.ts
- Relevant compare unit and e2e specs

Implement a canonical persisted-input snapshot and derive dirty state from comparison data. A populated new comparison with no saved ID is dirty from initialization; an empty untouched compare editor can stay clean. Do not treat hover, chart animation, or transient tabs as edits unless they are already persisted preferences. Intercept internal app navigation and show a modal matching the calculator with Save changes, Discard changes, and Stay on page. Save must wait for successful persistence before navigation; on failure, remain on the page and preserve all edits. Use the native beforeunload warning for browser reload/tab close when supported; a custom modal cannot be shown reliably for true page unload. Reset the baseline only after a successful save, saved comparison load, or explicit discard.

Ticket 0.7: Save and restore comparisons in the profile
Files: inspect the saved-mix storage/schema/profile flow and follow the same conventions. Likely touchpoints include:
- Profile page/components for saved items
- src/stores/comparisonStore.ts and compare serialization
- Existing saved-mix schema and server persistence/API/action modules
- src/i18n/he.ts and src/i18n/en.ts
- Unit, integration, and Playwright coverage

Persist an independent, versioned snapshot of every comparison's editable inputs, up to four scenarios, scenario order, selected baseline, and all calculation-relevant fields. Persist inputs rather than treating derived chart values as authoritative; recalculate through the shared schedule engine after loading. Preserve per-scenario approval-date fields that exist in compare. Do not rely solely on saved-mix IDs, because a saved comparison must continue to work if its source mix changes or is deleted. Apply server-side schema validation and authenticated owner checks to list, read, update, and delete operations. Add profile actions to create/save, open, rename, duplicate, and delete comparisons. A duplicate gets a new ID; delete confirmation must not delete source mixes. Do not show save success until the server confirms success.

Ticket 0.6/0.7 acceptance criteria
- Dirty compare navigation produces the same safe choice flow as the calculator; clean navigation does not prompt.
- Save failures do not navigate, clear edits, or reset dirty state.
- New and saved comparisons round-trip through profile storage with all inputs and scenario order preserved.
- Editing/deleting a source mix does not mutate the saved comparison snapshot.
- Server-side ownership prevents access to another user's comparison.
- Save/load remains compatible with old saved mixes; compare data validates against a versioned schema.
- Add Hebrew/English, RTL/LTR, keyboard/accessibility, mobile, loading/error/empty-state, and regression tests.

Phase 0 acceptance criteria
- Both calculator and compare charts use the same pure component helper.
- The three chart components reconcile to each period's payment, including negative net-principal cases.
- Existing indexed-balance charts do not double-count indexation.
- The total CPI amount is explicitly discoverable in calculator results.
- A compare can contain four mixes, while each mix still has the existing track cap.
- Existing saved mixes, routes, golden outputs, and the mobile no-overflow contract remain intact.
Phase 1: Grace periods
Priority: P1. Effort: L. Risk: high because grace changes the balance path and representative payment.
Data model and calculation
Files:
- src/lib/amortization.ts
- src/stores/calculatorStore.ts
- src/features/compare/computeScenario.ts
- src/server/mixes/schema.ts
- src/features/calculator/TrackForm.tsx and its parent in src/features/calculator/CalculatorPage.tsx
- src/features/compare/ComparePage.tsx
- src/i18n/he.ts, src/i18n/en.ts
Add optional per-track fields:
- gracePeriodMonths: integer from 0 to less than the track term. Zero means no grace.
- graceType: partial or full. Ignore or normalize it to partial when grace length is zero.
Keep the fields optional in the saved-mix schema so old data still loads. When serializing, preserve new values. Hydration of old mixes defaults to no grace.

Grace semantics:
- Partial grace: pay accrued interest during the grace months; scheduled principal repayment is zero.
- Full grace: scheduled payment is zero; interest not paid is capitalized into the balance.
- CPI still applies to indexed tracks during grace according to the selected CPI scenario.
- Grace is inside the original loan term. It does not extend the maturity date.
- After grace, amortize the then-current balance over the remaining original months.
- Grace is not balloon. Balloon structures get their own explicit schedule type in a later phase.
For equal-principal schedules, explicitly test how the post-grace principal installments are recalculated over remaining months. Do not reuse the old original-principal divisor in a way that leaves a residual balance or extends the term.
Result model and PTI
Add representativePayment to the result model. It is the first normal scheduled payment after grace; with no grace it equals the first scheduled payment. Keep firstPayment as the first actual payment, which can be interest-only or zero during grace.

Show first payment and representative/planning payment as separate values in the calculator and each compare scenario. Compute any regulatory PTI only from the payment definition required by the current applicable rule; do not assume that the first post-grace payment is legally sufficient unless that rule is sourced and documented. Do not silently replace the first-payment result with the representative payment.
Tests and acceptance criteria
Add golden tests for partial and full grace on Spitzer and equal-principal tracks, indexed and unlinked tracks, zero interest, grace length zero, grace ending one month before maturity, invalid grace longer than term, and full grace where interest capitalizes. Assert the original maturity month is preserved and the ending balance is zero within tolerance. Test PTI against the current, cited regulatory payment definition, including a representative-payment case only if the verified rule requires it. Keep the first actual payment in the initial-payment display. Add RTL/LTR and narrow viewport e2e coverage.
Phase 2: Monthly CPI forecasts and variable-rate resets
Priority: P2. Effort: L. Risk: high because all future cash flows become scenario-dependent.
Model
Files:
- src/lib/amortization.ts
- src/stores/calculatorStore.ts
- src/features/compare/computeScenario.ts
- New focused forecast types/helper, preferably src/lib/forecast.ts
- A forecast editor component under src/features/calculator/
- src/features/compare/ComparePage.tsx
- src/i18n/he.ts, src/i18n/en.ts
Keep annualInflation as the legacy fallback. Add an optional monthly CPI assumption path and explicit rate-reset assumptions. Validate path lengths and values, and do not allow NaN, Infinity, negative CPI factors that would make the balance invalid, duplicate reset months, or reset months outside the loan term.

Use sorted rate assumptions with one-based loan month indexes. A reset at month m affects the rate before that month's CPI and interest calculations. Recalculate the scheduled payment using the current balance and remaining term after each reset, except when a later repayment mode explicitly preserves a fixed scheduled payment.

Provide a small, explicit forecast model first: user-entered dated/month-indexed milestones and deterministic interpolation between them. Show the source and assumptions. Do not add a forecasting service or pretend that interpolated values are official forecasts. Do not change legacy calculations when no forecast path or reset is supplied.
Tests and acceptance criteria
Test constant-path equivalence with the existing annual CPI option, zero inflation, several CPI milestones, reset exactly on a boundary month, multiple resets, no reset, a reset at the final month, indexed and unlinked loans, and interaction with grace. All chart tooltips must state that the values are scenario projections. The same assumptions must be used in calculator and compare.
Phase 3: Early repayment and full-mix payoff events
Priority: P3. Effort: L. Risk: high. Build this as a calculation capability first, then enable it for real users only after the applicable fee calculation in Phase 4 is complete and verified.
Event model
Files:
- src/lib/amortization.ts or a focused event module such as src/lib/repaymentEvents.ts
- src/stores/calculatorStore.ts
- src/features/compare/computeScenario.ts
- Add src/features/calculator/EarlyRepaymentPanel.tsx when the user-facing feature is approved
- src/i18n/he.ts, src/i18n/en.ts
- Unit tests and calculator/compare e2e specs
Support these separate actions:
1. Close an entire mix at selected month T after that month's scheduled payment.
2. Fully repay one selected track at selected month T.
3. Make a partial prepayment on a track at selected month T.
Partial repayment modes:
- shortenTerm: for Spitzer, keep the scheduled payment amount after the prepayment and pay the loan off earlier, adjusting the final payment. For equal-principal, retain the current principal installment where possible and close the loan earlier.
- reducePayment: retain the original maturity date and recalculate the future payment schedule over the remaining months.
The output must include the event month, pre-event scheduled payment, balance after the scheduled payment, extra principal amount, balance after the event, new payment or maturity, total paid before the event, and the resulting schedule. For a full close, show the payoff balance separately from future payments avoided. Do not call avoided payments guaranteed savings without comparing the actual scenarios and all fees.

Make the month convention explicit in UI: event happens after the regular payment in the selected month. A fee is a separate line item and is not silently added to principal.
Release gate
A prototype that calculates payoff without required statutory fees is internal-only and test-only. Do not expose it as a complete early repayment quote or imply that it is the amount the borrower must pay. It can be developed behind an internal feature flag while Phase 4 is in progress.
Tests and acceptance criteria
Test month 1, middle month, final month, amount equal to balance, amount above balance, zero amount, invalid month, and an event coinciding with a rate reset or CPI change. Test both amortization methods and indexed/unlinked tracks. For a full mix close, no track may accrue payments after the close month. Verify that the baseline schedule is unchanged when no event is supplied.
Phase 4: Statutory prepayment-fee engine
Priority: P4. Effort: XL. Risk: very high. Do not treat simplified reference notes as a legal specification.

Files:
- New src/lib/prepayment.ts
- Official-data fixtures under tests/fixtures/
- tests/unit/prepayment.test.ts
- The early repayment panel and calculator view model, only after validation
- src/i18n/he.ts, src/i18n/en.ts
Before coding the full formula, assemble and document the applicable official Bank of Israel rules, fee components, exemptions, discounts, comparison-rate buckets, and calculation examples. Match at least two or three authoritative examples to within the stated official rounding. Record the source URL and verification date in the documentation and fixture metadata.

Implement the legally applicable fee calculation for the supported track types and payoff cases, with each fee component reported separately. If only one component is implemented or an input cannot be supported, keep the calculator internal-only. Never label a partial discounting fee as the complete statutory prepayment fee. Use explicit supported, unsupported, or unavailable states rather than returning a confident-looking zero.

Stress cases may compare supplied current-rate scenarios, but future rates must be labeled assumptions. The effective-rate surcharge can be a later sub-ticket and must be derived from the same tested cash flows and fee amounts.

Acceptance criteria: official examples match; indexed and unlinked tracks have separately verified handling; exemption and discount boundaries are tested; zero/negative/non-finite inputs are rejected; incomplete fee coverage cannot be presented as a final payoff amount; fees remain separate from scheduled principal, CPI and interest in schedules and reports.
Phase 5: Compare improvements and break-even analysis
Priority: P5. Effort: M-L. Risk: medium-high after the shared schedule and fee model are trusted.

Files:
- src/features/compare/computeScenario.ts
- src/features/compare/trend.ts
- src/features/compare/CompareTrendChart.tsx
- src/features/compare/ComparePage.tsx
- src/stores/comparisonStore.ts
- Relevant compare unit and e2e tests
Add baseline-versus-candidate deltas using the shared monthly schedule. Include payment difference, remaining balance, interest, CPI indexation, fees, and cumulative net cash-flow difference. Mark the break-even month/year when cumulative savings first cross zero. If the curve never crosses zero within the compared horizon, state that plainly.

Include the prepayment fee in refinance/payoff comparisons only when Phase 4 says that fee is complete and supported for the selected tracks. Distinguish cash-flow savings from nominal lifetime repayment differences. Keep the compare page readable at 360px and at the existing 1280px no-sideways-scroll test width.
Phase 6: Refinancing workflow
Priority: P6. Effort: XL. Risk: very high. Do not start before Phases 1 through 5 are stable.

Build an explicit existing-mortgage model, separate from an ordinary new mix. Capture each existing track's current balance, original terms/rate data needed for fee calculation, next reset date, adjustment frequency, linkage type, method, and payoff date. Missing document data must be marked unknown, not invented.

Support duplication into a proposed mix with a clear choice for whether the applicable verified payoff fees are paid from cash or capitalized into the new loan. Preserve historical reset calendars for duplicated old tracks. Newly proposed refinance tracks use their own new reset calendars. Compare the old and new schedules on the same horizon, with fee-inclusive cash flows and a break-even month/year.

The reference's purple-dot concept can be represented as a historical-track indicator, but the indicator itself is not a substitute for correctly preserving the loan's historical dates and reset cycle.

Acceptance criteria: the old mortgage is never overwritten by duplication; the user can compare original versus new terms; fee capitalization is explicit; historical resets are tested; fee-free refinancing is not displayed as financially complete; cumulative savings and break-even reconcile to monthly cash flows.
Phase 7: Explicit balloon and staged-release schedules
Priority: P7. Effort: L-XL. Risk: high.

Add explicit schedule types for full balloon and partial balloon. Do not infer a balloon from grace fields. Full balloon accumulates/handles interest according to the defined contract and repays principal at its maturity; partial balloon must state which principal portion amortizes and which remains due at the end.

Add staged disbursements as dated/month-indexed draw events, including which tracks receive each draw and the amount. Interest and CPI must only be computed against capital actually disbursed at each point. Keep the original total approved amount separate from amounts already drawn. A mix may be locked against incompatible edits only if that rule is visible, reversible, and tested.

Acceptance criteria: draws before/after milestone dates, uneven amounts, indexed and unlinked tracks, no draw, full draw, and maturity with balloon remainder all have golden cases.
Phase 8: Advisor metrics and operational features
Priority: P8. Effort: XL, best split into separate tickets.

Possible sub-tickets after the underlying cash flows are trusted:
- True forecast-driven effective IRR (שת"פ) computed from dated cash flows, separately describing the treatment of CPI and any fees.
- Return per shekel, duration and a market-spread metric, each with a documented definition and tested reference values. Do not use bank margin as if it were a comparable market spread.
- PDF parsing for אישור עקרוני and דוח יתרה לסילוק. Treat OCR results as untrusted extraction candidates and require user review before changing a calculation.
- Modular client reports, monthly amortization schedules, documentation notes, and rate-expiry notifications.
Do not begin OCR or report polish ahead of the calculation engine, saved-data compatibility and verified payoff flow. OCR must never fill missing financial numbers with guesses.
4. Test plan and definition of done
For each phase:
1. Write or update the pure calculation tests before the UI implementation.
2. Check at least two or three sample calculations by hand or in a scratch calculation, as required by AGENTS.md.
3. Run the focused unit tests, then npm test, npm run typecheck, and npm run lint when dependencies are installed.
4. Run relevant Playwright specs and the complete npm run test:e2e suite when practical. Use the existing Page Object Model.
5. Verify a Hebrew RTL view and an English LTR view, light and dark themes, and narrow screen width around 360px.
6. Confirm old saved mixes, saved comparisons, account/profile records and other persistent data still load and re-save without losing supported values. Preserve records that use a newer unsupported schema rather than overwriting them.
7. Check NaN, Infinity, negative inputs, zero rate, zero CPI, maximum term, payoff near maturity, and rounding of the last installment where relevant.
8. Reconcile charts, summary cards, tables and comparison deltas to the exact same source schedule.
9. For account, CRM, document, API and portal work, test allowed and denied access across separate users, advisors, organizations and share revocation.
10. For email/reminder work, test duplicates, retry behavior, time zones, failed delivery, opt-in, unsubscribe and stale-source handling.
11. For file workflows, test upload validation, private-by-default storage, authorized downloads, expiring/revoked links, retention and deletion.
12. For recommendation or AI work, test missing/stale inputs, reproducibility, safe uncertainty, no unauthorized data access and no external action without confirmation.
A phase is not done merely because the UI appears. The calculation tests, accessibility/i18n coverage, compatibility checks, and any required official references are part of its acceptance criteria.
5. Recommended execution order
1. Phase 0: additive indexation accounting, results visibility, and MAX_MIXES separation.
2. Phase 1: grace periods and separate first/representative payments.
3. Phase 2: forecast paths and variable-rate resets.
4. Phase 3: internal early-payoff event simulation.
5. Phase 4: verified complete fee calculation and release gate.
6. Phase 5: fee-aware comparison, cumulative savings and break-even.
7. Phase 6: refinancing with historical reset dates.
8. Phase 7: balloon and staged releases.
9. Phase 8: IRR, market spread, OCR and reporting.
Do not skip ahead to a later phase because its UI is more visible. Later features depend on the accuracy and consistency of the monthly schedule.


Mortgage Simulation: Step-by-Step Implementation Plan
This breaks the roadmap and detailed implementation plan into small, sequential steps. Complete each step, run its focused tests, and review the result before moving on. Effort estimates are omitted because they are not commitments.
Before starting
Step 0  -  Establish the baseline
- Read AGENTS.md, docs/ROADMAP.md, and any legacy docs/SMARTNPV_IMPLEMENTATION.md if present. Record conflicts with this master plan before making changes.
- Run the existing tests, typecheck, lint, and relevant Playwright tests where dependencies allow.
- Record existing golden calculation results and verify saved mixes still load.
- Complete Step 0B's CSS inventory and migration map without changing CSS behavior; record the exact stylesheet path and supported import mechanism.
- Audit annual-rate basis, annual CPI conversion, first-month indexation, rate-reset timing, indexation/interest ledger semantics, zero-rate handling, rounding, and whether any current golden values encode bugs.
- Verify the applicable current BOI rules before implementing PTI or statutory early-repayment fees; record source URLs, effective dates and worked examples.
- Inspect the compare store and routes, profile/persistence model, current saved-mix schema, and the calculator's existing unsaved-changes modal.
- Keep the existing rate-validity feature and BOI average-rate tables stable; avoid regressions.
Done when: the baseline is understood and existing failures are distinguished from new ones.
Phase 0  -  Accounting, charts, indexation visibility, compare limits
Step 1  -  Add one shared payment-composition helper
- In src/lib/amortization.ts, derive netPrincipal, indexation, and interestPaid from each schedule row.
- Use netPrincipal = row.principal - row.indexation and preserve negative results.
- Do not mutate rows, round values, or format currency in this helper.
- Add unit tests for indexed/unlinked periods, zero indexation, negative net principal, monthly-to-yearly aggregation, and lifetime totals.
Done when: the components reconcile to the actual payment within a defined floating-point tolerance.
Step 2  -  Update the calculator amortization chart
- Update AmortizationChart.tsx to use the shared helper.
- Keep the remaining-balance series on its current scale and do not add CPI again to a balance that already includes it.
- Make tooltips and accessible text explain each component.
- Show negative components honestly; do not clamp them to zero.
- Add Hebrew and English strings and relevant UI tests.
Done when: calculator chart components add up to each period's payment.
Step 3  -  Update compare payment-composition charts
- Update trend.ts, CompareTrendChart.tsx, and computeScenario.ts to use the same helper.
- Match the calculator's component definitions and negative-value treatment.
- Keep the existing cumulative-indexation chart.
- Add or update unit and Playwright tests.
Done when: calculator and compare present the same component math without removing existing CPI visibility.
Step 4  -  Show total indexation in calculator results
- Add a dedicated total-indexation amount to ResultsCards.tsx, using the existing result-card/details patterns.
- Show it for mixes with indexed tracks and add Hebrew/English labels.
- Reconcile it with snapshot.totals.totalIndexation and the schedule totals.
- Update card-count, expand/collapse, unit, and e2e tests if needed.
Done when: users can find the total CPI indexation amount directly in results.
Step 5  -  Separate compare limits from track limits
- Keep MAX_TRACKS = 3 for tracks within one mortgage mix.
- Introduce MAX_MIXES = 4 for compare scenarios.
- Update compare controls, stores, styling, and tests for add, duplicate, seed, load, and compare behavior.
Done when: compare supports four mixes while each mix retains the existing track limit.
Step 5A - Add the compare unsaved-changes guard
- Reuse the calculator's current confirmation modal and navigation-guard pattern.
- Derive dirty state from a canonical snapshot of persisted comparison inputs.
- On attempted exit, offer Save changes, Discard changes, and Stay on page.
- Save must finish successfully before navigation. On failure, keep the compare page open and preserve edits.
- Do not prompt for a clean compare or transient presentation-only changes.
- Use the native browser beforeunload warning for reload/tab close; a custom modal is not supported for true page unload.
Done when: navigation behavior is tested for clean/dirty state, a new populated unsaved comparison, a blank untouched editor, save success/failure, discard restoring or clearing the in-memory draft, stay, and browser navigation.

Step 5B - Persist saved comparisons in the profile
- Follow the existing saved-mix profile, server, database, validation, and Better Auth patterns.
- Save a versioned snapshot of editable scenario inputs, up to four mixes, order, baseline selection, and all other calculation-relevant assumptions.
- Store input data as the source of truth and recalculate outputs through the shared schedule engine when restoring.
- Store each comparison independently from its source mixes so changes to source mixes cannot mutate saved comparisons.
- Add profile actions to save, open, rename, duplicate, and delete comparisons, with confirmation for deletion.
- Derive ownership from the authenticated server session and validate every read/update/delete. Never trust an owner ID sent by the client.
- Preserve per-scenario approval dates and the rest of the supported compare input state. Show success only after persistence is confirmed.
Done when: a comparison survives reload, restores equivalent calculations, can be managed in the profile, and cannot be accessed by another user.

Phase 0 exit check
- Confirm all charts use the shared helper and reconcile.
- Confirm existing saved mixes, routes, golden outputs, and the mobile no-horizontal-overflow contract still pass.
Phase 1  -  Grace periods
Step 6  -  Add backward-compatible grace fields
- Add optional per-track gracePeriodMonths and graceType (partial or full).
- Validate that grace is zero or less than the loan term; normalize the type when grace is zero.
- Update calculator state, compare scenarios, saved-mix schema, forms, and Hebrew/English strings.
- Old saved mixes must default to no grace and preserve all existing fields when saved again.
Done when: old data still loads unchanged and new grace settings round-trip through save/load.
Step 7  -  Implement grace calculations
- Partial grace: charge interest but no scheduled principal repayment.
- Full grace: scheduled payment is zero and unpaid interest is capitalized.
- Continue CPI on indexed tracks during grace.
- Keep grace within the original term; after grace, amortize the then-current balance over the remaining months.
- Handle equal-principal schedules explicitly so they neither leave a residual nor extend maturity.
Done when: golden tests cover both grace types, both repayment methods, indexed/unlinked tracks, zero rates, boundary lengths, and capitalization; the loan still ends on its original maturity month.
Step 8  -  Separate first and representative payments
- Keep firstPayment as the first actual payment, even when it is interest-only or zero.
- Add representativePayment as the first normal scheduled payment after grace; without grace, it equals the first payment.
- Keep representative payment as a planning output. Compute regulatory PTI only from the payment measure required by the current verified rule; do not assume representative payment is that measure without a citation.
- Show both values in calculator and compare results.
Done when: PTI and displayed payments use the correct values and RTL/LTR, narrow-screen tests pass.
Phase 2  -  CPI forecasts and variable-rate resets
Step 9  -  Define and validate forecast inputs
- Keep annual CPI as the backward-compatible fallback.
- Add optional month-indexed CPI assumptions and dated/month-indexed rate resets.
- Reject invalid values, duplicate reset months, out-of-term resets, and paths containing non-finite numbers.
- Use explicit user assumptions and deterministic interpolation; do not present them as official forecasts.
Done when: the forecast model is validated and schedules without forecast inputs remain unchanged.
Step 10  -  Apply monthly assumptions in the calculation engine
- Use one documented monthly event order: apply a rate reset, apply that month's rate, apply CPI where eligible, accrue interest, calculate the scheduled payment, apply payment, process any post-payment event, then record the closing balance.
- Preserve the existing rule that CPI does not apply in month 1 only if Step 0 verifies it and compatibility requires it. Document the behavior as an app-specific convention, not a universal mortgage rule.
- Recalculate payment using the current balance and remaining term after each reset, unless a future repayment mode explicitly preserves a fixed payment.
- Use the same assumptions in calculator and compare.
Done when: tests cover reset boundaries, multiple/final-month resets, CPI milestones, indexed/unlinked tracks, and interaction with grace.
Step 11  -  Expose forecast assumptions clearly
- Add a small forecast editor for user-entered milestones and assumptions.
- Make charts show the exact path used by the engine.
- Label outputs as scenario projections and show the assumptions/source in chart tooltips or a text summary.
Done when: users can understand which assumptions produced the forecast, and calculator/compare results match.
Phase 3  -  Early repayment and payoff events (internal only initially)
Step 12  -  Add full-mix and full-track payoff events
- Support closing an entire mix or fully repaying a selected track in a selected month.
- The event occurs after that month's scheduled payment.
- Stop future payments for the closed mix/track and report the payoff balance separately from future payments avoided.
- Keep the baseline schedule unchanged when no event is configured.
Done when: tests cover first, middle, and final months; reset/CPI overlap; and no payments after closure.
Step 13  -  Add partial prepayment modes
- Support a selected extra-principal amount with shortenTerm and reducePayment modes.
- For Spitzer, shorten the term while retaining the scheduled payment where possible, or recalculate payments while retaining maturity for reducePayment.
- For equal-principal, preserve the current principal installment where possible when shortening the term; recalculate remaining installments for reducePayment.
- Return event month, pre-event payment, balance before/after the event, extra principal, new payment or maturity, amount paid to date, and resulting schedule.
Done when: tests cover zero, valid, over-balance, and balance-equal amounts across both repayment methods and indexed/unlinked tracks.
Step 14  -  Keep payoff prototypes gated
- Until the statutory fee engine is complete and verified, keep payoff features internal-only/test-only or behind an internal feature flag.
- Do not call payments avoided guaranteed savings or present a fee-free result as a complete payoff quote.
- Keep fees separate from principal, CPI, and interest.
Done when: no public flow implies that an incomplete payoff calculation is the amount legally due.
Phase 4  -  Statutory early-repayment fee engine
Step 15  -  Verify the official rules before implementing formulas
- Document the applicable Bank of Israel rules, fee components, exemptions, discounts, comparison-rate buckets, amendments, and examples.
- Record source URLs and verification dates.
- Assemble official test fixtures and match at least two or three authoritative worked examples.
Done when: the rules and fixtures are documented well enough to implement without relying on this roadmap as a legal specification.
Step 16  -  Implement and validate the fee engine
- Build src/lib/prepayment.ts with each applicable fee component reported separately.
- Verify indexed and unlinked tracks, supported payoff cases, exemptions, discounts, and rounding boundaries.
- Reject invalid/non-finite inputs and represent unsupported cases explicitly; never return a confident-looking zero for an unsupported calculation.
- Keep incomplete fee coverage internal-only.
Done when: official examples match within stated rounding and incomplete cases cannot be shown as a complete statutory fee.
Step 17  -  Release the supported payoff flow
- Connect verified fee results to payoff scenarios only for explicitly supported track types and cases.
- Show fees as separate line items and retain the event-month convention.
- Add UI, localization, unit, and e2e coverage for supported and unsupported states.
Done when: public payoff output is enabled only for cases fully supported by the verified fee model.
Phase 5  -  Compare savings and break-even
Step 18  -  Add baseline-versus-candidate comparison metrics
- Use the shared monthly schedules to calculate differences in payment, remaining balance, interest, CPI indexation, fees, and cumulative net cash flow.
- Include fees only where Phase 4 verifies they are supported.
- Distinguish cash-flow savings from nominal lifetime repayment differences.
Done when: comparison totals reconcile to the underlying monthly cash flows.
Step 19  -  Add break-even analysis
- Define cash-flow savings as baseline borrower cash outflow minus candidate borrower cash outflow, and state the sign convention.
- Mark the month/year when cumulative net savings first cross zero. If they never cross zero within the comparison horizon, say so explicitly.
- Compare both scenarios on a common horizon and account for terminal outstanding balances/obligations, or label the result as cash-flow-only. Do not claim a refinance is economically better merely because a longer term lowers monthly payments.
- Keep the compare page readable at roughly 360px and at the existing desktop test width.
Done when: break-even results are correct for positive, negative, and never-break-even scenarios.
Phase 6  -  Refinancing workflow
Step 20  -  Model the existing mortgage separately
- Capture each current track's balance, original terms/rate data required for fee calculation, next reset date, reset frequency, linkage, repayment method, and payoff date.
- Mark missing document data as unknown instead of guessing.
- Preserve historical reset calendars.
Done when: the existing mortgage can be represented without overwriting or inventing missing details.
Step 21  -  Build and compare a proposed refinance
- Allow users to duplicate the existing mortgage into a proposed mix without altering the original.
- Make it explicit whether verified fees are paid in cash or capitalized into the new loan.
- Compare old and new schedules on the same horizon, with fee-inclusive cash flows and a break-even point.
- Do not start this phase until Phases 1–5 are stable and fee handling is verified.
Done when: historical resets, fee treatment, cumulative savings, and break-even reconcile to the monthly cash flows.
Phase 7  -  Balloon loans and staged releases
Step 22  -  Add explicit balloon schedule types
- Support full and partial balloons as their own schedule types; do not infer a balloon from grace fields.
- Define which principal amortizes and which amount remains due at maturity.
- Define contract-specific interest handling and test the maturity balance.
Done when: balloon behavior is explicit and verified for full and partial structures.
Step 23  -  Add staged disbursement events
- Add dated/month-indexed draw events with amount and destination track.
- Calculate CPI and interest only on amounts already disbursed.
- Keep the approved amount separate from the amount drawn.
Done when: tests cover uneven draws, different dates, indexed/unlinked tracks, no draw, full draw, and balloon balances at maturity.
Phase 8  -  Advisor metrics and operational features
Step 24  -  Add verified cash-flow metrics
- Add forecast-driven effective IRR from dated cash flows, documenting treatment of CPI and fees.
- Consider return per shekel, duration, and market spread only after each metric has a documented definition and tested reference values.
- Do not treat bank margin as interchangeable with market spread.
Done when: each displayed metric has a precise definition and reconciles to the shared schedule.
Step 25  -  Add reviewed document extraction
- Add OCR for approval documents and payoff-balance reports only after the core calculation and supported payoff flows are trusted.
- Treat extracted values as untrusted candidates and require user review before they affect a calculation.
- Preserve source-document identity and the source page/field for extracted financial values where practical.
- Support multiple payoff statements without overwriting previously reviewed tracks.
- Never fill missing financial values with guesses; bank-specific document handling requires fixtures for each supported format.
Done when: extracted data is reviewable, unknown values remain unknown, and accepting a document cannot silently change unrelated data.

Step 26  -  Add verified anchor refresh and indicative-rate estimates
- Verify each anchor's official/contractual source, eligible track types, reset behavior, effective date and stale-data fallback.
- Keep rate basis and linkage explicit. Separate verified published data from estimated bank pricing. Never claim a model estimate is a bank quote.
- Do not use capital risk weights as an interest-rate multiplier unless a documented calibrated pricing model and current regulatory source support it.
Done when: the source/as-of status is visible and missing/stale data cannot produce a fabricated current rate.

Step 27  -  Add a combined-loan / merge view
- Allow two or more separate loan schedules to be viewed as one combined household obligation without changing their original terms or source records.
- Aggregate monthly cash flows and balances only on a common date timeline. Preserve per-loan labels, reset dates, CPI assumptions, fees and provenance.
- Keep `MAX_TRACKS` scoped to tracks in a normal mix and `MAX_MIXES` scoped to compare scenarios; do not bypass either by silently flattening loans.
Done when: combined totals reconcile to the sum of their independent source schedules and no source mix is mutated.

Step 28  -  Add Ministry of Housing eligibility
- Verify the current Ministry rules and official source before calculating eligibility points/amounts or creating a subsidized track.
- Record the input fields and rule/source version used. Show unknown or unsupported situations for review rather than guessing eligibility.
Done when: official fixtures and boundary cases pass and generated tracks contain an auditable source/assumption record.

Step 29  -  Add advisor overview, case notes and support flow where in scope
- Reuse the existing deal/profile data and show property value, equity, income and loan summary without introducing duplicated competing state.
- Store dated case notes with ownership checks and predictable edit/delete behavior.
- A support ticket may include case data only after explicit user selection/consent; show exactly what is shared.
Done when: profile data reconciles to the source record, notes persist securely, and support sharing is opt-in.

Step 30  -  Complete reporting and rate-validity notifications
- Generate single-mix, 1-on-1 compare, multi-mix compare and amortization-schedule reports from the same calculation snapshots used by the UI.
- Support Hebrew and English, plus Russian only if all report strings and layouts are fully implemented and tested.
- Allow modular inclusion of advisor metrics without hiding assumptions essential to interpreting the numbers.
- Add rate-expiry alerts based on the verified 24-day approval-in-principle rule, with explicit issue/expiry dates and actionable warnings. Notification delivery needs its own tests.
Done when: exported values reconcile with the app, every enabled language is complete, and notifications do not fire from stale or invalid dates.
Phase 10  -  Secure accounts and personal financial records
Step 31  -  Audit roles, authentication, ownership and persistence
- Inspect existing Better Auth configuration, MongoDB models, saved-mix persistence, server action/API patterns and environment configuration. Reuse the current stack.
- Define consumer, advisor and organization-admin permissions only where required. Add platform-admin access only if justified.
- Enforce owner, organization and share policies in every server-side data operation. Never authorize from client-supplied IDs or UI state alone.
- Add schema validation, safe migrations, audit records for sensitive changes, data minimization and secure file-access patterns. Keep secrets server-side and redact sensitive values from logs.
Done when: role/ownership rules are documented and covered by negative access tests, existing login still works, and legacy data remains readable.

Step 31B  -  Refactor the global stylesheet in small, verified slices
- Use the Step 0B inventory to decide the target file map based on actual repo conventions. Do not assume the existing path or router type.
- Keep a single, clearly documented global entry point and deterministic order. Preserve original rule order as rules are moved. Confirm imports work in the installed Next.js version and existing CSS/PostCSS setup.
- Move only broad, truly global concerns into ordered global partials; gradually move component/feature styles to CSS Modules where safe. Start with one low-risk section and expand after visual validation.
- Do not combine cleanup, selector renaming, specificity reduction or design changes with the mechanical move. Search all code for dynamic/conditional use before deleting rules.
- Build for production and compare screenshots/pages before and after. Cover RTL/LTR, themes, responsive breakpoints, calculator, compare, modal, profile, and any existing CRM/shop routes. Fix regressions before extracting another section.
Done when: the large stylesheet has clear ownership and an understandable import graph, rules are not unintentionally duplicated, relevant production and test checks pass, and visuals/behavior match the recorded baseline.

Step 32  -  Persist a consumer financial profile
- Store user-selected mortgage/track, other loan, pension/retirement, insurance, property/equity and household-income details that the app actually supports.
- Record source, as-of date, last-verified date and whether each figure is manual, imported, OCR-extracted or externally verified. Unknown values remain unknown.
- Do not assume pension-provider connectivity. Start with reviewed manual entry/import unless a supported integration is confirmed.
- Apply authenticated ownership, validation, sensitive-data minimization and predictable edit/export/delete behavior.
Done when: records persist across sessions, ownership isolation is tested, provenance/freshness is visible and unsupported data sources are not implied.

Step 33  -  Build the personal financial dashboard
- Show known mortgage balances, payment, estimated remaining term, reset/renewal dates, other loan obligations, insurance premiums/renewals, property/equity and user-entered pension details.
- Separate assets, liabilities, monthly outflows and estimates. Do not add insurance or pension values to mortgage calculations unless explicitly included in a metric definition.
- Show source and last-updated date, indicate incomplete/stale data and let users correct it. Link summary metrics to their underlying records.
Done when: displayed amounts reconcile to source records, stale data is visible and profile data is private by default.

Phase 11  -  Goal-based mortgage analysis and explanations
Step 34  -  Capture the purpose and constraints of the property
- Ask whether the property is owner-occupied or an investment/rental property and capture goals, payment limits, payoff horizon, equity/cash reserve and risk preferences where relevant.
- For rentals, support expected rent, vacancy allowance, recurring expenses, insurance and optional user-entered tax/other costs. State which costs are omitted.
- Treat a 30-year term as a scenario to compare, not a universal rule. Gross rent above mortgage payment does not prove profitability.
- Preserve old behavior when no goal profile is provided.
Done when: purpose and constraints can be saved/reloaded, inputs are validated, missing assumptions are surfaced and no blanket rule decides the recommendation.

Step 35  -  Explain mixes, compare repayment methods and analyze payoff priority
- Explain payment trajectory, rate/reset and CPI risk, term, grace, total repayment and assumptions for every mix/track.
- Compare Spitzer and equal-principal alternatives using the shared schedule engine. Explain their typical trade-off without presenting it as universal under changing rates/CPI.
- For owner-occupied homes, compare a shorter affordable term with a lower-payment option. For rentals, show gross rent, estimated net cash flow after declared costs, rent coverage, debt trajectory and supported downside scenarios.
- Analyze which track to prepay first only after payoff events and fee logic are trusted. Include interest/indexation avoided, remaining balance, payment impact, verified fees, common-horizon cost and liquidity trade-offs.
- Do not claim unsupported cases have a definitive winner or fee calculation.
Done when: explanations/rankings reconcile to computed scenarios, assumptions are visible and missing data does not produce false precision.

Phase 12  -  Advisor CRM and workflow
Step 36  -  Expand the advisor overview into a case-management workspace
- Build on existing profile and case-note patterns. Include assigned clients, deal summary, case stage, next action, notes, related documents, mixes and comparisons.
- Add configurable pipeline stages, assignment, search/pagination and a quick-link registry for official bank portals/forms.
- Support sharing between authorized advisors with explicit share/unshare, organization boundaries, visible collaborators and audit history. Revocation must affect subsequent requests.
- Keep canonical mortgage data in existing records; do not fork a competing CRM copy of calculation state.
Done when: role access, reassignment/revocation, search, pagination and source-record consistency pass tests.

Step 37  -  Add tasks, reminders and workflow automation
- Support case-linked tasks with owner, due date, status, priority, stage, notes and optional email reminders. Add reusable workflow templates only after state transitions are defined.
- Prevent duplicate sends with idempotency or stable notification records; record delivery state and safe retries.
- Offer a focused dashboard for overdue, due-soon and completed work. Team workload reports must not expose unrelated client data.
Done when: task state persists, reminder dates/time zones are tested, duplicate sends are prevented and reports reconcile to task records.

Phase 13  -  Documents and customer portal
Step 38  -  Build a private document vault, checklist and client portal
- Associate private uploads with client/case and document type. Track requested, received, needs-correction and verified status, reviewer and due date.
- Allow clients to view requests and upload documents with explicit permissions, revocation and scoped/expiring share links where required.
- Use private storage, upload size/type checks, secure download authorization and retention/deletion rules. Add malware scanning where available before production.
- Keep an official/licensed digital document library distinct from private client documents, with source/version/effective-date metadata. Never copy proprietary SmartNPV documents.
Done when: uploads are private by default, access controls pass tests, checklist transitions are auditable and unauthorized links fail safely.

Step 39  -  Generate reviewed bank letters and prepare submissions
- Generate editable letter drafts and bank-document packages from known client/deal values; flag missing fields instead of guessing.
- Require advisor review before export/sending. Keep template version, data snapshot and approval metadata.
- Use digital bank submission only through a verified, authorized integration. Otherwise provide a package and link to the official submission channel.
- Record receipt/response only when the external system provides verifiable confirmation.
Done when: drafts are reproducible and reviewable, exports honor permissions and the UI never claims submission succeeded without evidence.

Phase 14  -  Partners, insurance and rate-change notifications
Step 40  -  Add partner/affiliate and insurance workflows
- Add configurable categories for realtors, real-estate/mortgage lawyers, insurance agents, appraisers and other approved providers.
- Disclose referral fees/affiliations clearly. Obtain consent before sharing client details; allow users to decline. Do not let commission determine an undisclosed ranking.
- Add user-entered insurance policies, premiums, coverage, renewal dates and documents. Begin with recordkeeping/reminders, not unsupported individualized coverage recommendations.
Done when: disclosure, consent, data-minimized referrals and insurance reminders are tested.

Step 41  -  Send opt-in rate-change and mortgage alerts
- Distinguish public published benchmark/rate-table changes from a user's contractual reset and from indicative lender estimates.
- Let users choose watched sources/tracks, threshold, frequency and language. Include prior/new values, source and as-of/effective date.
- Trigger alerts only from verified updates or known saved reset/expiry dates. Deduplicate, log delivery state, retry safely and provide unsubscribe/preferences.
- Reuse the existing server-side email setup after auditing it. Never expose SMTP/API credentials or include sensitive financial details in email by default.
Done when: opt-in/unsubscribe work, duplicates are suppressed, stale data does not trigger false alerts and failures are observable.

Phase 15  -  Feedback, reporting, APIs and optional AI
Step 42  -  Add customer feedback and business reporting
- Let authorized advisors create surveys for a case/milestone, with configurable questions, consent/attribution and retention controls.
- Report response rates and aggregate results without implying small samples are representative. Restrict results to authorized roles.
- Build reports only from defined source-backed metrics such as cases by stage, overdue tasks, workflow durations and survey outcomes. Reconcile exports to screen totals and apply the same permissions.
Done when: survey access, aggregation, retention and reports are tested; exports cannot bypass access controls.

Step 43  -  Add a secure versioned API and selected integrations
- Define a versioned server-side contract for approved client, case, simulation-summary and workflow operations after data models and permissions stabilize.
- Keep secrets server-side; support scoped credentials, rotation/revocation, rate limits, validation, idempotency and redacted logs. Document auth, permissions, errors and compatibility.
- Integrate SmartNPV, a bank or another provider only where need, contract support and authorization are verified. Do not use sample credentials or undocumented endpoints.
Done when: contract/permission tests pass, secrets remain private, retries do not duplicate records and failures are safe and observable.

Step 44  -  Evaluate a read-only AI assistant
- Start with opt-in, read-only explanations of the user's selected mortgage, mix and comparison, grounded in saved records, calculations and documented assumptions.
- Proposals must use the shared calculation engine and require user confirmation before saving, editing, emailing, sharing or submitting anything.
- Enforce existing authorization; minimize third-party transfer; exclude sensitive pension/documents by default and obtain explicit consent when needed.
- Treat document text as untrusted. Test hallucinated values, prompt injection, missing inputs, stale data, cross-account access and known calculation fixtures.
Done when: answers are grounded, calculations reproducible, unauthorized records cannot leak and no external action occurs without confirmation.

Required checks for every step
1. Add or update pure calculation tests before or alongside UI work.
2. Manually verify at least two or three sample calculations where the math changes.
3. Run focused tests, then npm test, npm run typecheck, and npm run lint when dependencies are installed.
4. Run relevant Playwright tests and the full npm run test:e2e suite when practical.
5. Check Hebrew RTL and English LTR, light and dark themes, and a narrow viewport around 360px.
6. Verify old saved mixes, saved comparisons, account/profile records and other persistent data still load and re-save without supported data loss. Preserve records with an unsupported newer schema rather than overwriting them.
7. Test invalid/non-finite inputs, zero rate/CPI, maximum term, payoff near maturity, and final-payment rounding where relevant.
8. Reconcile charts, cards, tables, and comparison results to the same calculated schedule.
9. For account, CRM, document, API and portal work, test allowed and denied access across users, advisors, organizations and share revocation.
10. For email/reminder work, test duplicate prevention, retries, time zones, failed delivery, opt-in, unsubscribe and stale-source handling.
11. For file workflows, test upload validation, private-by-default storage, authorized downloads, expiring/revoked links, retention and deletion.
12. For recommendation or AI work, test missing/stale inputs, reproducibility, uncertainty handling, authorization isolation and confirmation before external actions.
Non-negotiable rules
- The shared monthly schedule is the source of truth; do not duplicate mortgage arithmetic in React components.
- Every rate input has a declared annualization/compounding basis; effective annual BOI rates are never treated as nominal annual rates by accident.
- CPI assumptions use an explicit conversion/index-ratio convention and do not apply an annual percentage as if it were a monthly value.
- Refinance break-even includes fees exactly once and considers ending liabilities on a common horizon.
- PTI uses the current verified regulation and is not a hard <=40% validation rule solely because the tutorial says so.
- Any current legal/regulatory number has a source URL, verification date and fixture/test; unverified fee rules remain gated.
- Preserve legacy results when no new optional feature is configured.
- Keep MAX_TRACKS and MAX_MIXES separate.
- Never double-count CPI indexation in balances or principal; the indexed balance already includes it.
- Never clamp negative net principal just to make a chart look normal.
- Keep statutory fees separate from principal, indexation, and interest.
- Label forecasts as assumptions, not predictions or official rates.
- A phase is not complete just because the UI looks correct: tests, compatibility, localization, accessibility, and required official sources are part of done.

---

## Mortgage mix examples (reviewed 2026-11-07)

### Why this section exists

36 real Israeli bank quote sheets were collected in `examples/` (pre-approvals and mix sheets dated 18.10.2026 to 05.11.2026, from Leumi, Mizrahi Tefahot, Discount, Mercantile and Hapoalim, plus several screenshots whose lender is cropped or unclear). This section records what those mixes contain, what the regulation and common practice say, how the current calculator compares, what was verified in code, and what remains. It does not replace the numbered checklist above; it feeds it.

### Inventory of the source images

Amounts are shekels, terms are months, rates are the sheet's annual rate as printed. "2+2" is a variable track updated every two years. "Subsidized" is a זכות / מחיר למשתכן style directed loan. "Unclear" means the value or lender could not be read reliably and was not guessed.

| File (2026-11-06) | Lender | Loan | Tracks as printed | First payment |
| --- | --- | --- | --- | --- |
| 09.12.09 | Leumi | 900,000 | fixed 200k/60m/4.20%; variable annual CPI 150k/336m/2.69%; 2+2 449k/336m/3.99%; fixed 101k/180m/4.50% | 7,330.94 |
| 09.15.19 | unclear | 880,000 | fixed 285k/360m/4.80%; prime 145k/360m/4.11%; 2+2 440k/360m/4.44%; subsidized 10k/120m/2.19% | 4,456.14 |
| 09.18.10 | Mizrahi Tefahot | 640,000 | fixed 214k/144m/4.66%; prime 426k/360m/4.29% | 4,069.16 |
| 09.18.31 | unclear (cropped) | 300,000 | fixed 101k/168m/4.54%; prime 199k/168m/4.15% | 2,364.68 |
| 09.20.11 | Leumi | 350,000 | 2+2 210k/72m/4.42%; fixed 140k/72m/4.00% | 5,516.16 |
| 09.20.47 | Mizrahi Tefahot | 800,000 | fixed 268k/144m/4.47%; 2+2 232k/312m/4.05%; prime 300k/300m/4.00% | 5,207.96 |
| 09.21.33 | Mercantile | 1,484,000 | variable annual 324k/324m/4.06% matched (3.99% nominal); fixed 580k/324m/4.75% matched (4.65% nominal); prime 580k/324m/4.07% matched (4.00% nominal) | 7,711.35 |
| 09.21.58 | Leumi | 1,905,000 | fixed 670k/288m/4.52%; 2+2 854k/288m/4.43%; prime 381k/288m/4.20% | 10,738.76 |
| 09.22.28 | Leumi | 502,000 | fixed 485k/240m/4.90%; prime 17k/300m/4.25% | 3,266.16 |
| 09.22.31 | Mizrahi Tefahot | 2,650,000 | two CPI-linked bridge tracks, 1,325k each / 24m / 2.85%, 23-month grace | 0, single bullet 2,835,376 |
| 09.22.34 | Leumi | 599,000 | prime 185k/156m/4.25%; variable annual 186k/156m/4.22%; fixed CPI 80k/108m/4.80%; prime 148k/108m/6.25% | 5,805.63 |
| 09.32.35 | Mizrahi Tefahot | 900,000 | fixed 306k/304m/4.68%; 2+2 254k/360m/4.11%; prime 340k/360m/4.00% | 4,587.29 |
| 09.32.39 | unclear | 1,200,000 | fixed 408k/264m/4.68%; prime 456k/336m/3.95%; variable annual 336k/336m/4.08% | 6,402 |
| 09.32.42 | unclear (screenshot) | 1,046,000 | fixed 355k/240m/4.66%; prime 420k/336m/3.95%; variable annual 271k/336m/4.18% | 5,714 |
| 10.39.42 | Hapoalim | 630,000 | prime 338k/322m/4.25%; variable 18-month 292k/324m/4.45% | 3,311.32 |
| 10.39.43 | unclear | 1,250,000 | CPI-linked fixed bridge 1,250k/24m/2.85%, 23-month grace | 0, single bullet 1,374,278 |
| 10.40.02 | unclear (cropped) | 930,000 | fixed 168k/300m/4.89%; 2+2 166k/288m/4.65%; prime 166k/300m/4.13% | 5,836.56 |
| 10.40.05 | Leumi | 1,300,000 | fixed 434k/180m/4.45%; variable annual 433k/300m/4.23%; prime 433k/300m/4.00% | 7,935.42 |
| 10.40.22 | unclear (screen photo) | 1,412,500 | fixed 560k/312m/4.89%; 2+2 400k/360m/4.49%; prime 412.5k/360m/4.13%; subsidized 40k/66m/2.02% | 7,122.91 |
| 10.49.36 | unclear | 1,300,000 | fixed 441k/120m/4.70%; 2+2 465k/240m/4.50%; prime 394k/240m/3.85% | 9,900.68 |
| 10.49.39 | Discount | 1,185,000 | fixed 395,001/240m/4.65% (4.55% nominal); prime 354,999/264m/4.02% (3.95%); 2+2 435k/264m/4.43% (4.34%) | 7,084.68 |
| 10.49.58 | Leumi | 1,000,000 | fixed 334k/120m/4.55%; prime 666k/120m/3.85% | 10,165.13 |
| 10.50.35 | Mizrahi Tefahot | 900,000 | fixed 301k/204m/4.53%; 2+2 349k/240m/4.45%; prime 250k/240m/4.25% | 5,875.94 |
| 10.51.03 | Mizrahi Tefahot | 1,200,000 | fixed 400.5k/240m/4.65%; 2+2 499.5k/360m/4.23%; prime 300k/360m/4.00% | 6,463.19 |
| 10.51.27 | unclear (cropped) | 160,000 | fixed 55k/360m/4.93%; prime 105k/360m/4.90% (P-0.10) | 850.18 |
| 10.53.33 | Mizrahi Tefahot | 1,700,000 | fixed 578k/168m/4.58%; 2+2 561k/192m/4.23%; prime 561k/180m/3.90% | 12,835.58 |
| 10.54.45 | unclear | 1,180,000 | fixed 413k/240m/4.70%; 2+2 472k/360m/4.44%; prime 295k/360m/4.13% | 6,401.74 |
| 11.33.27 | unclear | 800,000 | fixed 252k/360m/4.90% + 36-month grace; prime 267k/360m/4.13% + 24-month grace; subsidized 15k/360m/2.78%; 2+2 266k/360m/4.54% | 2,954.76 |
| 13.17.08 | unclear (cropped) | 930,000 | fixed 285k/168m/4.39%; 2+2 310k/192m/4.35%; prime 310k/216m/3.90%; subsidized 25k/120m/2.24% | 6,750 (sum of printed parts) |
| 13.58.06 | Leumi | 750,000 | fixed 250k/120m/4.15%; prime 500k/120m/4.00% | 7,611.25 |
| 14.01.27 | Leumi | 858,000 | 2+2 single track 858k/192m/4.47% | 6,263.63 |
| 14.01.30 | Mercantile | 1,719,900 | fixed 525k/300m/4.81% matched (4.71% nominal); 2+2 576.9k/360m/4.42% matched (4.33% nominal); prime 568k/360m/4.07% matched (4.00% nominal); subsidized 50k/300m/2.63% matched (2.60% nominal) | 8,785.03 |
| 14.02.31 | unclear (cropped) | 213,000 | fixed 71k/180m/4.52%; 18-month variable 142k/234m/4.28% | 1,439.80 |
| 14.02.34 | unclear (cropped) | 860,000 | fixed 287k/360m/4.79%; 2+2 423k/360m/4.44%; prime 150k/360m/4.07% | 4,308.62 |
| 14.11.46 | unclear | 290,000 | prime 90k/360m/4.11%; 2+2 100k/360m/4.49%; fixed 100k/360m/4.80% | 1,450.62 |
| 14.12.47 | unclear | 400,000 | fixed 168k/120m/4.34%; 2+2 100k/120m/4.07%; prime 132k/120m/3.90% | 4,074.17 |

### What the examples show

1. **Three tracks is the norm, four is common, more exists.** The visible sheets use one to four tracks; several are cropped after a fourth column. Two prime tracks in one mix (09.22.34) and two fixed tracks (09.12.09) appear, which the current calculator rejects by design.
2. **The dominant variable track is 2+2, not annual or five-year.** 12 of the 36 sheets use a track updated every two years, anchored to government bond yields. A few use 12 months (מק"מ) or 18 months. Five-year tracks do not appear in these quotes.
3. **Terms differ per track inside one mix.** 60 to 360 months, usually with the fixed leg shorter (120 to 240) and the variable/prime legs longer (240 to 360). The calculator supports per-track terms; only the presets cannot express them.
4. **Almost everything is unlinked.** CPI linkage appears only on the 24-month bridge loans (2.85%) and on a few small tracks. The classic "1/3 fixed + 1/3 prime + 1/3 variable indexed 5y" is a teaching mix, not what these banks actually quoted in this batch.
5. **Rates in this batch:** fixed unlinked 4.34% to 4.80%; prime 3.85% to 4.25% (margins from -0.90 to -0.15, with one +1.50 on a small short track); 2+2 unlinked 4.05% to 4.54%; directed/subsidized loans 2.02% to 2.78%.
6. **Grace periods are real and material.** Five sheets carry a deferment: 23 months on the bridge loans, 24 and 36 months on ordinary tracks (11.33.27). A bridge loan is a 24-month bullet: no monthly payment, one repayment of 1,374,278 on a 1,250,000 principal.
7. **A 360 shekel opening fee appears on every sheet** as a separate row, outside the interest totals.
8. **The sheets print both rate bases.** Newer quotes show "4.65% מתואמת / 4.55% נומינלית". The app's rate field is nominal (it divides by 12), and its effective-rate helper reproduces the מתואמת figure.
9. **Lifetime totals are projections, not nominal sums.** Row 10 for a variable track runs well above payment times term (for example 584,610 for a prime track whose payments sum to about 531,857) because the bank projects future rate resets. Row 7 (הריבית הכוללת החזויה, 4.84% to 6.29%) is correspondingly above the printed track rates.
10. **Early repayment is priced per track.** Every sheet has a row stating whether an early-repayment fee exists; prime tracks are marked exempt, fixed tracks are marked as fee-bearing, and variable tracks vary.

### Reference mixes used for verification

These five mixes are encoded in `tests/unit/exampleMixes.test.ts`. Rates are the nominal annual rates the app's engine uses. Totals in the last column are the sheet's first-month payment only; lifetime totals are handled separately below.

| Source | Track | Type | Amount | Term | Nominal rate | Sheet payment |
| --- | --- | --- | --- | --- | --- | --- |
| 10.50.35 | fixed | fixed unlinked | 301,000 | 204m | 4.53% | 2,118.49 |
| 10.50.35 | 2+2 | variable unlinked | 349,000 | 240m | 4.45% | 2,198.54 |
| 10.50.35 | prime | prime | 250,000 | 240m | 4.25% | 1,558.91 |
| 10.49.58 | fixed | fixed unlinked | 334,000 | 120m | 4.55% | 3,469.58 |
| 10.49.58 | prime | prime | 666,000 | 120m | 3.85% | 6,695.55 |
| 10.49.39 | fixed | fixed unlinked | 395,001 | 240m | 4.55% | 2,509.64 |
| 10.49.39 | prime | prime | 354,999 | 264m | 3.95% | 2,014.61 |
| 10.49.39 | 2+2 | variable unlinked | 435,000 | 264m | 4.34% | 2,560.43 |
| 10.51.03 | fixed | fixed unlinked | 400,500 | 240m | 4.65% | 2,566.30 |
| 10.51.03 | 2+2 | variable unlinked | 499,500 | 360m | 4.23% | 2,451.39 |
| 10.51.03 | prime | prime | 300,000 | 360m | 4.00% | 1,445.50 |
| 09.20.11 | 2+2 | variable unlinked | 210,000 | 72m | 4.42% | 3,325.83 |
| 09.20.11 | fixed | fixed unlinked | 140,000 | 72m | 4.00% | 2,190.33 |

### Research: regulation versus common practice

| Rule or figure | Value | Status | Source |
| --- | --- | --- | --- |
| Variable-rate share of a housing loan | At most 66.66% of the loan; at least one third must be fixed-rate for the full term | Verified, official (Directive 329 section 7) | https://boi.org.il/media/uckpqztg/329_et.pdf |
| Separate prime cap | None since the 2020 amendment; prime counts inside the two-thirds | Verified, official definition plus plain-language summary | https://boi.org.il/media/uckpqztg/329_et.pdf , https://mixo.co.il/en/articles/limits |
| LTV limits | 75% sole dwelling, 70% replacement dwelling, 50% investment | Verified, official | https://boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/ |
| Payment-to-income | Hard cap 50% of disposable income; above 40% the loan carries a 100% risk weight | Verified, official (Directive 329 sections 5-6) | https://boi.org.il/media/uckpqztg/329_et.pdf |
| Maximum term | 30 years | Verified, official | https://boi.org.il/media/uckpqztg/329_et.pdf |
| Approval-in-principle rate validity | 24 days from issue | Verified, official | https://boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/ |
| Prime definition | Bank of Israel rate plus 1.5 percentage points | Verified, official | https://boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/ |
| Common mix patterns published by the Bank of Israel | 100% fixed; 1/3 fixed + 1/3 variable indexed every 5 years + 1/3 prime; 1/2 fixed + 1/2 prime | Verified, official as examples of common mixes | https://boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/ |
| Reset anchors for non-prime variable tracks | Government bond yields, updated every 12, 18, 24 or 60 months depending on the track | Common practice; observed in the examples and in bank product terms | https://www.bankjerusalem.co.il/mortgage/linked-variable-interest-mortgage |
| CPI linkage | Principal linked to the CPI; the rate may still be fixed or variable | Verified, official | https://boi.org.il/en/information-and-service-to-the-public/banking-customer-service-information/financial-education/the-reform-to-increase-information-transparency-and-competition-in-mortgages/ |
| Grace / deferment periods | Bank product feature, typically during construction or on a bridge loan | Common practice; observed on 5 sheets, no regulatory figure found | Examples in this folder |
| Opening fee of 360 shekels | Charged per loan file on every sheet in this batch | Statutory cap under the Banking (Service to Customer) Law, section 9z(a1); section 9z(d) provides annual CPI indexation, while published guides and every 2025-2026 source checked still show 360 | https://www.nevo.co.il/law_html/law01/047_016.htm , https://www.kolzchut.org.il/he/פתיחת_תיק_משכנתא |
| Early-repayment formula | היוון formula from the Banking Order and BOI circular 2103, with exemptions and age reductions | Verified official source; current implementation noted below | https://www.boi.org.il/roles/supervisionregulation/circulars/cir2103/ |

The app already implements the 66.66% variable cap, the 75/70/50 LTV limits, the 50% DTI and the adjustable PTI ceiling (default 33%), the 30-year cap and the 24-day rate validity. No regulatory change was needed.

### Gap table

| Feature or data point | In the examples | In the app today | Gap | Proposed change | Effort |
| --- | --- | --- | --- | --- | --- |
| Fixed unlinked, fixed CPI-linked, prime, annual variable, five-year variable (+ indexed variants) | Yes | Yes | None, covered today | Keep | Done |
| Per-track amount, term and rate | Yes | Yes | None, covered today | Keep | Done |
| Early repayment and statutory fee estimate | Yes (per-track fee row) | Yes (היוון panel, exemptions, age discount) | None for a plain track; grace and bullet interplay missing | Extend after grace lands | Done |
| Charts and comparison | Not in the sheets | Yes (track-mix donut, cost donut, amortization, per-track, forecast, compare) | None | Keep | Done |
| LTV, DTI, PTI, variable cap, rate validity | Implied | Yes | None | Keep | Done |
| Reset cadence | 2+2 dominates; 18-month exists; banks sell 1, 2, 2.5, 3, 4, 5, 7 and 10 years | Per-track cadence field (12/18/24/60 months) on the calculator and compare editors | None for the supported options; 2.5/3/7/10-year cadences are not in the picker yet | Keep and extend the option list only when those terms need to be reproduced | Done |
| Grace periods and deferment | 23 to 36 months, five sheets | Engine only: `graceMonths` plus `graceMode` on the schedule, tested for interest-only, full deferral and a full-term bullet; no calculator or compare control yet | The math exists but a user cannot enter a grace period | Add per-track grace months with an explicit mode: interest-only or fully deferred (capitalized). Both are bank products; a bridge is full deferral for the whole term | L |
| Two tracks of the same type | Yes (two primes, two fixed) | Rejected as a duplicate | Cannot reproduce several real offers | Done: duplicates allowed end to end, variable cap still enforced | Done |
| More than three tracks | Four tracks, more cropped | `MAX_TRACKS = 3` | Cannot enter the full offer | Done: `MAX_TRACKS = 6` per mix, `MAX_MIXES = 4` scenarios | Done |
| Lifetime total for variable tracks | Projected with expected rate rises (row 10, row 7) | Constant-rate schedule | Our total is lower than the sheet's | Show a scenario total from the existing forecast, labeled תרחיש. Do not use the ריבית כוללת חזויה label unless the BoI forecast series is ingested | M |
| Nominal versus matched rate | Both printed; the payment follows the nominal rate | Nominal field, no guidance | Users may copy the מתואמת figure and overstate the payment by about 0.1pp | Label the field as nominal, show the effective rate per track, and offer a one-time matched-to-nominal conversion | S |
| Prime payment convention | Some banks price prime on the matched rate | Nominal/12 | Explained: Mizrahi's six prime tracks match matched/12; Leumi, Discount, Hapoalim and Mercantile match nominal/12 | Keep nominal/12 as the default, document the Mizrahi convention, add a bank-basis flag only if quote reproduction is required | S |
| Opening fee | 360 shekels on every sheet; it is the statutory cap, CPI-linked | Constant defined as `STATUTORY_OPENING_FEE`; not yet in totals, IRR or the UI | Upfront cash is understated by 360 | Add an editable upfront opening-fee line defaulting to 360, included in total cost and IRR | S |
| Bridge / bullet loan | Three sheets, 24-month bullet | None | Cannot model the bridge | Implement as full-deferral grace over the whole term (one bullet payment) | L |
| Directed / subsidized tracks (זכות, מחיר למשתכן) | Five tracks at 2.02% to 2.78% | A fixed track at a custom rate works | Only a labeling gap | Add an optional label or note; no new math | S |
| Per-track terms in presets | Every mix uses different terms per track | Manual entry supports it; presets force one term | Presets are less realistic than every quote | Add an optional term per preset track; update the article and compare parity | S/M |
| Four-decimal rate precision | 4.2004% printed | Two decimals | Reproduces payment to about 1 shekel, not to the agora | Allow four decimals in the rate field, schema and formatting | S |

### Implemented in this pass

- Added `tests/unit/exampleMixes.test.ts`: five reference mixes from the sheets, 13 tracks, 26 assertions. It verifies each track's first payment, each mix's combined first payment, the fixed tracks' lifetime totals, the nominal-to-effective conversion (`4.55%` nominal gives the sheet's `4.65%` matched rate; `4.34%` gives `4.43%`), and each bank's prime pricing basis.
- Result: `npx vitest run tests/unit/exampleMixes.test.ts` passes, 26 tests.
- Production change (2026-11-07, second pass): a mix now holds up to six tracks and may repeat a track type. The duplicate-type gate was removed from the calculator store, autofix, comparison store, compare computation, chart grouping and i18n; the 2/3 variable cap, LTV, PTI and per-track validation are unchanged. Compared scenarios are now capped separately at `MAX_MIXES = 4`. Compare's donut keeps one slice per track, so two primes stay two slices. Unit tests were rewritten for the new rule, and the calculator e2e expectation that the add button is hidden at three tracks was updated.
- Production change (2026-11-07, third pass): every track carries `resetMonths` (12, 18, 24 including 2+2, or 60), defaulted from its type when an older saved mix has no field. The forecast steps each contractual reset and the prepayment projection prices to the next one; a cadence of 12 months or less keeps the annual exemption, and a 24-month reset is an exit station on its reset date. Locked by unit tests for the 12/18/24/60 boundaries, legacy saved-mix loading, save-payload round-trip, and the 2+2 compare path, plus a calculator e2e that checks the selector and forecast rows.
- Production change (2026-11-07, fourth pass): the schedule now accepts `graceMonths` and `graceMode` (`interestOnly` or `fullDeferral`) and models capitalized interest separately from charged interest. Affordability (DTI/PTI and the required-payment warning) uses the first payment that repays principal, so interest-only grace is not understated and a fully deferred bridge is judged on its bullet rather than on zero. The fields flow through `TrackState`, saved-mix serialization and schema validation, the forecast, the compare computation and the prepayment projection; unit tests cover 12-month interest-only grace, 12-month full deferral, a 24-month full-deferral bridge bullet and equal-principal grace. The calculator and compare editors do not expose grace yet, so a user cannot set it from the UI.
- No calculation formula changed for a track without grace. The remaining gaps (grace UI, opening-fee totals, projected total) are still proposed rather than decided silently.
- Verified findings, not fixed: fixed and unlinked-variable tracks reproduce the sheets to the agora; fixed-track lifetime totals agree within 0.05%; prime payments follow the bank's basis (Mizrahi matched/12, Leumi and Discount nominal/12), now encoded in the test; variable-track totals differ because the sheets project rate rises.

### Backlog, by priority

**P1, needed to reproduce a real quote end to end**
1. Done: reset-cadence input on variable tracks (2+2 being the most common in this batch).
2. Grace/deferment periods, including the bridge bullet, with a documented interest convention. Engine and tests landed 2026-11-07; the calculator and compare controls remain.
3. Done: duplicate track types and a higher track cap, with the 66.66% cap still enforced.

**P2, accuracy and presentation**
4. Nominal-versus-matched rate guidance and per-track effective rate.
5. Projected lifetime total for variable tracks, labeled as an assumption.
6. Opening fee as an editable upfront line.
7. Prime payment-convention research before any formula change.

**P3, completeness**
8. Per-track terms in the presets, if presets are kept as the sample-scenario surface.
9. Optional label for directed/subsidized tracks.
10. Four-decimal rate precision.

**P4, later**
11. Import an אישור עקרוני into the calculator (already Step 25 in the checklist) so these sheets can be loaded instead of retyped.

### Research answers and decisions (2026-11-07)

Each open question from the first pass is answered below from a bank product page, the regulation, or arithmetic on the quotes.

**1. Reset cadence: a per-track field, not new track types.**
Bank product pages sell variable tracks with reset periods of 1, 2, 2.5, 3, 4, 5, 7 and 10 years, anchored to a government bond yield of the matching term plus a margin fixed for the life of the loan. Leumi's 2+2 explicitly uses the two-year unindexed government bond yield; Mizrahi lists 2/5/7 unindexed and 2.5/5/7/10 indexed. A `resetMonths` field plus the existing indexed flag covers every combination; separate types would multiply and still miss 2.5/7/10.
Decision: add `resetMonths` to a track (default 60 on the current five-year types, 12 on `variable`), derive exit stations in `prepayment` and reset dates in `forecast` from it, and migrate saved mixes by writing the default. Keep the current type names as compatibility aliases for one release.
Implemented 2026-11-07: the calculator and compare expose the cadence only on resettable types; 12, 18, 24 (2+2) and 60 months are supported, and the saved-mix schema treats a missing value as the type default.
Sources: https://www.mortgage.leumi.co.il/Articles/225 , https://www.mizrahi-tefahot.co.il/mortgages/takemortgagelib/mortgage-types/bond-variable-interest-non-index-mortgage/ , https://www.moti.org.il/interest/leumi-no-inflation

**2. Grace: both modes, chosen per track.**
Mizrahi's own page separates דחייה מלאה (קרן וריבית) from דחייה חלקית (ריבית בלבד); in the partial mode the principal does not decrease, and in the full mode neither principal nor interest is paid, so the interest accrues onto the balance. Bank Jerusalem defines the same pair and notes a full balloon is equivalent to a full freeze. The sheets do not state which mode they used, and the choice changes both the total and the PTI.
Decision: `graceMonths` plus `graceMode: 'interestOnly' | 'fullDeferral'`, default interest-only; a bridge is full deferral for the whole term, one bullet payment. PTI is checked on the first payment after grace, not on zero, and capitalized interest joins the balance. This is a financial convention, flagged for review.
Sources: https://www.mizrahi-tefahot.co.il/mortgages/updatemortgage/mortgage-break/ , https://www.bankjerusalem.co.il/mortgage/mortgage_glossary

**3. Duplicates and track cap: allow duplicates, cap at 6.**
No Bank of Israel rule limits the number of tracks; the only composition rule is the 66.66% variable share in Directive 329 section 7. This batch reaches four tracks and two tracks of one type, and common advice is 2-4 tracks.
Decision: remove the duplicate-type rejection, raise `MAX_TRACKS` to 6 (covers every sampled quote with headroom, still bounded), and keep the variable-share cap, LTV, PTI and per-track validations. Six cards must reflow at 360px and on the compare page.
Implemented 2026-11-07: the calculator and compare now accept six tracks and repeated types; scenarios are capped separately at `MAX_MIXES = 4`.
Source: https://boi.org.il/media/uckpqztg/329_et.pdf

**4. Opening fee: informational summary note only (supersedes the initial editable-line proposal).**
The fee is capped by law at 360 shekels for a housing loan since 22.8.2022, and the cap is CPI-linked; Discount's fees page and kolzchut both state the cap, and every sampled quote charges exactly 360.
Final decision: show the statutory cap in summary-notes using note-line info, excluding it from calculations. No editable fee, automatic charge or IRR calculation.
Sources: https://mortgage.discountbank.co.il/get-mortgage/additional-expences , https://www.kolzchut.org.il/he/פתיחת_תיק_משכנתא , https://main.knesset.gov.il/News/PressReleases/Pages/press14062022K.aspx

**5. Dated quotes stay fixtures, not presets.**
The four presets are shared by the calculator, the compare page and an article written around `basket1..4`; turning 36 dated bank offers into presets would make the selector a price list that goes stale and break that one-to-one mapping.
Decision: keep them in `tests/unit/exampleMixes.test.ts`. If they should be visible, add a separate "load a sample quote" action labeled with bank and date, not a fifth preset. Not built in this pass.

**6. Projected total: a scenario, not the official ריבית כוללת חזויה.**
The Bank of Israel requires every אישור עקרוני to show the IRR (ריבית כוללת חזויה), the projected total payments, the first payment and the highest expected payment. The IRR uses the Bank of Israel's CPI and interest-rate forecasts for the reporting month, not a fixed stress path; the app's forecast panel is a +1pp stress scenario.
Decision: keep the constant-rate total, show the +1/-1 totals labeled תרחיש, and add the highest expected payment figure the sheets print (row 9). Only use the ריבית כוללת חזויה label if the BoI forecast series is ingested, which is a separate data dependency.
Sources: https://www.boi.org.il/information/bank-paymnts/financial-education/competition-in-mortgages , https://www.boi.org.il/information/bank-paymnts/financial-education/campaigns/boi-equator/mortgage , https://www.bizportal.co.il/realestates/news/article/20038356

**7. Prime: bank-specific basis, nominal/12 stays the default.**
Arithmetic on the quotes separates the banks:
- Leumi 666,000/120 at 3.850% gives 6,695.55 at nominal/12, exactly the sheet; Hapoalim and every other Leumi mix imply the printed nominal within 0.001pp.
- Discount 354,999/264 at 3.95% gives 2,014.61 at nominal/12, exactly the sheet.
- Mizrahi's six prime tracks imply 0.074-0.082pp above the printed nominal, which is the nominal-to-effective gap (4.25% nominal is 4.3338% matched): its payments are the matched rate divided by 12. For example 250,000/240 at 4.25% gives 1,558.91 on the sheet, 1,548.09 at nominal/12, and 1,559.28 at matched/12.
- Mercantile's apparent residual was a transcription mix-up, not a bank basis: the first pass compared its printed matched rate (4.07%) as if it were nominal. With the printed nominal rates (3.99/4.65/4.00 on 09.21.33 and 4.71/4.33/4.00/2.60 on 14.01.30), the first three payments on each sheet match nominal/12 within 0.01 shekel. The 50,000 subsidized track on 14.01.30 is 0.36 shekel above nominal/12 because 2.60% is rounded (the implied rate is about 2.615%). No rate-table error remains.
Decision: keep nominal/12 as the engine default (it is the standard and matches three of the four banks), document the Mizrahi convention in the field help, and add a per-track bank-pricing-basis flag only if reproducing a specific bank quote becomes a requirement. A matched-to-nominal helper is still worth adding, because Discount prints both figures and users may copy the matched one.
Sources: the quote images in `examples/`.

**Still genuinely open**
- Resolved 2026-11-07: Mercantile's prime "residual" was the matched rate read as nominal; the printed nominal rates reproduce the sheet (see item 7 above).
- Whether to ingest the Bank of Israel forecast series to show the official IRR.
- Sample-quote loading is implemented; validate displayed sample dates and bank-specific rate precision before treating it as exact quote reproduction.

### Follow-up workspace audit (2026-11-07)

The working tree contains expanded reset options (12/18/24/30/36/48/60/84/120), opening-fee state and upfront-total wiring, shared per-track grace controls, and a separate five-quote sample loader. This is ahead of the handoff summary; these changes must not be treated as newly verified based on the earlier passing checks.

Validation attempted in this session: npm run typecheck, npm run lint, npm test, npm run build. All four stopped before executing their checks with Node EPERM on lstat C:\Users\anato. Current sandbox permissions do not permit escalation. Browser, responsive, RTL/LTR, and theme verification of these follow-ups remains pending.

Retained assumptions: nominal annual rate divided by 12; opening fee contributes to upfront cash only; dated quotes remain distinct from recommended presets. Retained discrepancies: Mizrahi prime convention is not applied globally; Mercantile nominal/matched confusion is resolved; the subsidized Mercantile track retains the documented 0.36 ILS rounding residual. Unreadable source values remain unclear.

Open work: verify the current follow-up implementation and regression coverage in an environment where Node can start; confirm mobile/tablet/desktop, both directions and themes. BoI forecast ingestion remains deferred. The .joint-stat-row owner decision remains open.


### Opening-fee correction (2026-11-07)

Removed the calculator and compare opening-fee inputs at user request, replacing them with a localized informational note explicitly excluding the fee from displayed totals. Existing saved fee fields remain compatible but no longer contribute to calculator/compare totals. Root cause of the displayed undefined value: CalculatorPage referenced fee properties absent from its local store binding. Updated upfront-total regression expectations and made legacy comparison inputs compatible.

Validation: typecheck and lint passed using Node symlink-preservation flags. Unit tests could not start because esbuild cannot traverse the restricted parent directory; production build still fails with EPERM on C:\Users\anato. Full financial audit and responsive/browser validation are not complete.

### Calculation code review (2026-11-07)

Confirmed and fixed: equal-principal amortization after full deferral used original principal, leaving capitalized interest outstanding at maturity. A 120,000 ILS, 12%, 12-month loan with six deferred months left 7,382.418072 ILS unpaid. Repayment now divides remaining balance by remaining periods; first amortizing principal is 21,230.403012 ILS and final balance is zero. Added unit regressions for 0/6/12 grace months and rejected non-finite/fractional-month terms.

Direct execution of the actual TypeScript engine via the installed TypeScript transpiler passed 12 combinations of grace length, amortization method and indexation, checking final balance and paid = principal + interest + indexation. Independent payment checks: 334,000 at 4.55% over 120 months = 3,469.578628; 395,001 at 4.55% over 240 months = 2,509.644880; 120,000 at zero interest over 120 months = 1,000. Purchase tax checks: 1,978,745 = zero; 2,000,000 = 743.925 before display rounding.

Official data checked: https://www.gov.il/he/service/real_eatate_taxsimulator and https://www.gov.il/BlobFolder/policy/inst-01-2026/he/realestate_inst-01-2026.pdf confirm the single-home brackets; additional-home temporary rates expire 31 December 2026 and need revalidation then. https://www.boi.org.il/information/bank-paymnts/financial-education/competition-in-mortgages/ confirms purchase LTV caps 75/70/50. This is a targeted review, not certification of every financial output. Sample loader rounds converted Mizrahi rates to two decimals, so loaded samples may differ from fixtures using full precision; needs further review alongside sample dates and forecast assumptions.


### Cleanup and release review (2026-11-07)

Removed obsolete opening-fee store fields, setters, serialization, compare wiring and unreachable fee breakdown code. Retained the optional server schema field solely to accept existing payloads; it is ignored by calculations. The summary note is the only opening-fee UI.

Source images retained locally, excluded from this commit: the review is not finished enough to delete evidence. Remaining work is to reconcile Mizrahi matched-rate rounding versus fixture tolerances, verify sample dates against printed dates rather than filenames, and add browser coverage for sample loading and grace controls. Do not infer official bank forecast totals from constant-rate schedules. No changes to .joint-stat-row.


### Permission recovery and final checks (2026-11-07)

After enabling full access, typecheck, lint, all 76 test files (1,115 tests), and the production build passed. Removed the unused opening-fee math parameter and constant as well; all 270 affected amortization, transaction-cost and comparison tests passed again. Prior permission-blocker entries above are historical, not current blockers. Source images remain local pending the documented sample-date and Mizrahi precision checks.

Browser verification: 52 of 55 targeted checks passed initially. Three layout assertions incorrectly measured controls in collapsed grace disclosures; updated the existing layout helper to check visible controls and chevrons. All three passed on rerun across Hebrew/English and phone/tablet/desktop widths. Theme suite passed. This does not replace dedicated interaction coverage for opening the grace disclosure or loading sample quotes.

## Shop overhaul (started 2026-12-05)

This section tracks the shop-overhaul brief separately from the mortgage steps. It follows the same rules: verify before ticking, do not build a proposed phase before the owner approves it.

### Phase 0: UI fixes - complete 2026-12-05

- [x] **Card price edge.** `ProductCard.tsx`: the text block carries `px-2`, so the name, meta and price line up with the photo's rounded corners instead of the card border. The price `data-testid` is unchanged.
- [x] **Header strip removed.** `ShopHeader.tsx` is deleted. The shop pages no longer render a bordered strip under the navbar; the bag drawer moved to the navbar (below).
- [x] **"כל העיצובים" link.** It is now a small breadcrumb-style link above the heading on the theme, bag and wishlist pages. The catalogue page drops it because its own heading is the collection; the product page already has the back button plus a breadcrumb.
- [x] **Wishlist and bag in the navbar.** `ShopNavActions.tsx` renders inside `.nav-bar-controls` beside the account avatar. The wishlist is a red heart (outline empty, filled with items, count badge kept); the bag uses `text-ink` and keeps the `bg-ink text-surface-card` badge. The drawer stays mounted there and still opens on `shop:open-bag`. Server pricing reaches the drawer through the new `pricingStore.ts`, published by `ShopCatalogProvider` (all shop pages now pass it their pricing). The controls render on `/shop` and `/shop/*` only; making them site-wide is one condition in `Navbar.tsx`.
- [x] **Hero.** Interpretation: one composed tinted panel (`bg-surface-soft`, rounded, hairline border) holding the "תלבשו את השוק." copy and the featured shirt; at `md` the photo tucks slightly under the copy column. Test ids `shop-hero` and `shop-hero-cta` are unchanged. Easy to reverse: the two blocks are still separate children of one panel.
- [x] **Bigger cards.** Grid is 2 columns on phones and 3 from `lg`; name and price `text-base`, meta `text-sm`. Stretched link and keyboard behaviour untouched.
- [x] **Tile background.** `.shop-tile-surface` is a very light warm gradient with a `border-line` hairline, light in both themes because the shirt photos are transparent. Applied to the card tile, the product gallery frame and its thumbnails.
- [x] **Featured shirt.** Logic unchanged, and now documented here: `ShopCatalogue` takes the first design with `featured: true`, else the first in catalogue order; in code that is `stonks-only-go-up`. The admin form already clears `featured` on every other product when one is ticked. No UI change was made to the admin form.
- Tests: `npm run typecheck` and `npm run lint` pass; `npx playwright test e2e/tests/ui/shop.spec.ts --project=ui-chromium` passed 21/21 after a production build. The catalogue hero, grid, product page and bag page were viewed at 360, 768 and 1440 in Hebrew and English, light and dark, with no horizontal overflow.

### Phase 0b: storefront palette - complete 2026-12-05

- Research notes for Redbubble, Threadless, Bonobos, Everlane, Cotton Bureau and Uniqlo are in `docs/SHOP-DESIGN-NOTES.md`, each with its source URL and an explicit "not verifiable" note where a site blocked scraping or did not expose a value.
- The palette lives in `src/styles/globals.css` under `.shop-scope` and `:root[data-theme='dark'] .shop-scope`: warm page, white/dark card, soft panel, light tile gradient, hairline, accent, sale red and star amber. It re-points `--surface-page`, `--surface-card`, `--surface-soft`, `--line-soft`, `--line-strong` and `--hairline` inside the scope only. The shop pages and the bag drawer carry `shop-scope`; the footer, strips and hero overlays do not.
- WCAG AA checks are recorded in the notes (all text pairs pass; the star amber passes the 3:1 graphics threshold).
- The accent is used on the design badges; sale and star tokens are defined but unused until Phases 1 and 2.

### Storefront polish and image normalization - 2026-12-06

- The wishlist and bag controls now render in the navbar on every page. On shop routes the bag opens the animated drawer; elsewhere it links to `/shop/bag`, where pricing is available. The red count badges no longer carry a ring.
- The hero rotates through three designs every 10 seconds with a crossfade, front and back visible together. English mirrors the Hebrew shirt rotation, and reduced-motion users get a still hero.
- `ProductCard` shows the resolved percent-off chip next to the sale price, using the same `percentOff` value as the product page.
- All 150 product PNGs were trimmed to their opaque shirt bounds and re-padded to square canvases, with the shirt centered. The cards render a fixed image height, so portrait, square-ish and landscape photos now read at one size. The shop page, filter panel, card tiles, product gallery frame and bag thumbnails share the updated palette and stronger hairlines.
- Checks: `npx vitest run tests/unit/shop*.test.ts` passed 36 files / 320 tests; `npm run typecheck` and `npm run lint` pass.

### Phase 1: order model v2 - PARTIAL (pricing/sales and discount codes shipped 2026-12-05)

The owner's `continue` was taken as approval of this shape with the defaults below. The pricing/sales, discount-code, address/shipping, guest-order claiming and database-wishlist slices are implemented; only PayPal sandbox verification remains open. The proposal below is the agreed shape.

**Pricing and sales**

- Prices are stored as integer agorot, not floating ILS: `priceAgorot` (optional per-product override) and `salePriceAgorot` plus `saleEndsAt` (both optional). The env value `SHOP_PRODUCT_PRICE_ILS` remains the fallback base price, so existing designs and old orders keep working without a migration. `discountPercent` is not stored: the percent-off chip is computed from the two prices, so there is one source of truth.
- **Implemented 2026-12-05:** `shop_products` now carries optional `priceAgorot`, `salePriceAgorot` and `saleEndsAt`. `src/features/shop/pricing.ts` resolves the display and charged price in integer agorot; a sale applies only while it is genuinely below the base price and before its end date. The catalogue attaches `unitPrice`, `compareAtPrice` and `percentOff` to each design for display. The order endpoint prices every line from the catalogue's own resolved price, stores `unitPrice` and `compareAtPrice` per line plus `subtotal`, and recomputes the total; a line without a price closes checkout with 503 instead of guessing. `shopOrderTotal` now takes the priced lines and rounds once in agorot. The admin product form has base price, sale price and sale-end fields with server validation (the sale must be below the product or env base). Cards and the product page show the struck base price, the sale price and a percent-off chip with visually hidden "was/now" labels in both languages.
- Tests: `shopPricing.test.ts` (12: fallback, override, active/expired/invalid sale, percent, money parsing, sale dates), `shopOrder.test.ts` (19: per-line prices, mixed sale/full, rounding, invalid carts), full suite 127 files / 1,592 tests; typecheck and lint pass; production build and `shop.spec.ts` 21/21 pass. The sale UI itself was not viewed with a live sale because the local catalogue has none; the non-sale path was browser-tested and the resolver is unit-tested.
- Effective price per line = `salePriceAgorot` when the sale is set and `saleEndsAt` is in the future, else `priceAgorot`, else the env base. The server computes it from `productId`, `size` and `quantity`; the browser still sends only those plus a code string.
- `shopOrderTotal()` becomes a per-line sum with one final rounding step. A line stores the charged unit price and the original unit price, so a receipt can show "was / now" without re-reading the product, which may have changed. Old order lines without these fields are read as their stored `unitPrice`.
- Struck prices get visually hidden "was" / "now" labels in both languages.

**Phase 1 slices and status**

- [x] Discount codes, preview endpoint and admin screens.
- [x] PayPal `amount.breakdown` (unit-tested; sandbox verification still outstanding).
- [x] Checkout address step, `SET_PROVIDED_ADDRESS`, `shop_addresses` and the profile address book. Verified 2026-12-06 in code and by the shop unit suite: addresses are loaded from `shop_addresses` scoped to the session user for the bag and profile, and PayPal receives `SET_PROVIDED_ADDRESS`.
- [x] Guest email requirement, `userId` ownership and verified guest-order claiming. Verified 2026-12-06: `/api/shop/orders/claim` runs after sign-in, and `shopOrderClaim.test.ts` passes.
- [x] `shop_wishlists` with the login merge. Verified 2026-12-06: the wishlist repo and merge route are covered by `shopWishlistRepo.test.ts`, and the navbar merges the browser list once the session lands.
- [ ] PayPal sandbox verification with `npm run paypal:doctor` against a real sandbox app.

**Discount codes**

- **Implemented 2026-12-05:** `src/features/shop/discount.ts` holds the pure rules: normalize/validate a code, parse admin values and dates, check active dates and minimum spend, and apply percent/fixed/free-shipping in integer agorot. A percent is rounded once and capped at the subtotal, a fixed amount is capped at the subtotal, free shipping waives only shipping, and no result can go negative. One code per order; it applies after sale prices and the browser never supplies an amount.
- `src/server/shop/discounts.ts` stores `shop_discount_codes`, `shop_discount_redemptions` and one counter row per code/user. The total cap is a single `findOneAndUpdate` guarded by `$expr`, so simultaneous orders cannot cross `maxRedemptions`; the per-user cap uses a unique `(codeId, userId)` counter. Reserving is idempotent per order id, releases give the counters back once, and a released row is reopened when a capture re-takes an expired hold. If the code cannot be re-taken, capture is refused with `discount_unavailable` rather than charging an unearned discount.
- The order endpoint evaluates and reserves the code against its own catalogue subtotal, sends PayPal the discounted total plus `amount.breakdown`, and stores `subtotal`, `discount` (`code`, `kind`, `amount`, `codeId`), the charged shipping and the total. `POST /api/shop/discount/preview` returns the same recomputed figures for the bag; it is rate-limited per IP and per signed-in user, reserves nothing, and is not trusted by the order.
- The bag and drawer share a code field and preview; a code is stored in the cart store, normalized uppercase, and cleared when the last line leaves the bag. Admin screens at `/admin/discounts` and `/en/admin/discounts` create, pause, resume and show usage; every action re-checks the admin session and validates all fields server-side. Receipts now show a discount row with the code.
- Original design notes (implemented above):
- Tests: `shopDiscount.test.ts` (16: normalization, percent/fixed/free-shipping math, rounding, floors, dates, minimum-spend boundary, admin parsing), `shopDiscounts.test.ts` (9: idempotent reserve, total cap, concurrent last-slot race, per-user limit and concurrent first uses, release/reopen, pause, expired code), `shopPaypal.test.ts` breakdown shape, `shopReceipt.test.ts` discount row, and the new browser test applying a code and removing it at 360px. Full suite 129 files / 1,620 tests, typecheck and lint pass, production build passes, `shop.spec.ts` 22/22 passes. The bag was visually checked in Hebrew RTL light and dark at 360px and desktop; the admin discounts page was built and typechecked but was not opened in a browser because it needs an admin session.

- `shop_discount_codes`: `code` (uppercase, unique), `type` (`percent` | `fixed` | `free_shipping`), `value` (percent points or agorot), `minSubtotalAgorot`, `startsAt`, `endsAt`, `maxRedemptions`, `perUserLimit`, `active`, `createdAt`, `createdBy`.
- `shop_discount_redemptions`: `codeId`, `orderId`, `userId` (nullable), `reservedAt`, `releasedAt`. A redemption is reserved atomically when the order is created (`findOneAndUpdate` with a count guard), so two simultaneous orders cannot cross `maxRedemptions`. An expired or cancelled hold releases it through the same sweep that already releases stock holds.
- Default rules: one code per order; it applies to the subtotal after sale prices; the total never goes negative; a `free_shipping` code only waives shipping. These are the defaults, not a claim the owner has confirmed them.
- A lightweight `POST /api/shop/discount/preview` returns the recomputed total for the bag UI; creation revalidates everything. Both are rate-limited per IP and per signed-in user.
- PayPal receives `amount.breakdown` (`item_total`, `shipping`, `discount`) so its total matches ours. Sandbox verification with `npm run paypal:doctor` flow only.
- Admin screens under the existing admin area: create, pause and view usage.

**Address and shipping**

- A checkout step before PayPal: full name, phone, street, apartment/notes, city, postal code, country. Zod on the server. Country list is config, default Israel only.
- The address is sent to PayPal with `shipping_preference: 'SET_PROVIDED_ADDRESS'` and stored on the order at creation, not only after payment.
- Shipping is computed server-side from config; the first version is the existing flat rate plus an optional free-shipping threshold, structured so a per-country or per-method table fits later. The bag shows the same figure before the buyer commits.
- `shop_addresses` for signed-in users (`userId`, `label`, fields, `isDefault`), every query scoped by `session.user.id`, with edit and delete on the profile. Guests must supply an email at checkout.
- `userId` is attached whenever the buyer is signed in. A "claim guest orders" step links past orders only on a verified email match.

**Wishlist in the database**

- `shop_wishlists` keyed by user; on login the localStorage list merges once, following `pendingSave.ts` and the `/api/mixes` shape.

**Indexes**

- Done: unique `shop_discount_codes.code`; unique `shop_discount_redemptions.orderId`; `(codeId, userId)` on redemptions; unique `(codeId, userId)` on the user counters. Pending: `shop_addresses (userId, isDefault)`; unique `shop_wishlists.productSlug` inside each user document (or `(userId, productSlug)` if kept as rows); `shop_orders.userId`. Every reader tolerates absent fields; old orders are never rewritten.

**Tests planned**

- One line, several lines, mixed sale and full price, percent rounding, free-shipping threshold, zero and maximum quantity, discount floor, code limits and the atomic redemption race. Address validation and PayPal breakdown shape. Guest-versus-signed-in order ownership.

**Open questions for the owner (not guessed)**

1. Israel-only shipping for now?
2. May a discount code stack on a sale price (the default above says yes, applied after the sale), and should codes ever stack with each other?
3. Should any product be able to override the env base price, or is per-product sale price enough?
4. Is the current 129 ILS price and 25 ILS shipping still the real figure before the pricing model is rewritten around them?

### Phase 2: verified buyer ratings and buyer-only comments - IMPLEMENTED (2026-12-06)

**Status:** implemented. The five product decisions below are recorded and live. Populated reads were verified 2026-12-08 (see "Verification 2026-12-08" below); the write/edit flow and a real PayPal-paid order are still open.

**Goal:** a signed-in buyer can rate a design from 1 to 5 stars and leave an optional short comment only after a paid order that contains that design. Product cards and product pages show the aggregate, and an admin can hide or delete a review. There are no public comment threads, no replies and no photos in v1.

**Why this needs approval:** ratings become public product data and depend on the paid-order model. The shape below chooses eligibility, moderation timing, refund handling and account-deletion behavior. Those are product decisions, not implementation details.

**Eligibility**

- Signed-in accounts only. Guest orders become reviewable only after `/api/shop/orders/claim` attaches them to a verified account.
- An order qualifies when its `status` is `paid`, its `userId` is the session user, and its `items[]` contains the product id. The purchase date and order reference are copied onto the review as a verified-purchase record.
- One review per buyer per product. The buyer may edit or delete their own review later; editing changes the text and keeps the rating, or updates both.
- A fully refunded order is NOT eligible, and a review attached to it is hidden when the refund is recorded. A buyer who got their money back did not keep the product, so their rating must not keep moving the public average.
- A product that is archived later keeps its reviews in the database but stops showing them on the storefront. They are not deleted.

**Data model: `shop_reviews`**

- `productId` (slug, validated against the catalogue), `userId`, `orderReferenceId` (the order that proved the purchase), `rating` (integer 1-5), `title` (optional, max 80 characters), `body` (optional, max 600 characters, the same cap as article comments).
- `status`: `published` | `hidden` | `deleted`. A hidden review is excluded from public reads and aggregates but remains visible to admins. A deleted review is a soft delete, like an article comment.
- `userName` and `userImage` are snapshots taken when the review is written, so a later rename does not rewrite old reviews. No email address, order total or shipping data is stored on the review.
- `createdAt`, `updatedAt`, `editedAt`, `hiddenAt`, `hiddenBy`, `hiddenReason`. The hidden fields are admin-only.
- Indexes: unique `(productId, userId)` so one buyer cannot post twice; `(productId, status, createdAt: -1)` for the public list; `(userId, createdAt: -1)` for the buyer's own reviews; `(orderReferenceId)` for refund-time cleanup.

**Aggregates**

- The average, count and 1-5 star distribution are computed at read time from `published` reviews. The catalogue attaches a summary to each design with one grouped aggregation for the designs being listed; the product page reads the same summary for one product.
- Cards show a small star row with the average and count only when at least one review exists, so zero-review cards keep their current layout.
- No denormalized rating fields on `shop_products` in v1. That avoids drift between the review rows and the product document; if the grouped read is measured as slow later, a cached summary can be added without changing the API shape.

**API and server rules**

- `GET /api/shop/products/[slug]/reviews`: published reviews, newest first, plus the aggregate and, for a signed-in caller, their own review and whether they are eligible. `no-store`; no email or order data is returned.
- `POST /api/shop/products/[slug]/reviews`: creates the caller's review. The server re-checks the session, that the product exists, the paid-order eligibility, that no review already exists, the rating bounds, the text lengths and the moderation filter. It never accepts a userId, order id or aggregate from the client.
- `PATCH /api/shop/reviews/[id]` and `DELETE /api/shop/reviews/[id]`: the caller's own review only. Edits are re-moderated. Missing, someone else's and already-deleted reviews all answer 404, matching the comment routes.
- Admin actions live under `/admin/reviews` and `/en/admin/reviews`, follow the existing `requireAdminSession` pattern, and revalidate both locale pages. They can hide, unhide and soft-delete a review. No public route can hide or delete anything.
- Both write routes use the existing `consumeRateLimit` helper with a reviews-specific bucket. The moderation check reuses `checkText` from `src/lib/moderation.ts`, server-side, exactly like article comments.

**Storefront UI**

- Product page: star summary near the title, and a reviews section below the details with the distribution, newest-first list and a "Write a review" action. The action renders only when the viewer is eligible; signed-out visitors see a sign-in hint, and signed-in non-buyers see a short "only verified buyers can review" note.
- Product card: a compact star row and count under the existing design meta. No stars when there are no reviews.
- Review form: a keyboard-operable 1-5 star radio group with visible labels, optional title and comment, a character counter, and submit/cancel. Own reviews can be edited and deleted from the product page.
- The average is shown as one decimal and the count as a localized number. Distribution bars have a text equivalent, not colour alone.
- All strings go through `react-i18next` with keys added to every language file. The layout is checked at 360, 768 and 1440 in Hebrew RTL and English LTR, light and dark theme, with no horizontal overflow.

**Moderation and admin**

- v1 publishes a review immediately after the server-side text filter, matching article comments, and lets an admin hide it afterward. Pre-approval would delay every legitimate review and add an inbox the shop does not have yet; the buyer-only eligibility already removes most low-quality submissions.
- The admin page lists newest first with a status filter, the product, the rating, the buyer name and the review text. A hidden or deleted review is never shown on the storefront.
- No report button, helpful votes, replies or photo uploads in v1. Photo reviews need storage, image moderation and a retention rule, so they belong in a later phase.

**Security and privacy notes**

- Eligibility is decided entirely on the server from the session user id and a paid order. A disabled button or hidden form is not access control.
- The unique index is the final guard against a double review under a race; the route also checks first so the buyer gets a clear answer.
- Public reads expose only the display name and avatar snapshot, rating, text, dates and verified-purchase badge. No email, order reference, total or address is public.
- Review text is rendered as text, never HTML. Logs carry review ids and error codes, never review text or buyer data.
- Account deletion keeps reviews under the name they were posted with and marks them as coming from a deleted account, the same product decision already used for article comments. Removing them would let a seller erase honest product history by deleting an account, and the reviews contain no address or order data.

**Tests added**

- Pure: rating bounds, eligibility from paid, unpaid, refunded, guest and other-user orders, aggregate average/count/distribution, moderation text.
- Repo: one-review rule, delete-then-resubmit, owner-only edit, hide/unhide/soft delete, hidden excluded from public reads and aggregates, refund hiding and idempotence, grouped summaries across products.
- Routes: signed-out, not-a-buyer, duplicate, malformed rating/text, moderation block, rate limit, another user's review, no-store reads and archived products.
- Visual: empty state checked at 1440 and 390 in Hebrew, and at 1440 in English dark mode. Populated reviews and the admin list were checked 2026-12-08 (below). The write/edit flow still needs a browser pass from a real eligible buyer.

**Verification 2026-12-08 (dev database only):** a paid order for the seeded client account and three reviews on `stonks-only-go-up` (5 and 4 published, one hidden) were seeded into the local dev database, then removed afterwards; no production data was touched and no real payment was involved. Product page: the summary read `4.5 (2)` with the star row and `ratingValue` text, exactly two reviews were listed, the hidden review did not appear, and there was no horizontal overflow at 1440. The English page listed the same two reviews with the English body. At 360px in dark mode the summary and reviews rendered with no overflow. The catalogue card row appeared on the page that lists that design (`4.5 (2)` plus the visually hidden rating label), and page 1 correctly showed no stars because that design is on page 4. `/admin/reviews` after signing in as the seeded admin listed both the published and the hidden review. No console errors on any page. Not covered: submitting, editing or deleting a review, and a real PayPal-paid order.

**Rollout**

1. Done: collection and indexes created on first use; no migration is needed.
2. Done: server rules, routes and admin moderation.
3. Done: product-page summary and reviews section, then compact card stars.
4. Still to verify: seed a review only in development with a real paid test order; never seed production.

**Out of scope for v1**

- Photo reviews, video, helpful votes, replies, review Q&A, reviewer badges, imported reviews, anonymous star-only ratings, incentive or coupon-for-review mechanics, and any AI moderation beyond the existing `checkText` filter.

**Decisions recorded 2026-12-06**

1. A fully refunded order loses eligibility, and an existing review attached to it is hidden. The public average should reflect products buyers kept.
2. Reviews publish immediately after the server-side text filter. Admins can hide or soft-delete afterward; no pre-approval queue in v1.
3. Account deletion keeps reviews as deleted-account reviews. The product history stays honest without keeping addresses or order data public.
4. The title stays optional. It helps scanning without forcing every buyer to write one.
5. Reviewers are shown by their account-name snapshot, matching article comments. No anonymous or first-name-only variant in v1.

### Phases 3 to 5

Phase 3 (product questions and the admin inbox) is implemented (2026-12-25) using the proposed defaults; see the implementation record at the end of this file. Phase 4 (marketing consent) is implemented (2026-12-25) using the proposed defaults; see the implementation record at the end of this file. Phase 5 (profile/hardening pass) is implemented (2026-12-26) using the proposed defaults; see the implementation record at the end of this file. The signed-in e2e session fixture now exists, so the signed-in browser verification noted in the earlier statuses can run where the guarded `_e2e` database and no-mail sign-up are available.

### Phase 3: product questions and admin inbox (implemented 2026-12-25)

**Status:** implemented 2026-12-25 after the owner said to continue, using the proposed defaults for all six decisions: any signed-in account can ask, one open question per account and product, editing clears an existing answer, a hidden question stays visible to its own author with a hidden marker, support tickets stay out of the inbox, and the inbox shows the four planned counts. The design follows the existing shop patterns: strict Zod input schemas, server-derived session actors, `checkText` moderation, `consumeRateLimit`, `requireAdminSession` in every admin action, audit records with ids and status only, Hebrew and English i18n keys, theme roles and logical CSS. The original questions are kept at the end as the decision record.

**Goal (smallest useful v1):** a signed-in shopper can ask a question on a product page; the storefront shows published questions and one clearly labelled store reply; an admin answers, hides or deletes questions from a dedicated `/admin/questions` page; and a small `/admin/inbox` page shows the shop work waiting for the admin, each count linking to the page where it is handled. No direct messages, no buyer-to-buyer replies, no photos and no question email notifications in v1.

#### Data model: `shop_product_questions`

One document per question:

- `productId` (slug, must exist in the catalogue; an archived product keeps its rows but the storefront stops showing them, the same rule as reviews).
- `userId` (question author, from the session), `userName`, `userImage` (snapshots taken at write time, so a later rename does not rewrite old questions).
- `body` (1-600 characters, rendered as text).
- `status`: `published` | `hidden` | `deleted`; a missing or unknown stored value is read as `hidden`.
- `open` (boolean, true only while `published` and unanswered), so the one-open-question rule is backed by a unique partial index on `(userId, productId)` where `open: true`.
- `answer`: null or `{ body (1-1000 characters), answeredBy, answeredAt, editedAt }`. v1 stores one store reply per question; editing it replaces the text and stamps `editedAt`. No reply history.
- `createdAt`, `updatedAt`, `editedAt`, `hiddenAt`, `hiddenBy`, `hiddenReason`, `deletedAt`.
- Indexes: `(productId, status, createdAt: -1)` for the public list, the partial unique `(userId, productId)` for the open-question rule, `(status, createdAt: -1)` for the admin list. No email, order reference, address or IP is stored on the row.

No votes and no photos in v1.

#### Rules

- Asking: the server re-checks the session, the product, the chosen eligibility (open question 1), the body length and `checkText`, and stores the name snapshot from the account.
- One open question per account per product by default. Once the question is answered, hidden or deleted, the account can ask again.
- Editing and deleting: the author can edit or soft-delete their own question while it is published. Editing re-runs `checkText` and clears an existing answer, because that answer replied to the old text (open question 3). A hidden question shown to its own author carries a hidden marker, matching the review flow (open question 4).
- Answering: admins only, through `/admin/questions`. The answer passes `checkText`. An admin can answer once, edit the answer, hide or unhide the question and soft-delete it.
- Missing, malformed and foreign ids answer 404 for edit and delete, so ids cannot be probed.
- Account deletion keeps the question and its answer under the posted name, marked as coming from a deleted account, the same product decision already used for reviews and article comments. The row holds no order or contact data.

#### Public product page

- A questions section below the reviews: published questions newest first, capped at 50, each with the asker name, date, question text and, when answered, a visually distinct "Store reply" block with its date. The label makes clear the reply is from the store, not from another buyer.
- A compact form for eligible signed-in users (question text, counter, submit); signed-out visitors see a short sign-in hint and ineligible accounts see the reason, matching the review section.
- Server-rendered text, never HTML. All strings go through i18next with keys under `shop.questions` and `shop.admin.questions` in `he.ts` and `en.ts`; theme tokens and logical CSS; checked at 360px, RTL/LTR, light and dark.

#### Admin questions page

- `/admin/questions` and `/en/admin/questions` use `AdminShell` with a new `questions` nav entry: status tabs with counts, product filter, search, pagination and a card layout like the reviews page. Each card shows the product, asker snapshot, date, question, existing answer and the answer form, plus hide/unhide and a confirmed delete.
- Every action is a server action in `src/server/shop/adminActions.ts` that re-checks `requireAdminSession`, validates strictly and revalidates both admin pages.
- Audit actions `shop.question.answer`, `shop.question.hide`, `shop.question.unhide` and `shop.question.delete` record ids, status and flags only. Question text, answer text and buyer name are never written to the audit log or application logs.

#### Admin inbox

A small `/admin/inbox` and `/en/admin/inbox` landing page inside `AdminShell` with counts that reconcile to the same queries the target pages use, each a link:

1. Unanswered published questions.
2. Paid orders still unfulfilled more than 24 hours after payment (the existing urgency threshold).
3. Cancellation notices on paid orders that are not fully refunded.
4. Paid orders whose buyer receipt was never accepted (already surfaced on the orders page).

The inbox stores no state of its own: no read flags, no assignment and no messages. It is the single operator's to-do view, not a second inbox. Support tickets stay out of it by default because they carry shared-case snapshots (open question 5).

#### Routes, limits and deletion

- `GET /api/shop/products/[slug]/questions`: published questions plus the caller's own state when signed in, `no-store`.
- `POST /api/shop/products/[slug]/questions`: create; per-account bucket (5/hour) plus the existing IP bucket.
- `PATCH /api/shop/questions/[id]` and `DELETE /api/shop/questions/[id]`: author only.
- Admin answer, hide, unhide and delete are server actions, matching review moderation, not public routes.
- `docs/SECURITY.md` gets a `shop_product_questions` row (owner key, public fields, no contact data, deletion rules) when implemented.

#### Tests planned

- Pure: body and answer length bounds, status transitions, the open-question helper, inbox count grouping and the 24-hour boundary, moderation pass-through.
- Repo: create and list, one-open rule under a race, author edit (clears the answer) and delete, admin answer and edit, hide/unhide/soft delete, hidden excluded from public reads, archived product hidden from the storefront, deleted-account marker, `no-store` reads.
- Routes: signed-out 401, ineligible refusal, invalid and oversized body, moderation block, rate limit, 404 on foreign and malformed ids.
- Admin actions: non-admin refusal, validation, audit metadata never includes question or answer text; inbox counts reconcile with source queries.
- i18n parity and a browser check at 360px in Hebrew RTL and English LTR, light and dark (needs a signed-in admin session; the e2e fixture gap is already recorded).

#### Owner decisions (not guessed)

1. Who can ask: any signed-in account (default), or only verified buyers with a paid, unrefunded order on that product (matching reviews)?
2. One open question per account per product (default), or no limit?
3. When the author edits a question after an admin answer, should the answer be cleared (default, because it replied to different text) or kept with an edited marker?
4. Should a hidden question stay visible to its own author as hidden (default, matching own reviews), or disappear?
5. Should the admin inbox include customer support tickets? Default no, because they carry shared-case snapshots and are already emailed to the contact inbox.
6. Is the four-count inbox list above the v1 set, or is a different list wanted?

### Phase 4: marketing consent (implemented 2026-12-25)

**Status:** implemented 2026-12-25 after the owner said to continue, using the proposed defaults: the marketing list starts empty with no invitation to existing subscribers, the opt-in is a separate unchecked box with its own email field inside the price-alert card, consent is managed only by the shop form and token links (no account binding), `/admin/subscribers` has two tabs for price alerts and marketing, purchases never imply marketing consent, account deletion keeps the consent rows as proof of consent or refusal, and the draft bilingual copy labels every marketing send as an advertisement subject to lawyer review before real sends. The proposal and decisions are kept below as the design record.

**Goal (smallest useful v1):** collect explicit, purpose-specific, double opt-in consent for shop offers and news; store it separately from alerts, orders, financial records and CRM; send a marketing email only to addresses with active marketing consent; and let a recipient withdraw at any time with one click. No customer segmentation, no personalization, no import of existing addresses and no automatic enrolment in v1.

**What exists today (verified 2026-12-25):**

- `shop_price_subscribers` (`src/server/shop/priceAlerts.ts`) stores one row per normalized email with double opt-in (`pending`, `active`, `unsubscribed`), server-stamped `consentAt`, `confirmedAt`, a 7-day confirm token, a stable unsubscribe token and locale. The shop price-alert form (`POST /api/shop/price-alerts`), price-drop mails and stock-return mails (`src/server/shop/priceNotify.ts`) use it.
- The same confirmed rows feed the manual admin broadcast at `/admin/subscribers` (`src/server/shop/subscriberActions.ts`, `priceBroadcast.ts`, `AdminSubscribers.tsx`): admin-written subject and message, optional inline image, explicit confirmation checkbox, a 500-recipient run cap and audit action `shop.subscribers.broadcast` (counts only). The broadcast footer tells recipients they subscribed to price alerts.
- Separate alert flows already exist: `shop_stock_notifications` (back in stock, per design and size), `alert_preferences` (saved-offer expiry mail, default on), `rate_subscriptions`, `mortgage_reset_reminders` and `insurance_renewal_reminders`.
- Checkout stores the buyer email on the order; there is no marketing checkbox. Financial profiles, saved mixes, cases, surveys, referrals and orders are not used for shop mail.
- Gap: a confirmed price-alert address currently receives arbitrary admin messages with images, while the consent copy mentions only price and stock alerts. Under section 30A of the Communications Law (Telecommunications and Broadcasting), 5742-1982 (Israel's anti-spam rule), an advertising email needs the recipient's prior explicit written consent, must carry the word "advertisement" in the subject line and at the start of the message, must name the advertiser and contact details, and must offer a simple and free way to refuse. The section and these requirements were checked on 2026-12-25 in the Ministry of Communications spam FAQ (https://www.gov.il/en/pages/17052018_7) and in professional summaries from the same date. The current broadcast copy is not labelled as an advertisement, and the current consent is not marketing consent.

#### Data model: `shop_marketing_consents` (new collection)

One document per normalized email, not per account and not per order. A new collection is preferred over a flag on `shop_price_subscribers` because the two purposes must stay independent: a shopper can want price alerts without offers, withdrawing marketing must not stop price or stock alerts, and the architecture rule in this plan keeps marketing consent separately scoped from orders, financial records and advisor relationships.

- `email` (normalized lower-case address, unique).
- `status`: `pending`, `active` or `withdrawn`; a missing or unknown stored value is read as `withdrawn` (fail closed).
- `consentAt` (server time of the latest opt-in submission), `confirmedAt` (set when the confirmation link is opened), `withdrawnAt`.
- `locale`: `he` or `en` (copy only).
- `policyVersion`: the consent text version the recipient agreed to (for example `shop-marketing-v1`), so a later copy change stays traceable.
- `confirmToken` (unique, 7-day expiry, rotated on resubmission) and `unsubscribeToken` (unique, kept across re-submits so an old refusal link still works).
- `createdAt`, `updatedAt`.
- No account id, order reference, address, IP, user agent, browser id, purchase history or financial data. This matches the public alert rows already recorded in `docs/SECURITY.md`.
- Indexes: unique `email`, unique `confirmToken`, unique `unsubscribeToken`, and `(status, createdAt)`.
- Reuse `normalizeStockEmail`, `randomUUID` tokens, the 15-minute claim pattern and strict parsing from the existing shop alerts. No new dependency.

#### Rules

- Opt-in: public `POST /api/shop/marketing` with strict `{ email, locale, consent: true }`; reject unknown keys; rate limits of 5 per hour per IP and 3 per hour per normalized email; require `canSendMail()` (503 when off). A valid request always returns 202 so the endpoint cannot probe whether an address is subscribed. A pending or withdrawn row becomes pending with a fresh `consentAt`, a rotated confirm token and a new confirmation mail; an already active row stays active and receives no extra mail.
- Double opt-in: only `active` rows are ever mailed. `GET /api/shop/marketing/confirm?token=` moves `pending` to `active`, stamps `confirmedAt`, is idempotent and redirects to the shop with a localized status; the token is never echoed. `GET /api/shop/marketing/unsubscribe?token=` sets `withdrawn`, stamps `withdrawnAt` and is idempotent; a browser button may also `POST` a locally remembered token, matching the price-alert flow. A withdrawn row is kept as proof of refusal (email, timestamps, policy version) so a later send can exclude it.
- Marketing emails: every send includes the recipient's own unsubscribe link, the site name and contact details, and the word "advertisement" in the subject line and at the start of the body, as section 30A requires. Hebrew and English copy is drafted for this phase and must be reviewed by a lawyer before real sends, the same open status as the cancellation wording.
- No automatic enrolment and no importing: an account sign-up, a paid or guest order email, a saved mix, a financial profile, a CRM case or a survey never creates marketing consent. No CSV upload or purchased list in v1. No purchase-based selection, segmentation or personalization in v1; the list is a single flat list.
- Transactional alerts stay unchanged and are not marketing: price-drop and stock-return alerts, back-in-stock alerts, rate-change and mortgage-reset alerts, saved-offer expiry mail (account preference, default on) and insurance reminders keep their own consent and copy. Default: their recipients still need separate marketing consent; the narrow existing-customer exception in section 30A(c) is not relied on.
- Admin: `/admin/subscribers` gains a marketing section (or tabs "Price alerts" and "Marketing") with counts (`active`, `pending`, `withdrawn`), search/status filter and a broadcast form. The existing broadcast form is re-pointed to `shop_marketing_consents` active rows only, so price-alert consent is never used for offers; price-drop and stock-return mails stay on `shop_price_subscribers`. The confirmation checkbox must name the active marketing count; the server re-checks `requireAdminSession`, validation, `confirm=yes`, configured mail and a non-empty list; sends stay batched with a per-run broadcast key, claim/release and retry safety, and keep the optional inline image (attached, not a remote tracking pixel). Audit action `shop.marketing.broadcast` (or the existing `shop.subscribers.broadcast` kept for the marketing send) records sent and failed counts only; no address, subject or message text enters the audit log or application logs. No open or click tracking.
- UI: a separate, unchecked marketing checkbox on the shop (default under the existing price-alert card), with clear purpose copy and the site name and contact details next to it; never pre-ticked and never bundled into the price-alert checkbox. Status banner for confirmed, unsubscribed and invalid outcomes. The admin list and form use theme tokens, logical CSS and are checkable at 360px, RTL/LTR, light and dark.
- `docs/SECURITY.md`: add a `shop_marketing_consents` row (normalized email key, fields, not account-owned, withdrawal as the control, audit/log rules, consent text version). Account deletion: default keep the row like the other public alert rows, because it carries no account id and is the proof of consent or refusal; this is an owner decision below.

#### Routes and files planned

- `src/features/shop/marketingConsent.ts`: pure constants (statuses, bounds, policy version, rate limits) and helpers.
- `src/server/shop/marketingSchema.ts` and `src/server/shop/marketing.ts`: strict request schemas and the collection with indexes, subscribe, confirm, withdraw, counts, list, status lookup and broadcast claim/mark/release.
- `src/server/shop/marketingBroadcast.ts` (or an extension of `priceBroadcast.ts`), `subscriberActions.ts`, `AdminSubscribers.tsx` and `src/server/audit/log.ts`: active-marketing-only send, admin form and audit action.
- Routes: `POST /api/shop/marketing`, `GET /api/shop/marketing/confirm`, `GET` and `POST /api/shop/marketing/unsubscribe`.
- Mail: `src/server/mail/shopMarketing.ts` with localized escaped confirmation and broadcast builders (advertisement label, sender details, unsubscribe link).
- UI and i18n: marketing opt-in form and status on the shop, admin marketing section/tab, new keys under `shop.marketing` and `shop.admin.marketing` in `he.ts` and `en.ts`.
- Tests: pure rules (status transitions, bounds, advertisement label helper, policy version), repo (double opt-in, idempotent confirm and withdraw, active-only send, re-subscribe after withdrawal rotates tokens, unknown status reads as withdrawn), routes (invalid and unknown keys, rate limits, 503 when mail is off, generic 202, redirects, token not echoed), admin actions (non-admin refusal, confirm required, active-only count, audit counts only), i18n parity. A browser pass of the public opt-in form at 360px in Hebrew RTL and English LTR, light and dark is possible without a session; the admin side stays blocked by the missing session fixture noted in the other shop phases.

#### Owner decisions (not guessed)

1. Should existing confirmed price-alert subscribers be invited to opt in to marketing (for example a separate checkbox added to the price-alert form, or a one-time email asking them to confirm), or must the marketing list start empty with no invitation? Default: start empty, add a separate unchecked checkbox to the shop form, send no invitation to existing subscribers.
2. Where should the marketing opt-in live: a small separate form on `/shop`, a second optional checkbox inside the existing price-alert card, or both? Default: one optional, unchecked checkbox in the existing price-alert card plus a standalone link, never bundled.
3. Should a signed-in account be able to manage marketing consent on `/profile` as well as by email link? Default: v1 uses only the shop form and token links, with no account binding.
4. Should the existing `/admin/subscribers` broadcast form move to the marketing list with price alerts becoming a read-only list, or should there be two separate admin pages? Default: one page with two tabs/sections sharing counts and list styles.
5. Should purchases or an existing customer relationship ever be used for marketing without a separate marketing opt-in (the narrow section 30A(c) exception)? Default: no, explicit marketing opt-in only, even for buyers.
6. Should account deletion remove marketing consent rows, or are they kept as proof of consent or refusal like the other public alert rows? Default: kept, because they hold only email, locale, tokens and timestamps, no account id.
7. Is the draft Hebrew and English copy with the "advertisement" label acceptable subject to lawyer review before real sends? Default: draft bilingual copy, label every marketing send as an advertisement in the subject and body, and record that lawyer review is still required before live sends.

### Phase 5: buyer profile order view and hardening pass (implemented 2026-12-26)

**Status:** implemented 2026-12-26 after the owner said to continue, using the proposed defaults for all seven decisions: order-level purchase history cards, read-only tracking/refunds/notice dates with admin emails and ID numbers stripped, legacy subtotal summed from stored line prices, the two new headers with the general CSP still deferred, 16 KB form / 64 KB checkout JSON caps, a guarded throwaway-account signed-in e2e fixture, and Phase 5 pages plus admin/advisor/client smoke in the signed-in browser pass. The proposal below is kept as the design record; the implementation record is at the end of this file.

**Goal (smallest useful v1):** make the signed-in buyer's `/profile` shop purchase history complete and readable (grouped by order with totals, tracking, refunds and cancellation notices), and close the concrete hardening gaps found in the audit: missing response headers, unbounded public JSON bodies, missing rate limits on a few public routes, and the missing signed-in e2e session fixture that has left every signed-in UI change unverified in a browser. No new collection, no new dependency, no change to checkout, payments, consent or order state, and no new buyer actions on orders (no self-service cancellation or return request in v1).

#### Verified current state (2026-12-26 audit)

- Full unit suite: 229 files / 2,681 tests pass; the working tree includes Phase 3 and Phase 4.
- `/profile` server pages already load `listShopAddresses(session.user.id)` and `listBuyerPaidShopOrders(session.user.id)` and pass them to `AddressBook` and `PurchaseHistory`. `listBuyerPaidShopOrders` returns only that user's paid orders, newest first, capped at 200.
- `PurchaseHistory` currently renders one card per purchased line: photo, name, size, quantity, paid date, order reference, line total (`unitPrice * quantity`) and status badge, with name/reference search, status filter and 6-per-page paging. It does not group lines by order and omits order subtotal, discount, shipping, order total, carrier/tracking, refund history and totals, and cancellation notices. It has no link to the cancellation page.
- The stored order already carries everything needed read-only: `items[]` (`name`, `unitPrice`, `compareAtPrice`), `subtotal?`, `discount?`, `shipping`, `total`, `fulfillmentStatus?`, `fulfillmentHistory?`, `carrier?`, `trackingNumber?`, `refunds?`, legacy full-refund fields (`refundId`, `refundStatus`, `refundAmount`, `refundCurrency`, `refundedAt`), `cancellationRequests?` and `paidAt`. `src/features/shop/refund.ts` (`refundProgress`) and `src/features/shop/adminOrder.ts` (`toAdminOrderView`) already normalize legacy refund rows for the admin view.
- `src/server/securityHeaders.ts` sends `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and production HSTS; embeddable public routes add `CSP frame-ancestors`. There is no general CSP (deliberate, documented), no `Permissions-Policy` and no `Cross-Origin-Opener-Policy`.
- Public route handlers call `request.json()` with no byte cap; `next.config.ts` only limits server actions (18 MB, needed for admin image uploads). Most public write routes call `consumeRateLimit`; the exceptions found are `POST /api/shop/orders/claim`, `GET /api/shop/paypal/return`, `GET /api/shop/paypal/cancel`, and the token confirm/unsubscribe routes for price alerts, stock notifications and marketing consent (including `POST /api/shop/marketing/unsubscribe`).
- `e2e/fixtures/index.ts` composes external mocks, locale and theme only. No signed-in browser pass exists for any gated page. The CI e2e job already supplies a throwaway Mongo (`MONGODB_URI=mongodb://127.0.0.1:27017/makeyev_e2e`), and `requireEmailVerification` is `canSendMail()`, which is false in CI, so a throwaway account can be created through the public sign-up endpoint without mail.

#### Part A: order-level purchase history on `/profile`

- Extend `src/features/profile/purchaseHistoryView.ts` with `toPurchaseHistoryOrders(orders, productImages)` returning one view per paid order:
  - identity: `referenceId`, `paidAt`, `fulfillmentStatus`.
  - lines: product id and name, image, size, quantity, unit price, compare-at price when stored on a sale line, line total.
  - money: `subtotal` = stored `subtotal`, or for legacy orders without it the sum of stored line totals; a discount row only when a discount is stored (code and amount); stored `shipping`; stored `total`. No figure is inferred that is neither stored nor a pure sum of stored line prices; a missing legacy discount shows as no discount row, not a guessed zero.
  - fulfilment: current status from the stored status or the default `unfulfilled`; status dates from `fulfillmentHistory` with `byEmail` stripped (admin identity is not buyer data); older orders fall back to `fulfillmentStatus`/`fulfillmentUpdatedAt`. Carrier and tracking number render as plain text when present; no carrier URL or external tracking call is guessed or made.
  - refunds: accepted refund rows from `refunds[]` (or one synthetic legacy row from the order-level refund fields), with `refundedTotal`, `remainingRefundable` and `fullyRefunded` from `refundProgress`; admin email stripped.
  - cancellation notices: count and latest received date from `cancellationRequests` (never the name or ID number).
- `PurchaseHistory.tsx` renders one card per order: header (reference, paid date, status badge, total), line rows with thumbnails, totals block, tracking block when shipped, refund summary/history when refunded, and a notice-received line when present. Search covers reference, product names and tracking number; the status filter and 6-per-page paging stay. Each line still links to its product page. A link to the cancellation page and the returns/size information is shown; no admin-only fields or links.
- Both profile pages keep loading only the session user's own orders. No new route, collection, index or migration. Legacy orders without the newer fields remain readable without rewriting.
- New keys under `shop.purchaseHistory*` in both `he.ts` and `en.ts`; theme tokens and logical CSS; checked at 360px in Hebrew RTL and English LTR, light and dark.

#### Part B: hardening pass

1. **Headers** (`src/server/securityHeaders.ts` and `tests/unit/securityHeaders.test.ts`): add `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()` (the checkout is a PayPal redirect, so none are needed; verify in the browser pass) and `Cross-Origin-Opener-Policy: same-origin-allow-popups` so Google sign-in and PayPal windows keep working. Keep the general CSP deferred as documented: enforcing it needs a nonce or hash strategy for Next's inline bootstrap scripts plus PayPal and Google allowlists, which is its own change.
2. **Bounded JSON bodies**: add a small `src/server/http/jsonBody.ts` helper `readJsonBody(request, maxBytes)` that rejects a declared or actual body over the cap (413), rejects malformed JSON (400) and returns the parsed value. Apply it to the public unauthenticated JSON write routes (contact, price alerts, marketing opt-in, stock notifications, cancellation, analytics, discount preview, and checkout with a larger cap) with caps sized from the strict schemas (for example 16 KB for forms, 64 KB for checkout). No route contract changes for valid input.
3. **Rate limits**: add buckets through `consumeRateLimit` for `POST /api/shop/orders/claim` (per signed-in user, e.g. 10/hour), `GET /api/shop/paypal/return` and `/cancel` (per IP, e.g. 60/10 min), and the token confirm/unsubscribe routes for price alerts, stock notifications and marketing consent (per IP, e.g. 30/10 min, including the marketing POST). Normal use is unchanged and tokens are never echoed.
4. **Signed-in e2e session fixture** (test-only, under `e2e/fixtures`): create a throwaway account through `POST /api/auth/sign-up/email` (no mail in CI), keep its session cookie in the Playwright context, and optionally set its role in the e2e Mongo with the Mongo driver for admin or advisor tests; clean up afterward. Guarded so it only writes to a database whose name ends in `_e2e` unless `E2E_SEED_DB=1` is set, and skipped with a clear reason when `MONGODB_URI` is missing. No app route, backdoor or dependency is added.
5. **Signed-in browser pass** using the fixture: the new purchase history and the profile sections it touches at 360/768/1440 in Hebrew RTL and English LTR, light and dark; smoke checks for `/admin/questions`, `/admin/inbox`, `/admin/subscribers`, `/admin/orders`, `/advisor` and `/client` to verify the accumulated signed-in notes. Layout bugs found are fixed in the same pass.

#### Out of scope and still open

- Order retention, financial-record purge, live PayPal webhook and `PAYPAL_WEBHOOK_ID`, live sandbox capture/refund, confirmation of price, shipping, starting stock and size chart, fee handling, invoices/VAT, carrier API integration, and lawyer review of the cancellation and marketing copy stay open Step 45 items and are not changed here.
- Document vault malware scanning (Step 38 pre-production blocker) is unrelated and stays open.
- No self-service refund or return request, no buyer invoice download, no account binding for marketing consent (Phase 4 decision), no review or question management on `/profile` in v1, and no enforced CSP in this pass.

#### Files planned

- `src/features/profile/purchaseHistoryView.ts`, `PurchaseHistory.tsx`, profile page server components in both locales, `src/i18n/he.ts`, `src/i18n/en.ts`.
- `src/server/securityHeaders.ts`, `src/server/http/jsonBody.ts`, the affected public route files, `src/server/shop/refund.ts` (reuse only), `src/server/ratelimit.ts` (existing helper).
- `e2e/fixtures/index.ts`, new `e2e/fixtures/session.ts`, `e2e/pages/ProfilePage.ts`, a new signed-in shop/profile spec and small admin/advisor page objects.
- `docs/SECURITY.md` and this plan updated after implementation.

#### Tests planned

- Pure view-model: order grouping, legacy orders without `subtotal`, `discount`, `refunds` or `fulfillmentHistory`, partial and full refunds including the legacy full-refund row, tracking, notice date without ID number, admin emails stripped, search and paging inputs; existing `purchaseHistory.test.ts` updated.
- Headers: presence and exact values of the new headers; existing framing tests unchanged.
- Body helper and routes: under-cap accepted, over-cap 413, malformed 400, valid routes unchanged.
- Rate limits: new buckets allow under the limit and refuse over it on each added route.
- Fixture and e2e: signed-in profile purchase history and addresses, admin smoke, role gate; Hebrew RTL and English LTR, light and dark, 360/768/1440.
- Unit suite, typecheck, lint and the production build must pass before this phase's own checkbox or status is marked complete.

#### Owner decisions (not guessed)

1. Purchase history shape: group into one card per order with line rows (default), or keep line cards and only add order totals? Default: order-level cards.
2. Show tracking, refund totals and history, and cancellation-notice dates on the buyer profile? Default: yes, read-only, with admin emails and ID numbers stripped.
3. Legacy orders: compute subtotal as the sum of stored line prices when the stored field is absent (default), or show only stored fields?
4. Add `Permissions-Policy` and `Cross-Origin-Opener-Policy` now and keep the general CSP deferred? Default: yes.
5. Body caps on public JSON routes: 16 KB for forms and 64 KB for checkout (default), or a different limit?
6. May the signed-in e2e fixture create a throwaway user and set its role directly in the `_e2e` Mongo database (default), or should the suite stay database-free and keep signed-in UI unverified?
7. Signed-in browser pass scope: Phase 5 pages plus admin/advisor/client smoke (default), or a full signed-in sweep of every gated page?

### Security review for this change

Phase 0 and 0b touch no auth, orders, payments, addresses, email or personal data. The navbar drawer reads display-only pricing from the page's own server props; the order endpoint recomputes every figure and validates the cart server-side, and no client-supplied price is trusted.

Phase 2 got a security-focused review. Eligibility is decided server-side from the session user id and a paid, unrefunded order, never from a client field; the POST route accepts no user or order id. The unique `(productId, userId)` index is the final guard against a double review under a race, and the route also pre-checks it. Edits and deletes are scoped to the session owner, and someone else's review id answers 404. Public reads expose only the name/avatar snapshot, rating, text and dates, never an email, order reference, total or address. Review text is rendered as text and passes the same server-side `checkText` filter as comments, before publishing and again on every edit. Write routes use a dedicated rate-limit bucket. Admin hide, unhide and soft delete re-check `requireAdminSession` inside each action. Logs carry review ids and error codes, not review text. Account deletion keeps the review and marks the author as a deleted account.

The discount slice got an explicit review. Codes are evaluated only from the database, never from the browser; the order recomputes the subtotal and discount after pricing every line. The total cap is atomic, so two simultaneous checkouts cannot cross `maxRedemptions`; the per-user cap is a unique counter, so one signed-in account cannot exceed its limit through parallel requests. Guests have no pre-payment identity, so the guest per-user cap cannot be enforced before payment; the total cap still applies and this limitation is recorded rather than hidden. Reserving is idempotent per order, releases are guarded so a retry cannot return a slot twice, and a code that can no longer be reserved stops the capture. The preview endpoint is rate-limited per IP and per signed-in user (40 requests per 10 minutes) and reserves nothing. Admin actions authorize the session themselves and validate every field, including limits, dates and the discount type; duplicate codes are refused by the unique index. No code value, buyer data or secret is logged. PayPal receives an explicit breakdown whose parts sum to the amount, and settlement still compares the captured amount with the stored total.


### Shop backlog (requested 2026-12-16)

- [x] **International shipping:** Implemented 2026-12-30 as per-country flat rates. Checkout and the address book collect a full ISO country code (default Israel); Israel keeps the `SHOP_SHIPPING_ILS` domestic rate, while every other destination needs an active admin-configured rate in `shop_shipping_rates` or checkout is refused with 422 `shipping_unavailable`. Added admin `/admin/shipping` and `/en/admin/shipping` controls (create, edit rate, pause/resume, delete; country fixed after create), audit actions `shop.shipping.create/update/set_active/delete`, server-side destination resolution in the order and discount-preview routes, PayPal breakdown and stored-order shipping from the resolved rate, saved-address country matching, postal validation (Israeli 5-10 digits, international 2-12 characters), bilingual he/en keys, unit coverage (`shopCountries`, `shopShipping`, `shopShippingRepo`, `shopShippingActions`, `shopOrderRoute`, `shopDiscountPreviewRoute`, updated address/checkout/cart tests) and e2e page-object coverage. Full unit suite 238 files / 2,762 tests, typecheck, lint and build pass.

## Step 37 proposal: tasks, reminders, workflow automation and advisor productivity (drafted 2026-12-23, awaiting owner approval)

**Status:** implemented 2026-12-23 after the owner answered the open questions: include the thin per-advisor templates, show the counts-only workload to admins and to advisors who share an active case with the row's advisor, and let the client read tasks on their own case. All defaults use the repository's existing patterns: strict Zod input schemas, server-derived session actors, access recomputed from the case record on every request, `consumeRateLimit`, audit records with ids and status only, Hebrew/English i18n keys, theme roles and logical CSS.

**Goal (smallest useful v1):** an advisor can add tasks to a case (owner, due time, priority, status, optional stage link and notes), opt in to one email reminder per task, see a focused personal task dashboard (overdue, due soon, completed), and see a counts-only team workload report scoped to authorized roles. Templates, if approved, are a thin per-advisor preset that creates tasks on one case. Nothing in this step duplicates calculation or deal data; a task only references the case.

### Data model: `advisor_tasks`

One document per task. `caseId` references the existing `advisor_cases` record; the case is loaded and access is recomputed on every read and write, so revocation, reassignment and collaborator removal apply on the next request.

- `caseId` (string, id of `advisor_cases`), `clientUserId` (copied from the case for purge and scoping only; never returned to clients).
- `title` (1-120 characters), `notes` (optional, max 2000 characters; rendered as text).
- `stageId` (optional pipeline stage of the case at write time; validated against the case's current pipeline, never a free foreign id).
- `ownerId` (assigned advisor or admin user id; must currently have advisor-or-admin access to the case).
- `dueAt` (UTC `Date` or null), `timeZone` (IANA zone name, validated with `Intl.DateTimeFormat`, default `Asia/Jerusalem`), `locale` (`he` or `en`, from the UI at creation/update; copy only, never trusted for access).
- `priority`: `low` | `normal` | `high`, default `normal`.
- `status`: `open` | `done` | `cancelled`, default `open`.
- `remindAt` (UTC `Date` or null; the caller selects a local date/time or "no reminder"; must not be after nothing in particular, any time is allowed), `reminderState`: `none` | `pending` | `sending` | `sent` | `failed` | `cancelled`, `reminderAttempts`, `reminderClaimedAt`, `reminderSentAt`, `reminderLastAttemptAt`.
- `createdBy`, `createdAt`, `updatedAt`, `completedAt`.

Indexes: `(caseId, status, dueAt)`, `(ownerId, status, dueAt)`, `(reminderState, remindAt)`. Created idempotently like the other Step 36 collections.

### Access rules

- Task reads and writes follow the Step 36 case access matrix (`caseAccessRole`): the assigned advisor and an admin can create, edit, complete, cancel, reassign and delete tasks; a collaborator can read the case's tasks (read-only, matching the existing "read and notes only" collaborator role); the client can read tasks on their own case (read-only, per the owner's decision, and shown on `/client` under the active or pending share for the selected mix).
- The owner of a task must be a user who can manage or collaborate on the case and has an advisor or admin role. A task is never owned by the client account.
- Every task route loads the task, then its case, then authorizes; a missing task, a task on a revoked case or a task the caller cannot view answers 404 or 403 exactly like the existing case routes, never leaking existence by a guessable id.
- Reminder mail is sent only to the task owner's account email. It contains the task title, due time formatted in the task's time zone and locale, and a link to `/advisor`. It never contains client financial data, notes, other tasks or client identity beyond the case link.

### Reminders and duplicate-send protection

- `POST /api/cron/task-reminders` is POST-only and gated by the existing `CRON_SECRET` with the same constant-time check and no-store counts-only response as the other cron routes. It is added as a third step in the existing `.github/workflows/shop-reconcile.yml` hourly schedule, so no new workflow file is created and an earlier step's failure does not block it.
- A sweep claims due reminders atomically (`reminderState: pending` and `remindAt <= now` to `sending` with `reminderClaimedAt`) in small batches (50 per run). Reminders due more than 24 hours ago are marked `cancelled` with a skip count instead of sending stale mail. Tasks that are `done` or `cancelled`, or whose case is revoked, have their reminder marked `cancelled` without sending.
- Delivery: the provider accepts the message first, then the task is marked `sent` (`reminderSentAt`). On failure the task returns to `pending` until 3 attempts, then `failed`. A `sending` claim older than 15 minutes is recovered as stale; attempts still cap at 3.
- Duplicate prevention: the mail client gains an optional `idempotencyKey` field passed to the Resend SDK's second `send` argument as `Idempotency-Key`. The key is derived only from the task id and the reminder instant (`task-reminder-<taskId>-<remindAt epoch ms>`), so a retry or two overlapping sweeps cannot deliver the same reminder twice even after a crash between provider acceptance and the `sent` write. Changing `remindAt` on a task resets the reminder state to `pending` and yields a new key; a task that was already sent keeps its state unless the owner sets a new reminder time.
- Missing mail configuration leaves reminders pending and returns a skip count, the same as the other mail sweeps; a mail failure never fails task edits or the case workspace.

### Workflow templates (subject to owner decision)

A separate `advisor_task_templates` collection, one document per advisor: `userId`, `name` (1-80), `items[]` of `{ title, notes?, dueOffsetDays (0-365), priority, stageId? }` (at most 30 items, at most 20 templates per advisor). Applying a template to a case creates one task per item, owned by the applying advisor by default, with `dueAt` computed as that many days from the apply date at 09:00 in the chosen time zone (small pure helper with DST boundary tests) and each task validated again against the case pipeline. Created tasks are independent copies; editing or deleting a template never changes existing tasks. Advisors can only read, edit and apply their own templates.

### Dashboard and productivity reports

- Pure, `now`-injected reducer in `src/features/crm/taskReports.ts` produces every figure on screen and in the report route, so totals are reconciled by construction. Personal view: open, overdue (`open` and `dueAt < now`), due soon (next 7 days), completed in the last 30 days, grouped by priority.
- Team workload report: per-advisor counts only (open, overdue, due soon, completed in the last 30 days), no client names, case names or task titles. Default scope is admin-only across the team; an advisor's own panel shows only the personal figures. An aggregate of advisors the caller shares an active case with is the alternative scope listed in the open questions.
- `/advisor` gets a Tasks view next to the case workspace: personal filters (`overdue`, `due soon`, `open`, `done`), case task lists in the case detail panel with inline create/edit/complete/delete, the admin workload card when authorized, and the template manager if approved. All strings in both `he.ts` and `en.ts`, theme tokens, logical CSS, keyboard-operable controls, 360px checked.

### Routes, limits, audit and deletion

- `GET/POST /api/advisor-cases/[id]/tasks`, `PATCH/DELETE /api/advisor-tasks/[id]`, `GET /api/advisor-tasks` (caller's own tasks across accessible cases with filters and pagination), `GET /api/advisor-workload` (admins see every advisor and admin account; advisors see themselves and advisors they share an active case with), `POST /api/cron/task-reminders`. If templates are approved: `GET/POST /api/advisor-task-templates`, `PATCH/DELETE /api/advisor-task-templates/[id]`, `POST /api/advisor-cases/[id]/apply-template`.
- Writes are rate-limited per signed-in user with a tasks-specific bucket (60/min for tasks, 30/min for templates), strict Zod schemas reject unknown keys and client-sent ids/owners are recomputed server-side.
- Audit actions `task.create`, `task.update`, `task.complete`, `task.delete`, `task_template.update`, `task_template.apply` record ids, status and counts only; task title and notes are never written to audit metadata or logs.
- Deletion: deleting a saved mix already removes its `advisor_cases`; that path also deletes the case's `advisor_tasks`. Account deletion removes tasks where the deleted account is the client (`clientUserId`); tasks they owned on another user's active case stay on the case with `ownerId` cleared and their reminder cancelled, so the case history does not disappear. `docs/SECURITY.md` is updated with the new collections, access rules and purge behavior.

### Tests planned

- `tasksSchema` (bounds, priority/status allowlist, time zone validation, reminder time rules), `tasksRepo` (access matrix for assigned advisor, admin, collaborator and client; immediate effect of revocation/reassignment; reassignment and owner validation; owner deletion behavior; mix-deletion purge; atomic reminder claim, retry cap, stale claim recovery, skip when done/cancelled/revoked), `taskRoutes` (auth, role, validation, rate limits, audit payloads, 404 on foreign ids), `taskReminder` (claim window, 24-hour catch-up boundary, idempotency key value and reuse, provider failure then success, missing mail config), `taskReminderMail` (time zone and DST formatting, escaping, locale copy), `taskReports` (counts reconcile with task records, boundary at `now`, no titles in team report), cron route test, and a GitHub workflow check that the third step exists. Hand-checked Asia/Jerusalem DST inputs for time zone formatting and the 09:00 template due time.

### Owner decisions (answered 2026-12-23)

1. Workflow templates: include the thin per-advisor templates in this step. Done (`advisor_task_templates`, apply creates independent tasks at local 09:00 on the offset day).
2. Team workload report scope: admins see every advisor and admin account; an advisor also sees aggregate counts for advisors they share an active case with. Done.
3. Client tasks: the client reads tasks on their own case, read-only (active or pending share only; revoked shares hidden). Done.
## Step 38 implementation record: private case document vault, checklist and client portal (drafted and approved 2026-12-23, implemented 2026-12-23)

**Status:** implemented 2026-12-23 and all checks pass. See the checklist entry for Step 38. The design below is the approved shape; the owner's answers are recorded under "Owner decisions" and the delivered details under "Implementation notes". It reuses the repository's existing patterns: session-derived actors, case access recomputed from the stored case on every request, strict Zod or bounded form parsing, `consumeRateLimit`, audit records with ids and status only, private binary storage modelled on `refinance_documents`, Hebrew/English i18n keys, theme roles and logical CSS.

**Goal (smallest useful v1):** an advisor can request documents on a case and review what the client uploads, a client can see requests for their shared case and upload or delete their own files, every file is private and readable only by accounts with case access, every checklist status change is recorded, and an official document library (if approved) is kept as a separate metadata and link registry with no copied proprietary content. No public or unauthenticated file URL exists in v1.

### Data model

**`case_document_checklist`** (one document per requested document on a case):

- `caseId` (id of `advisor_cases`), `clientUserId` (copied from the case for purge only).
- `title` (1-120 characters), `docType` from a fixed allowlist: `identity`, `payslip`, `bank_statement`, `tax_assessment`, `property_contract`, `mortgage_statement`, `other`.
- `required` (boolean, default true), `dueDate` (UTC date or null), `note` (reviewer note, optional, max 500 characters, rendered as text).
- `status`: `requested` | `received` | `needs_correction` | `verified` | `cancelled`.
- `requestedBy`, `reviewerId` (nullable), `reviewedAt` (nullable), `createdAt`, `updatedAt`.
- `history[]`: `{ action: 'requested' | 'uploaded' | 'needsCorrection' | 'verified' | 'reopened' | 'cancelled' | 'fileRemoved', actorId, actorRole, at, detail: string | null }`. `detail` holds a fixed token or status, never a filename or file content.

Status rules, implemented as one pure transition function with a hand-checked test table: advisor/admin creates a request (`requested`); an upload moves `requested` or `needs_correction` to `received`; the assigned advisor or an admin marks `needs_correction` (note optional), `verified`, or reopens to `requested`; any non-verified item can be cancelled; an upload on a `verified` item is refused until the advisor reopens it; deleting the last file of a `received` item returns it to `requested` with a `fileRemoved` history entry. A client cannot move an item to `verified` or `needs_correction`.

**`case_document_files`** (private bytes plus metadata, same pattern as `refinance_documents`):

- `caseId`, `clientUserId`, `checklistItemId` (nullable for a general case upload), `docType`, `title` (1-120, defaults to the checklist title), `filename` (cleaned, capped at 200 characters), `contentType` from magic-byte sniffing only (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`), `size`, `data` (Buffer), `uploadedBy`, `uploadedByRole`, `uploadedAt`.
- Limits: 10 MB per file (exact boundary tested), 10 files per checklist item, 50 files per case, 100 MB total per case. Empty, oversized, mislabeled or unsupported files are refused before a write.
- Indexes: `(caseId, uploadedAt)`, `(checklistItemId)`.

**`document_library`** (only if approved as part of this step; kept fully separate from private client files):

- Admin-managed official links and metadata only: `title`, `publisher`, `url` (https only), `language` (`he` | `en`), optional `versionLabel`, optional `effectiveDate`, `reviewedAt`, `updatedBy`, `updatedAt`. No uploaded bytes and no copied proprietary text. The registry starts empty; no link is invented or seeded by the implementer.

### Access rules

- Every checklist and file request loads the case and recomputes access (`caseAccessRole`). Reading checklists and downloading files is allowed for the assigned advisor, admins, collaborators (read-only) and the client owner; revocation hides the case from every advisor on the next request. The client keeps access to their own case's documents after revoking a share, and no advisor keeps access after revocation.
- Creating, editing, reviewing, cancelling and deleting checklist items is limited to the assigned advisor and admins on a non-revoked case. Collaborators read only.
- Uploading is allowed for the client owner (active or pending share; after revocation the client can still upload and view their own documents, which no advisor can see) and for the assigned advisor or admin on a non-revoked case (upload on the client's behalf). Collaborators cannot upload.
- Deleting a file is allowed for its uploader, the client owner and the assigned advisor or admin. A missing, malformed or foreign id answers 404 for metadata, download and delete, so ids cannot be probed.
- Downloads are authenticated, owner/case scoped, sent with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`, and are never logged with file content or name. The browser never receives a public storage URL.

### API routes, limits, audit and deletion

- `GET/POST /api/advisor-cases/[id]/checklist` (list with files metadata; create request as advisor/admin).
- `PATCH/DELETE /api/case-checklist/[id]` (review status, note, due date, title, required; delete item also deletes its files).
- `POST /api/advisor-cases/[id]/documents` (multipart upload with `file`, optional `checklistItemId`, `docType`, `title`).
- `GET/DELETE /api/case-documents/[id]` (download attachment; delete file).
- If the library is approved: `GET /api/document-library` for signed-in users, `POST /api/document-library` and `PUT/DELETE /api/document-library/[id]` for admins only.
- Rate limits: checklist writes 60/min per user, uploads 20/hour per user, library writes 30/min per admin. Audit actions `crm.document.request`, `crm.document.review`, `crm.document.upload`, `crm.document.file_delete`, `crm.document.delete`, and `document_library.update` (if approved) record case/item/file ids, doc type, status, size and counts only; filename, title, note and bytes never reach logs or audit metadata.
- Deleting a saved mix removes its case, checklist items and files. Account deletion removes checklist items and files for removed cases and files where the deleted account was the client; files on another user's active case uploaded by a deleted advisor stay on the case with the opaque uploader id. No background retention expiry in v1; files live until deleted or the case is removed. `docs/SECURITY.md` is updated with the collections, access matrix, download headers and deletion policy.

### UI

- `/advisor` case detail gets a Documents panel: request list with status, due date, reviewer note and attached files (download), an add-request form, upload on behalf of the client, and review actions (mark verified, request correction with note, reopen, cancel, delete item/file). The existing task panel stays separate.
- `/client` gets a Documents panel per share for the selected mix: requested documents with status and reviewer note, a file input per item to upload, download and delete for the client's uploads, and the advisory "only PDF, PNG, JPEG or WebP up to 10 MB" note. Revoked shares stay visible so the client keeps access to their own documents. No public or token link UI.
- A compact read-only official links list appears for signed-in users in the deal workspace and `/advisor`; an admin editor lives in `DocumentLibraryPanel` on `/advisor` for admins without copying any document bytes.
- All strings are added to both `src/i18n/he.ts` and `src/i18n/en.ts`, theme tokens and logical CSS are used, controls are keyboard-operable, and the layout is checked at 360px, tablet and desktop widths.

### Malware and production note

No malware scanner is integrated in this repository and no scanning service is chosen here. v1 relies on the magic-byte allowlist, the size and count caps, private storage and attachment-only downloads with `nosniff`. Malware scanning remains an explicit pre-production requirement, recorded in `docs/SECURITY.md` and the checklist note, unless the owner chooses a scanner now (that is a new service decision with credentials and cost).

### Tests planned

- Pure schema and transition tests: exact field length boundaries, doc type allowlist, every status transition allowed and refused (including upload on verified, client attempting review, deleting the last file), file size boundary (exactly 10 MB allowed, one byte more refused), file count and case byte caps, filename cleaning and magic-byte sniffing for each allowed type and a rejected one.
- Repository tests with in-memory Mongo: case access matrix for client, assigned advisor, collaborator, admin and outsider; revocation and reassignment take effect on the next request; upload, review, reopen and delete flows; client upload after revocation remains invisible to advisors; deletion of a mix removes checklist items and files; account deletion purge behavior; library admin-only writes and URL validation if approved.
- Route tests: signed-out 401 on every route, client blocked from advisor-only writes, validation errors, rate limits, audit payloads contain no filename/title/note, 404 on foreign and malformed ids, download headers and bytes, library admin guard if approved.
- Hand-checked checks: exact upload size boundary and cap counts, transition table, and a real memory-Mongo download round trip.

### Owner decisions (2026-12-23)

1. Private file storage: reuse the existing MongoDB private collection pattern used by `refinance_documents`, capped at 10 MB per file and 100 MB per case; no external storage dependency.
2. Official document library: include a minimal admin-managed official link registry now (metadata and https links only, starts empty, separate collection and API, no copied content).
3. Share links: signed-in in-app access only; no public or token URLs.
4. Malware scanning: no scanner in v1; magic-byte allowlist, private storage and attachment-only downloads with `nosniff` are used, and malware scanning is recorded as a pre-production blocker in `docs/SECURITY.md` and in the Step 38 checklist entry.

### Implementation notes

- Files: `src/server/crm/documentsSchema.ts`, `src/server/crm/documentsRepo.ts`, route files under `src/app/api/advisor-cases/[id]/checklist`, `src/app/api/advisor-cases/[id]/documents`, `src/app/api/case-checklist/[id]`, `src/app/api/case-documents/[id]`, `src/app/api/document-library` and `src/app/api/document-library/[id]`, UI `src/features/crm/CaseDocumentsPanel.tsx`, `ClientDocumentsPanel.tsx`, `DocumentLibraryPanel.tsx`, `documentsApi.ts`, plus the `documents` i18n namespace and error keys in `src/i18n/en.ts`, `src/i18n/he.ts` and `src/features/crm/errors.ts`.
- Reused patterns and changed shared files: `src/server/audit/log.ts` gained the six document actions; `src/server/auth/deleteAccount.ts` and `src/server/mixes/repo.ts` purge checklist items and files with cases; `docs/SECURITY.md` documents the three collections, download headers, audit metadata and the malware-scanning blocker.
- Deliberate limits and choices: no background retention expiry in v1; `received` items accept repeat uploads while keeping `received`; `verified` items can only be reopened to `requested`; `cancelled` is terminal until deleted; the download route is the only path to file bytes; the library never stores uploaded bytes.
- Not checked: the new document UI was not viewed in a browser (360px, tablet, desktop, RTL/LTR, light/dark) because no signed-in browser session fixture was available.

## Step 39 implementation record: reviewed bank letters, document package export and advisor-reported submission log (drafted and approved 2026-12-23, implemented 2026-12-23)

**Status:** implemented 2026-12-23 and all checks pass. See the checklist entry for Step 39. The design below is the approved shape; the owner's answers are recorded under "Owner decisions" and the delivered details under "Implementation notes". It reuses the repository's existing patterns: session-derived actors, case access recomputed from the stored case on every request, strict Zod input schemas, `consumeRateLimit`, audit records with ids and status only, Hebrew/English i18n keys, theme roles and logical CSS.

**Goal (smallest useful v1):** an advisor can create an editable bank-letter draft for a case, generated from the known client and deal values (the case, the client's saved mix and the document checklist) with missing fields listed instead of guessed. The advisor edits, reviews and approves the draft; an approved letter is frozen (template version, data snapshot, content hash, approver and time). Only an approved letter can be exported, through an authenticated download that applies case access. The export is a self-contained printable package (letter plus deal summary plus checklist summary) and official submission channel links. There is no live bank API in this repository and no verified bank integration exists, so v1 never records or displays a submission as done. Receipt or response is recorded only when a verified external confirmation exists, which v1 does not have.

### Data model

**`case_bank_letters`** (one document per letter draft on a case):

- `caseId` (id of `advisor_cases`), `clientUserId` (copied from the case for purge only).
- `templateId` and `templateVersion`: built-in template registry in code (subject/body builders per locale), starting with one template, `bank_cover_letter`, version `v1`. No admin-managed template collection in v1.
- `locale`: `he` | `en`.
- Editable fields: `recipient` (bank name or blank, max 120), `subject` (max 200), `body` (max 10,000, stored and rendered as text with escaping), `bankLinkId` (nullable id of a `document_library` entry used as the official channel link).
- `dataSnapshot`: frozen plain object of the values used: captured date, client display name, mix label, property value, equity, income, requested loan, monthly payment, purpose, track lines (type, amount, rate, years), approval-date validity, and checklist counts (requested, received, needs_correction, verified, cancelled, required missing). Missing values are `null`, never 0.
- `missingFields`: array of fixed field tokens (for example `propertyValue`, `income`, `clientName`, `approvalDate`) computed when the draft is generated or regenerated.
- `status`: `draft` | `approved`. Approval metadata: `approvedBy`, `approvedAt`, `approvedTemplateVersion`, `snapshotHash` and `contentHash` (SHA-256 hex of canonical JSON snapshot and of rendered letter content). Any edit after approval clears the approval and returns the letter to `draft` (history keeps the approval event).
- `createdBy`, `createdAt`, `updatedAt`, `history[]` (fixed actions: `created`, `regenerated`, `edited`, `approved`, `reopened`, `deleted`; actor id, role, time, fixed detail token only, never body text).
- Limits: 10 letters per case, 20 drafts created per user per hour, writes 60/min per user, exports 30/min per user. Indexes: `(caseId, updatedAt)`, `(clientUserId)`.

### Generation, review and reproducibility

- Draft generation reads the case, the saved mix it references, the deal overview from the shared pure helper (`dealOverviewFromSavedMix`) and the case checklist. It fills the template and lists missing fields. It never calls the calculator store, never fetches a rate, never reads the client's owner-only financial profile, and never guesses a missing value.
- The snapshot is captured server-side at create and at regenerate (draft only). Rendering is a pure function of `templateVersion`, `locale`, the letter fields, the snapshot and the fixed labels, so the same inputs produce byte-identical HTML (hash test).
- Approval is an advisor/admin action on a non-revoked case. If `missingFields` is non-empty, the approve request must carry `acknowledgeMissing: true`; the response and audit record only the boolean and the count, and the UI shows the list before the advisor confirms. Approval stores the hashes, approver, time and template version. Export is refused for `draft` letters.
- The export is rendered server-side from the stored approved letter and snapshot, not from live data, and is sent as an attachment (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`). Editing live mix data after approval does not change the approved export.

### Access rules, routes, audit and deletion

- Access follows the Step 38 matrix: the assigned advisor and admins create, edit, regenerate, approve and delete on a non-revoked case; collaborators read; the client owner reads approved letters on their own case (including after revoking a share, with no advisor access after revocation); drafts are advisor/admin only (subject to the owner decision below). Every route loads the letter, then its case, then authorizes; missing, malformed or foreign ids answer 404.
- Routes: `GET/POST /api/advisor-cases/[id]/bank-letters` (list; create draft), `PATCH/DELETE /api/bank-letters/[id]` (edit fields; delete), `POST /api/bank-letters/[id]/regenerate`, `POST /api/bank-letters/[id]/approve`, `GET /api/bank-letters/[id]/export` (approved only).
- Audit actions `crm.bank_letter.create`, `crm.bank_letter.update`, `crm.bank_letter.approve`, `crm.bank_letter.delete`, `crm.bank_letter.export` record letter and case ids, template id/version, locale, status, missing count, acknowledge boolean and approved flag only. Never recipient, subject, body, snapshot values, hashes' inputs or client identity.
- Deleting a saved mix removes the case's bank letters; account deletion removes letters for removed cases and where the deleted account was the client, while letters created or approved by a deleted advisor on another user's active case stay with the opaque actor id (same rule as Step 38). `docs/SECURITY.md` gets the new collection, access rules, download headers and purge behavior.

### Submission and package (subject to owner decisions)

- No bank API exists in the repo and no bank integration is verified, so v1 exposes only: the approved export, and official channel links (existing verified CRM quick links plus admin-managed `document_library` entries with https URLs). The UI states plainly that submission happens on the bank's official channel outside this app and is not tracked here.
- No automated receipt, response or "submitted" state is stored in v1. If the owner wants a manual log, it is a separate collection `case_submission_events` with `caseId`, `clientUserId`, `letterId` (nullable), `channel` (fixed allowlist), `submittedAt`, `reference` (optional, max 80), `note` (optional, max 500), `recordedBy`, `source: 'advisor_reported'`, always labelled advisor-reported and never system-verified; it is not a receipt from the bank.

### UI

- `CaseBankLettersPanel` in the advisor case detail (after documents): create draft, edit recipient/subject/body, pick the official channel link, show the missing-fields list, regenerate snapshot, approve with confirmation, download the approved package, delete, show approval metadata and short history.
- Approved letters shown read-only to the client in the deal workspace (if approved). All text through `bankLetters` i18n keys in Hebrew and English, theme roles, logical CSS, keyboard-operable controls, 360px checked.

### Tests planned

- Pure tests: template fill for Hebrew and English, missing field tokens (zero, empty and absent scenario), deterministic render hash for the same inputs, edit-after-approval resets approval, export refused for drafts, snapshot values never turn missing into 0.
- Repository tests with in-memory Mongo: access matrix (client, assigned advisor, collaborator, admin, outsider), revocation and reassignment on the next request, approved snapshot unchanged after the mix changes, approval metadata and hashes, purge with mix and account deletion.
- Route tests: 401 signed out, client and collaborator blocked from writes, validation bounds (subject, body, recipient, acknowledgeMissing), rate limits, audit payloads contain no subject/body/client name, 404 on foreign and malformed ids, export headers and bytes, draft export refused, client read-only approved list.

### Owner decisions (2026-12-23)

1. Package export format: self-contained HTML package (no new dependency, printable, mirrors the Step 30 report export; no uploaded file bytes embedded, documents stay in the vault). Done: `renderBankPackageHtml` returns one standalone HTML attachment.
2. Submission log: include the advisor-reported `case_submission_events` log, always stamped `source: 'advisor_reported'` and clearly marked as not a bank confirmation. Done; the log is advisor-side only (assigned advisor and admins write, collaborators read, clients do not see it).
3. Client visibility: the client can read and download approved letters and the package on their own case, including after share revocation; drafts stay advisor/admin only. Done.
4. Approval with missing fields: require an explicit `acknowledgeMissing: true` acknowledgement when missing fields remain. Done; without it approval answers `acknowledge_required` (400).

### Implementation notes

- Files: `src/server/crm/lettersSchema.ts`, `src/server/crm/letterHtml.ts`, `src/server/crm/lettersRepo.ts`, `src/server/crm/lettersHttp.ts`, route files under `src/app/api/advisor-cases/[id]/bank-letters`, `src/app/api/bank-letters/[id]` (update/delete, `regenerate`, `approve`, `export`), `src/app/api/advisor-cases/[id]/submissions` and `src/app/api/case-submissions/[id]`, UI `src/features/crm/CaseBankLettersPanel.tsx`, `ClientBankLettersPanel.tsx`, `bankLettersApi.ts`, plus the `bankLetters` i18n namespace and the new `crm.errors` keys in `src/i18n/en.ts`, `src/i18n/he.ts` and `src/features/crm/errors.ts`.
- Reused patterns and changed shared files: `src/server/audit/log.ts` gained seven bank letter and submission actions; `src/server/auth/deleteAccount.ts` and `src/server/mixes/repo.ts` purge bank letters and submission events with cases; `docs/SECURITY.md` documents both collections, export headers, audit metadata and purge rules.
- Deliberate limits and choices: the chosen `document_library` link is frozen onto the letter as `officialLink: { id, title, url }` at write time (not a live lookup), so a later library edit or delete does not change the approved export; `contentHash` is SHA-256 of the rendered standalone letter HTML at approval and `snapshotHash` is SHA-256 of canonical JSON of the snapshot; editing an approved letter returns it to draft and appends `edited` and `reopened` history entries; regenerating replaces the default subject and body from the new snapshot and is refused for approved letters; `crm.bank_letter.update` covers both edits and regeneration (`regenerated: true` in metadata); the package shows official channel links (frozen library link plus existing verified CRM quick links) and explicitly states that submission happens outside the app and the log is advisor-reported only.
- Not checked: the new bank letter UI was not viewed in a browser (360px, tablet, desktop, RTL/LTR, light/dark) because no signed-in browser session fixture was available.

## Step 40 implementation record: controlled partner directory, referral consent and insurance renewal reminders (implemented 2026-12-24)

**Status:** implemented 2026-12-24 and all automated checks pass. See the checklist entry for Step 40. See `docs/SECURITY.md` for the security and retention rules.

### Data model and access

- **`partners`** (admin-managed, global): id (UUID string), name, allowlisted category (`real_estate_lawyer`, `mortgage_lawyer`, `realtor`, `insurance_agent`, `appraiser`, `accountant`, `pension_advisor`, `other`), service region, specialty, contact email, phone, https-only website without credentials, enabled flag, affiliate flag, required affiliate terms when affiliate is true, and admin-only internal notes. There is deliberately no commission, payment, placement or ranking field, and `sortPartnersAlphabetically` orders by name with the id as a stable tie-breaker. Cap 500 records; writes are admin-only through `requirePartnerAdmin` (session role re-checked server-side) and rate-limited. Public `GET /api/partners` strips internal notes and timestamps and returns enabled records only; `GET /api/partners/admin` returns the full admin view.
- **`partner_referrals`** (owner-scoped by `userId`): provider snapshot (name, category, affiliate flag and terms), minimal entered contact email, optional phone and optional note, `consentAt`, status (`requested`, `contacted`, `closed`, `withdrawn`), history and `withdrawnAt`. The owner id comes only from the session. `POST /api/partner-referrals` requires explicit `consent: true` (`consent_required` otherwise) and only accepts an enabled existing partner. Owners list, read and withdraw their own referrals; admins may list `?scope=all` and update status among `requested`, `contacted` and `closed`. Withdrawal is terminal, owner-only and clears contact email, phone and note; repeated withdrawal returns `changed: false`. Foreign or malformed ids answer 404. Deleting or editing a partner never rewrites existing referral snapshots. Audit events hold ids, category, affiliate/enabled flags and status only, never contact details, notes, provider names or terms.
- **`insurance_renewal_reminders`** (keyed by `userId` + `entryId`, unique per pair): one delivery row per opted-in insurance entry with renewal date, label, provider, policy type, state (`pending`, `sending`, `sent`, `failed`, `cancelled`), attempts, claim/send timestamps and last attempt time. No coverage amount or premium is stored. Rows are synced on financial-profile save (same renewal date keeps delivery state, changed date re-arms pending, removed or un-opted entries delete), cleared on profile delete and purged with the account. Legacy financial-profile insurance rows missing the new fields normalize on read to `policyType: null`, `coverageAmount: null` and `renewalReminder: false`.

### Insurance reminder delivery

- The pure date rules live in `src/lib/insuranceReminders.ts`: date-only comparison, due when today `<=` renewal date `<=` today + 30 days, past pending rows cancelled, claim TTL 15 minutes, maximum 3 attempts, idempotency key `insurance-reminder:${userId}:${entryId}:${renewalDate}`.
- `src/server/notifications/insuranceReminders.ts` runs in order: recover stale `sending` claims (below cap back to pending, at cap failed), cancel pending rows past their renewal date, then atomically claim due pending rows and send. Failed provider calls return to pending until the third attempt marks them failed; a missing or invalid owner email counts as a failed attempt and is never mailed. The email (`src/server/mail/insuranceReminder.ts`) goes only to the account's own address, uses the account locale (`locale`/`language`, English when it starts with `en`, otherwise Hebrew), links to `/profile#profile-finances` or `/en/profile#profile-finances`, escapes values and omits coverage amounts and premiums.
- `POST /api/cron/insurance-reminders` is POST-only, returns 503 when `CRON_SECRET` is unset, compares the bearer secret in constant time (401 otherwise), returns counts only with `no-store`, and logs only the error name on a generic 500. It is appended as an `if: always()` step in `.github/workflows/shop-reconcile.yml` after the existing hourly jobs.

### UI and verification

- `PartnerDirectoryPanel` in the client deal workspace shows the unchanged-controls directory with affiliate disclosure and terms, lets a client open a request modal with the disclosure and explicit consent checkbox, and lists their referrals with status, consent date, shared details and a withdraw confirmation. `AdminPartnersPanel` in the admin CRM workspace manages partners (add/edit/delete, internal notes, enabled/affiliate flags) and the referral queue (status actions, withdrawn rows shown without contact details). Both use `partners` i18n keys in Hebrew and English, theme-role classes, logical CSS properties and keyboard-operable native controls.
- The financial profile editor (`FinancialProfileSection` and `profileForm`) adds optional policy type, optional coverage amount and an opt-in renewal-reminder checkbox, with a client draft validation requiring a renewal date when the reminder is on.
- Tests added: `tests/unit/partners.test.ts` (13), `tests/unit/partnersRepo.test.ts` (13), `tests/unit/partnerRoutes.test.ts` (14), `tests/unit/insuranceReminders.test.ts` (9) and `tests/unit/insuranceRemindersCronRoute.test.ts` (5); extended `financialProfileSchema`, `financialProfileRepo`, `financialProfileRoutes`, `financialDashboard` and `taskRemindersCronRoute`. Full suite: 205 files / 2,441 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the new partner and insurance UI was not viewed in a browser at 360px/tablet/desktop, RTL/LTR or light/dark because no signed-in session fixture is available; live cron mail delivery still requires a deployed `CRON_SECRET`, verified sender and scheduler.

## Step 41 implementation record: opt-in verified rate-change and mortgage reset alerts (implemented 2026-12-24)

**Status:** implemented 2026-12-24 and all automated checks pass. See the checklist entry for Step 41. See `docs/SECURITY.md` for the security and retention rules.

### Public verified rate changes

- `src/lib/rateSubscriptions.ts` defines watched sources (`prime`, `average_indexed`, `average_nonIndexed`), per-table valid term buckets, watch keys, source URLs, verified snapshot building, change detection, threshold matching and digest-slot rules. Only snapshots with status `ok`, a valid rate and a real date enter comparison; stale or unavailable sources are dropped before comparison, so a fallback can never look like a publication. The first observation per watch key is a baseline; an unchanged value or older as-of date produces no alert; a corrected value on the same as-of date alerts once under a key that includes the old and new values.
- `src/server/alerts/schema.ts` and `repo.ts` own `rate_subscriptions`, `rate_change_publications`, `rate_change_events`, `rate_change_deliveries` and `alert_preferences`. A user has at most one active watch key row and 50 subscriptions; re-consenting keeps the row id but resets consent time, token and digest slot. Delivery claims are unique per subscription and event with a 15-minute claim TTL and 3-attempt cap. `publicRateSubscription` strips the owner id and unsubscribe token before returning to the browser.
- `POST /api/rate-subscriptions` requires explicit consent, rejects tiny positive thresholds instead of rounding them to zero, validates source/bucket combinations strictly, rate-limits writes and audits ids, source, bucket, threshold, frequency and status only. `GET` lists only the caller's public rows; `DELETE /api/rate-subscriptions/:id` is session-owner scoped and retains the row as `unsubscribed`.
- `src/server/notifications/rateSubscriptions.ts` records every verified snapshot, loads the owner's account address and locale, checks the threshold and daily digest slot, claims each event, re-reads the subscription before sending, and builds one digest with old and new percentages, percentage points, as-of date, official classification, source link, disclaimer that a benchmark change does not automatically change a contract, preferences link and one-click unsubscribe link. Sent and failed counts, retries and the per-sweep message limit are returned as counts only.
- `GET /api/rate-subscriptions/unsubscribe?token=...` stops the subscription and redirects to `/profile?alerts=rate-unsubscribed#profile-alerts` in the subscription language (or `rate-already`, `invalid`).

### Saved-offer and personal mortgage alerts

- Saved-offer rate-expiry emails now read `alert_preferences` (default on), create a token on first use, skip groups who opted out, and include `GET /api/rate-alerts/unsubscribe?token=...`. `GET/PUT /api/alert-preferences` reads and updates the session user's boolean and audits the change without exposing the token.
- Financial profile mortgages gained optional `resetReminder` (boolean, false for legacy rows); enabling it requires a reset date, enforced both in the client form model and the server schema. Saving a profile syncs `mortgage_reset_reminders` via `src/server/alerts/mortgageRepo.ts`: one row per opted-in entry with a valid date, removed on opt-out, re-armed when the date changes, cancelled when the date has passed. The row stores only label, date, locale, token and delivery state, never balances, rates or payments.
- `src/lib/mortgageReminders.ts` holds the date-only 30-day window, past-date rule, claim TTL, attempt cap and idempotency key. `src/server/notifications/mortgageReminders.ts` claims due rows atomically, recovers stale claims, cancels past pending rows, retries failures to 3 attempts, treats missing or invalid email as a failed attempt, and sends only to the account address using the account locale. The email has the label, entered date and links only.
- `GET /api/mortgage-reminders/unsubscribe?token=...` cancels the row, flips the saved profile entry's flag off and redirects with the same status pattern.
- Both new sweeps are POST-only, gated by `CRON_SECRET` with a constant-time compare (503 unset, 401 wrong, generic 500), return counts only with `no-store`, and are added as `if: always()` steps to `.github/workflows/shop-reconcile.yml`.

### Account deletion and checks

- `ACCOUNT_OWNED_COLLECTIONS` now includes `partner_referrals`, `insurance_renewal_reminders`, `rate_subscriptions`, `rate_change_deliveries`, `alert_preferences` and `mortgage_reset_reminders`; `docs/SECURITY.md` documents the collections, access rules and audit actions.
- `AlertsPanel` on `/profile` manages rate subscriptions (source, bucket, threshold, frequency, language, explicit consent), lists active/unsubscribed rows with consent dates, toggles the saved-offer preference, and links to the mortgage section. New strings live under `alerts` in `he.ts` and `en.ts`.
- Tests added: `tests/unit/rateSubscriptions.test.ts` (10), `tests/unit/mortgageReminders.test.ts` (8: pure rules plus both bilingual emails), `tests/unit/alertRoutes.test.ts` (12), `tests/unit/rateSubscriptionsNotify.test.ts` (9), `tests/unit/mortgageRemindersNotify.test.ts` (8), plus an offline-preference case in `rateAlertsNotify.test.ts` and extended `financialProfileSchema`, `financialProfileRoutes` and `taskRemindersCronRoute`. Full suite: 210 files / 2,489 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the new alert panel and reset-reminder checkbox were not viewed in a browser at 360px/tablet/desktop, RTL/LTR or light/dark because no signed-in session fixture is available; live cron mail delivery still requires a deployed `CRON_SECRET`, verified sender and scheduler.

## Step 42 implementation record: configurable case feedback surveys and scoped advisor reports (implemented 2026-12-24)

**Status:** implemented 2026-12-24 and all automated checks pass. See the checklist entry for Step 42. See `docs/SECURITY.md` for the security and retention rules.

### Case feedback surveys

- `src/server/crm/surveys.ts` validates survey configuration with strict Zod schemas: title, optional intro, milestone allowlist (`intake`, `documents`, `offer`, `submission`, `closing`, `general`), retention allowlist (30, 90, 180 or 365 days), and 1 to 10 questions of type rating (integer 1 to 5), single choice (2 to 6 unique options) or free text (up to 1000 characters), with unique question ids. `validateSurveyAnswers` checks submitted answers against the survey, rejects unknown or duplicate questions, wrong types, out-of-range ratings, unknown options and blank text, and requires every required question. `retentionExpiresAt` starts at submission time; `isResponseActive` treats the exact expiry instant as expired.
- `aggregateSurveyResponses` filters to active responses, rounds rating averages to two decimals, counts choice options (including zero counts) and text answers, ignores answers that do not match a typed question, and flags responses or per-question samples below 5 as small and not representative. `responseRatePercent` returns null when there are no surveys and otherwise rounds to one decimal.
- `src/server/crm/surveysRepo.ts` recomputes case access on every call. The assigned advisor and admins create, edit, close, reopen and delete surveys on non-revoked cases; collaborators read and view results; the client owner sees questions and a submitted flag only. Results and the responses endpoint are never returned to the client role. Configuration edits are refused after a response exists (`locked`); status close and reopen still work. One response per survey is enforced by a unique index and a pre-insert check; consent is required; a closed survey or revoked case refuses answers. Responses snapshot `expiresAt`, expired rows are filtered on every read and purged (plus a MongoDB TTL index), and the client can answer again only after an old response expired and was purged. Anonymous responses never return the client's name, email or id from the API.
- Routes: `GET/POST /api/advisor-cases/[id]/surveys`, `GET/PATCH/DELETE /api/surveys/[id]`, `GET/POST /api/surveys/[id]/responses`. Writes are rate-limited (60/min survey writes, 20/min response submits). Audit actions `crm.survey.create`, `crm.survey.update`, `crm.survey.delete` and `crm.survey.response.submit` record ids, milestone, retention days, question count, status, attribution flag and counts only; never titles, prompts, answers or client identity.

### Scoped advisor reports and export

- `src/server/crm/reports.ts` holds the pure report model and CSV writer. `buildAdvisorReport` counts non-revoked cases by stage, open and overdue tasks (due strictly before `now`; exactly due is not overdue), accepted cases and average days from creation to acceptance (clamped at zero), completed stage durations from consecutive stage changes with valid timestamps (never guessing an unrecorded initial stage), and survey totals, answered count, response rate, response count, rating average and choice/text answer counts from active responses, each with small-sample flags where applicable.
- `src/server/crm/reportsRepo.ts` loads only non-revoked cases in scope: all cases for admins, assigned or collaborated cases for advisors. Tasks, surveys and active responses are loaded only for those case ids, and expired responses are excluded and purged. `reportToCsv` flattens the same report object returned by the JSON endpoint, writing null as an empty value and quoting fields with commas or quotes.
- Routes: `GET /api/advisor-reports` returns the scoped report with its scope label and generation time; `GET /api/advisor-reports/export` uses the same session role check, the same scope query and the same report builder, is rate-limited (30/min), records `crm.report.export` with scope and counts only, and returns a CSV attachment with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`. A signed-out or client caller gets 401/403 on both routes, so the export cannot widen access.

### UI, purge and verification

- `CaseSurveysPanel` in the advisor case detail creates surveys with a question builder, closes/reopens, deletes with inline confirmation, and expands aggregate results plus attributed responses with the small-sample notice. `ClientSurveysPanel` in the client deal workspace lists surveys on non-revoked shares of the selected mix, shows submitted and unavailable states, and renders an accessible rating, choice, text, attribution and explicit-consent answer form. `ReportsPanel` on `/advisor` shows the scoped report with the current scope, small-sample markers and a CSV export link. All new strings live under `surveys` and `advisorReports` in `src/i18n/he.ts` and `src/i18n/en.ts`; new `crm.errors` keys cover survey failures.
- Deleting a saved mix removes its case surveys and responses; account deletion removes surveys on removed cases and surveys where the account was the client, while a survey created by a deleted advisor on another user's active case stays with the opaque creator id. `docs/SECURITY.md` documents both collections, access, retention, anonymity, report scope and audit rules.
- Tests added: `tests/unit/surveys.test.ts` (12), `tests/unit/surveysRepo.test.ts` (9), `tests/unit/surveyRoutes.test.ts` (8), `tests/unit/reports.test.ts` (5), `tests/unit/reportsRepo.test.ts` (1) and `tests/unit/reportRoutes.test.ts` (5). Full suite: 216 files / 2,529 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the new survey panels and reports panel were not viewed in a browser at 360px/tablet/desktop, RTL/LTR or light/dark because no signed-in session fixture is available.

## Step 43 implementation record: secure versioned API and verified integrations (implemented 2026-12-24)

**Status:** implemented 2026-12-24 and all automated checks pass. See the checklist entry for Step 43 and `docs/API.md` for the public contract.

### Contract, credentials and idempotency

- `src/server/api/contract.ts` is the pure contract: `API_VERSION = 'v1'`, allowlisted scopes (`mixes:read`, `cases:read`, `cases:workflow`, `tasks:write`, `reports:read`), `mfk_` secrets with 43 base64url characters from 32 random bytes, SHA-256 hashing, 12-character display prefix, `Authorization: Bearer` or `X-API-Key` extraction (a malformed Authorization header is refused rather than falling through), canonical JSON request hashing, 8-100 character idempotency keys, 24-hour idempotency TTL, read limit 120/min and write limit 60/min, and the published endpoint allowlist.
- `src/server/api/credentialsRepo.ts` stores credentials in `api_credentials` with only the token hash and display prefix. Only an admin can create, rotate or revoke through `requireAdminSession` routes; the secret is returned once on create or rotate. Each owner can hold at most 20 active credentials. Authentication compares hashes in constant time, refuses revoked or orphaned keys, reloads the owner account and live role on every request, and updates `lastUsedAt`. Listing returns metadata without secrets or hashes.
- `src/server/api/idempotencyRepo.ts` stores writes in `api_idempotency_keys` with a unique credential and key pair. A claim is completed with the 201 response body and expires after 24 hours; a matching retry replays the stored response, a different request hash is a conflict, a concurrent duplicate is in progress, and a failed request releases the claim. `deleteApiIdempotencyForUser` removes cached responses during account deletion.
- `src/server/api/http.ts` holds the shared authorization wrapper, stable success and error envelopes (`apiVersion`, `requestId`, `error.code`), `Cache-Control: no-store`, `X-Request-Id`, `X-API-Version`, per-credential rate limits, strict JSON body reading and failure logging that records only the operation, request id, credential id and error class name.

### Routes

- Admin routes: `GET/POST /api/admin/api-credentials`, `DELETE /api/admin/api-credentials/[id]`, `POST /api/admin/api-credentials/[id]/rotate`. Writes are rate-limited (30/min per admin) and audited as `api.credential.create`, `api.credential.rotate` and `api.credential.revoke` with scope counts, owner id and changed flag only.
- v1 routes: `GET /api/v1` (scopes, live owner role, endpoint allowlist), `GET /api/v1/mixes`, `GET /api/v1/mixes/[id]/summary`, `GET /api/v1/cases`, `GET /api/v1/cases/[id]`, `PATCH /api/v1/cases/[id]`, `POST /api/v1/cases/[id]/tasks` and `GET /api/v1/reports`. Mix routes need only `mixes:read`; case, workflow, task and report routes require an advisor or admin owner. `PATCH` records the existing `crm.case.stage`, `crm.case.next_action` and `crm.case.assign` audits with `source: 'api_key'` and credential id. `POST` requires `Idempotency-Key`, replays stored responses with `Idempotent-Replayed: true`, releases claims on failure and records `crm.task.create` with ids, priority, status and due/reminder flags only.
- External integrations: none were added. SmartNPV, bank and other providers were not integrated because no verified need, contract support and authorization exist. No sample credentials, undocumented endpoints or simulated bank/provider receipts were introduced.

### Purge, docs and verification

- `src/server/auth/deleteAccount.ts` now purges `api_idempotency_keys` and `api_credentials` with the account, so deleted users cannot keep using a key.
- `docs/API.md` documents authentication, scopes, endpoints, request and response shapes, error codes, idempotency, rate limits, logging redaction, credential lifecycle, v1 compatibility and the deferred-provider decision. `docs/SECURITY.md` documents both collections, API access rules, audit actions and negative tests.
- Tests added: `tests/unit/apiContract.test.ts` (8), `apiCredentialsRepo.test.ts` (7), `apiAdminRoutes.test.ts` (4) and `apiV1Routes.test.ts` (13), covering hash-only storage, one-time secrets, role reload, rotation/revocation, cap, idempotent claim/replay/conflict/expiry, purge, admin session gate, missing and invalid keys, scope and role checks, rate limits, stable envelopes, failure mapping and redacted logs.
- Full suite: 220 files / 2,561 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the admin and v1 routes were tested through route handlers and the in-memory Mongo repository, not against a live HTTP server or in a browser. No API management UI was added in this step.

## Step 44 evaluation record: read-only AI assistant (evaluated 2026-12-24; deferred by user decision)

**Status:** evaluated and deferred by user decision. Step 44 stays open; no AI provider, key, dependency, route, collection or UI was added.

### Evaluation

- Feasible scope: an optional, opt-in, read-only explainer for the user's own selected saved mix or saved comparison and the visible calculator scenario. Grounding sources already exist: owner-scoped `saved_mixes` and `saved_comparisons`, the shared calculation engine (`computeTrackResult`, `sumTotals`, `paymentComposition`, `mixAnalysis`), documented assumptions already in Hebrew and English, and rate snapshots with source, as-of and stale labels. Every figure can be recomputed on the server from stored inputs.
- Excluded by default: financial profile (income, pension, insurance), cases, notes, documents and account identity. Main risks: hallucinated figures, prompt injection in the question, third-party transfer of scenario data and cross-account reads.
- Proposed shape if resumed: a server-only `src/server/assistant/` module (owner-scoped grounding loader that strips labels and personal data, fixed prompt with untrusted question text, response validation that maps cited fact ids and numbers to server facts, timeout and rate limit, no stored conversations, per-request explicit consent, `503` when no key is configured), a signed-in route `POST /api/assistant/explain`, and an opt-in panel in the calculator and compare pages with Hebrew and English keys, logical CSS and theme tokens. No save, edit, email, share or submit actions. A later click-to-fill proposal would only fill the local calculator after explicit confirmation and use the shared engine, with the normal save flow.
- Provider check for a future resume (checked 2026-12-24): Anthropic Claude Haiku 5.5 costs $0.10 input and $0.50 output per million tokens for prompts up to 100,000 tokens (Anthropic pricing page read 2026-12-22). Anthropic states API inputs and outputs are not used for training by default and default API retention deletes them within 30 days except covered arrangements; zero data retention requires a separate agreement, not the default (Anthropic privacy center pages checked 2026-12-24). No sample credentials or undocumented endpoints. Hebrew and English answer quality still needs a fixed-question check before enabling.
- Decision: the user chose not to build now and asked to keep Step 44 open and move to Step 45. The user's noted preference for a future first slice is explanations plus click-to-fill proposals (local calculator fill only, explicit confirmation on the shared engine, never an automatic save).

### Checks and files

- No files changed for Step 44. No provider account was created, no key was requested or stored, and no dependency was added.

## Step 45 implementation record addendum: admin buyer receipt resend (implemented 2026-12-24)

**Status:** implemented 2026-12-24 after the Step 44 deferral. Step 45 stays open for its legal, pricing and deployment items.

### What changed

- `src/server/shop/adminActions.ts`: new admin-only `resendOrderReceipt` server action. It re-checks `requireAdminSession`, requires a reference and `confirm=yes`, refuses a missing or unpaid order, is a no-op when `receiptNotifiedAt` is already set, calls `notifyPaidOrder`, records `shop.order.receipt` (reference id and `source: admin` only) after the mailer accepts the message, and refreshes both admin order pages. A `skipped` or `not_found` result throws a short error and writes no audit.
- `src/server/audit/log.ts`: added the `shop.order.receipt` audit action.
- `src/features/shop/adminOrder.ts`: `AdminOrderView` now carries `receiptNotifiedAt` as an ISO string or null.
- `src/features/shop/AdminOrders.tsx`: the order card shows the receipt state. When the receipt was never sent and server mail is configured, it shows an explicit-confirmation form calling the action; when mail is off it shows a short unavailable note. Both the Hebrew and English admin pages pass `canSendMail()` as `mailConfigured`.
- `src/i18n/he.ts` and `src/i18n/en.ts`: `shop.admin.receiptTitle`, `receiptSentAt`, `receiptIntro`, `receiptConfirm`, `receiptAction` and `receiptMailDisabled` in both languages.
- `docs/SECURITY.md`: the audit line now names the receipt resend action and its reference-only metadata.

### Checks

- Focused unit run: `shopAdminActions.test.ts` (36, 6 new receipt cases), `shopFulfillment.test.ts` (13, 1 new view case), `i18nKeyParity.test.ts` (6): 55 tests pass.
- Full suite: 220 files / 2,568 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the updated admin card was not viewed in a signed-in browser at 360px, RTL/LTR or light/dark, and no real buyer receipt was sent in this step because that needs a live mail sender and a paid order.

## Step 45 implementation record addendum: online cancellation notice (implemented 2026-12-24)

**Status:** implemented 2026-12-24. Step 45 stays open for its legal, pricing, refund, invoice and deployment items.

### What changed

- `src/features/shop/cancellation.ts`: pure strict schema and parser for the cancellation notice (full name 2 to 120 characters, ID number 5 to 9 digits after stripping hyphens and spaces, order reference 8 to 80 characters, optional reason up to 500 characters, locale `he` or `en`, optional honeypot). Control characters, angle brackets and unknown keys are refused.
- `src/server/shop/types.ts` and `src/server/shop/repo.ts`: `ShopOrderDoc.cancellationRequests` holds each notice (`receivedAt`, `name`, `idNumber`, `reason`, `locale`). `addShopCancellationRequest` appends to a paid, unrefunded order only and returns false otherwise.
- `src/app/api/shop/cancellation/route.ts`: public, POST-only route with a 10-per-hour per-IP rate limit, honeypot, strict validation, paid-only lookup, `order_not_found` / `already_refunded` responses, reference-only audit (`shop.order.cancellation`, `source: online`) and a best-effort confirmation mail. Error logs carry the error name only.
- `src/server/mail/shopCancellation.ts` and `src/server/shop/notify.ts`: localized buyer confirmation (`notifyCancellationReceived`) sent only to the order's stored buyer address when mail is configured. `buildReceiptEmail` now receives the language-specific cancellation URL and adds the 14-day notice, link, email, phone, registered mail address and required name and ID number details.
- `src/features/shop/ShopCancellation.tsx`, `src/app/(he)/shop/cancellation/page.tsx` and `src/app/(en)/en/shop/cancellation/page.tsx`: bilingual form page with the channels and notice details, localized errors and a success panel.
- `src/views/HomePage.tsx`: prominent dedicated cancellation link on both home pages, next to the other channels and the details the notice must include (section 14I(b) and the disclosure duties summarised by the sources checked 2026-12-24).
- `src/features/shop/ShopProduct.tsx`, `src/components/layout/Footer.tsx`: links from the product returns details and the shop footer.
- `src/features/shop/adminOrder.ts` and `src/features/shop/AdminOrders.tsx`: admin order card shows each notice (received date, name, ID number, reason) and points to the existing refund form; no automatic refund and no new admin action.
- `src/server/audit/log.ts`: added `shop.order.cancellation`.
- `src/i18n/he.ts` and `src/i18n/en.ts`: `shop.cancellation.*`, `shop.admin.cancellation*`, `shop.email.cancellation.*` and the receipt cancellation keys in both languages.
- `docs/SECURITY.md`: order retention row, audit line and negative-test line updated for the notice fields and audit metadata.

### Checks

- Focused unit run: `shopCancellation.test.ts` (8), `shopCancellationRoute.test.ts` (10), `shopReceipt.test.ts`, `shopNotify.test.ts` (22), `shopFulfillment.test.ts`, `shopOrderRepo.test.ts` (17), `shopAdminActions.test.ts` (36), `i18nKeyParity.test.ts`, `shopSizes.test.ts`: 123 tests in 9 files pass.
- Not checked: the cancellation pages, home band, footer link and admin notice block were not viewed in a browser at 360px, RTL/LTR or light/dark. No real buyer confirmation was sent (needs a live mail sender). The Hebrew and English legal wording follows the statute summaries checked 2026-12-24 but has not been reviewed by a lawyer, and the stored name and ID number depend on the open order retention decision.

## Step 45 implementation record addendum: partial refunds (implemented 2026-12-25)

**Status:** implemented 2026-12-25. Step 45 stays open for its legal, pricing, fee, invoice and deployment items.

### What changed

- `src/features/shop/refund.ts`: pure helpers parse positive ILS amounts with at most two decimals into integer agorot, reject zero/negative/malformed/out-of-range values, total recorded refunds and report the remaining refundable amount, validate attempt ids and build `PayPal-Request-Id` as `refund-<captureId>-<attemptId>`.
- `src/server/shop/types.ts`: `ShopOrderRefund` records one accepted refund (`refundId`, `status`, `amount`, `currency`, `requestId`, `refundedAt`, `byEmail`); `ShopOrderDoc.refunds` stores history oldest first. The older order-level refund fields remain for legacy orders and are set only when fully refunded.
- `src/server/shop/paypal.ts`: `refundPayPalCapture` now requires an explicit amount and request id, sends `{ amount: { value, currency_code: 'ILS' } }` in the body and uses the supplied `PayPal-Request-Id`. Invalid amounts or missing request ids are refused before any network call.
- `src/server/shop/repo.ts`: `recordShopOrderRefund` atomically appends to `refunds` once per attempt request id or refund id, sets the legacy full-refund fields only when the cumulative total reaches the order total, and returns whether the order was fully refunded or the write was a duplicate/foreign/unpaid no-op.
- `src/server/shop/adminActions.ts`: `refundShopOrder` validates the admin session, reference, confirmation, attempt id and amount, refuses unpaid orders, missing captures, unconfigured PayPal and amounts above the remaining total, reuses one PayPal request id for a retried form, records only accepted refunds, hides reviews only on full refunds, and audits `shop.order.refund` with `refundStatus` and `fullyRefunded`.
- `src/features/shop/adminOrder.ts` and `src/features/shop/AdminOrders.tsx`: the admin view exposes refund history, refunded total, remaining refundable amount and a `fullyRefunded` flag (older full-refund rows are synthesized as one history entry). The admin card renders the history and a number field for the ILS refund amount up to the remaining total, with the explicit confirmation checkbox.
- `src/app/(he)/admin/orders/page.tsx` and `src/app/(en)/en/admin/orders/page.tsx`: each page render supplies a random attempt id per order form via `refundAttemptIds`, so a double click or retry of the same rendered form uses the same PayPal idempotency key while a fresh form gets a new one.
- `src/i18n/he.ts` and `src/i18n/en.ts`: replaced the full-refund wording with partial-refund copy and added `refundRemaining`, `refundAmountLabel`, `refundedTotal` and `refundHistory` in both languages.
- `src/server/shop/types.ts` and `docs/SECURITY.md`: documented the refund history fields and kept the audit metadata minimal; no card data is stored or logged.

### Checks

- Focused unit run: `shopRefund.test.ts` (4), `shopPaypal.test.ts` (10), `shopAdminActions.test.ts` (40), `shopOrderRepo.test.ts` (18, including partial refunds keeping review eligibility and full refunds removing it), `shopFulfillment.test.ts` (16), `i18nKeyParity.test.ts` (6): 94 tests in 6 files pass.
- Full suite: 223 files / 2,607 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the updated admin refund form and history were not viewed in a signed-in browser at 360px, RTL/LTR or light/dark, and no real partial refund was issued through PayPal because buyer approval needs a live sandbox interactive session.

## Shop Phase 3 implementation record (2026-12-25)

Shop Phase 3 (product questions and the admin inbox) is implemented with the proposed defaults (any signed-in account can ask, one open question per account and product, editing clears the existing answer, a hidden question stays visible to its own author with a hidden marker, support tickets stay out of the inbox, and the inbox shows the four planned counts).

- `src/features/shop/questions.ts`: shared types (`ShopQuestionView`, `ShopQuestionsPayload`, `ShopInboxCounts`), bounds (600-character question, 1000-character answer, 100-character admin query), the status allowlist and the pure `canQuestionOpen` rule.
- `src/server/shop/questionSchema.ts` and `src/server/shop/questions.ts`: strict Zod schemas, per-account (5/hour) and per-IP (20/hour) limits, and the `shop_product_questions` repository. The collection stores the product slug, asker id and name/avatar snapshot, body, status, an `open` flag backed by a unique partial index on `(userId, productId)` where `open: true`, one `answer` object (`body`, `answeredBy`, `answeredAt`, `editedAt`) and timestamps. Public reads return published questions newest first capped at 50 plus the caller's own hidden question; hidden and deleted rows stay out of public reads. Author edit re-moderates and clears the answer; author delete clears text and answer; admin answer/edit, hide/unhide and soft delete are separate functions. Deleted authors are marked from the user collection like reviews; the row stores no contact data or IP.
- `src/server/shop/inbox.ts`: counts unanswered published questions, paid orders unfulfilled past the 24-hour urgency threshold, cancellation notices on paid orders not fully refunded, and paid orders with no accepted receipt, using the same conditions as the target pages. The inbox stores no state.
- `src/app/api/shop/products/[slug]/questions/route.ts` and `src/app/api/shop/questions/[id]/route.ts`: public GET, session-only POST with moderation and rate limits (401/400/409/422/429), author-only PATCH/DELETE with 404 on foreign or malformed ids, all `no-store`.
- `src/server/shop/adminActions.ts` and `src/server/audit/log.ts`: admin-only server actions `answerShopQuestionAction`, `hideShopQuestionAction`, `unhideShopQuestionAction` and `deleteShopQuestionAction` with `requireAdminSession`, strict validation and `checkText` on answers; audit actions `shop.question.answer`, `shop.question.hide`, `shop.question.unhide` and `shop.question.delete` record ids and flags only (never question, answer or asker text); all four admin question and inbox pages are revalidated.
- `src/features/shop/ShopQuestions.tsx`, `src/features/shop/useShopQuestions.ts` and `src/features/shop/ShopProduct.tsx`: product-page questions section below reviews with a labelled store reply block, ask/edit/delete forms, sign-in hint, hidden marker for the author and a confirmed delete dialog.
- `src/features/shop/AdminQuestions.tsx`, `src/features/shop/AdminInbox.tsx`, `src/features/shop/AdminShell.tsx` and the four pages under `src/app/(he)/admin/` and `src/app/(en)/en/admin/`: `/admin/questions` with status tabs and counts, product filter, debounced search, pagination and answer/hide/unhide/delete actions; `/admin/inbox` with the four counts linking to the handling pages; `inbox` and `questions` added to the admin navigation.
- `src/i18n/he.ts` and `src/i18n/en.ts`: `shop.questions`, `shop.admin.questions` and `shop.admin.inbox` keys plus the two nav labels in both languages.
- `docs/SECURITY.md`: added the `shop_product_questions` row (owner key, public fields, no contact data, deletion and audit rules).

### Security review for Phase 3

Question and answer text is server-validated, length-bounded and passes the same `checkText` filter as comments and reviews; all public text is rendered as plain text. Asker identity comes from the session, never the request. Public reads expose only the posted name/avatar snapshot, question text, dates, hidden flag and the store reply, never email, order reference, address or IP. Edit and delete are scoped to the session owner, and foreign or malformed ids answer 404. Admin actions re-check `requireAdminSession` and validate input inside each action. Audit records and logs carry ids, statuses and flags only. Account deletion keeps questions and answers under the posted name, marked as a deleted account, consistent with reviews.

### Checks

- Focused unit run: `shopQuestions.test.ts` (17, including the 24-hour inbox boundary, cancellation notices, missing receipts, the one-open race and hidden/author visibility), `shopQuestionRoutes.test.ts` (14), `shopQuestionAdminActions.test.ts` (7) and `i18nKeyParity.test.ts` (6): 44 tests in 4 files pass.
- Full unit suite: 226 files / 2,645 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the product-page questions section and the admin questions and inbox pages were not viewed in a signed-in browser at 360px in Hebrew RTL and English LTR, light and dark, because the e2e suite has no session fixture; no question or reply was sent from a real signed-in browser.

## Shop Phase 4 implementation record (2026-12-25)

Shop Phase 4 (marketing consent) is implemented with the proposed defaults. Marketing consent is its own collection and purpose, separate from price alerts, orders, profiles and CRM, and the admin broadcast now sends only to active marketing consent rows.

- `src/features/shop/marketingConsent.ts`: shared status type (`pending`, `active`, `withdrawn`), `MARKETING_POLICY_VERSION` (`shop-marketing-v1`), 7-day confirmation token TTL, per-IP (5/hour) and per-address (3/hour) limits, `readMarketingConsentStatus` (missing or unknown reads as `withdrawn`), `isMarketingMailable` and `marketingSubject` (adds the advertisement label once).
- `src/server/shop/marketingSchema.ts` and `src/server/shop/marketing.ts`: strict Zod opt-in input and the `shop_marketing_consents` repository. One row per normalised email with locale, status, server-stamped `consentAt`/`confirmedAt`/`withdrawnAt`, `policyVersion`, a 7-day confirm token, a stable withdrawal token, `lastBroadcastKey` and `broadcastClaimAt`. No account id, order reference, address, IP or browser id. Double opt-in: active resubscribe is a no-op; a pending or withdrawn row starts consent again with a rotated confirm token and keeps the old withdrawal token. Withdrawal is idempotent and kept as proof of refusal. Only exact `active` rows are claimed, once per broadcast key, with a 15-minute stale-claim retry and release on failure. Unknown stored statuses are never claimed and count as withdrawn.
- `src/server/mail/shopMarketing.ts`: confirmation mail and broadcast builder. Every broadcast carries the word "advertisement" (Hebrew: "פרסומת") in the subject line and at the start of the body, the store name and contact details, and the recipient's own withdrawal link; admin text is escaped. Locale copy lives under `shop.email.marketingConfirm` and `shop.email.marketingBroadcast` in both language files; the draft copy needs a lawyer review before real sends.
- `src/server/shop/marketingBroadcast.ts`: batched send to active marketing rows with a per-run key, claim/mark/release retry safety and the optional inline image (attached, no tracking pixel). No open or click tracking.
- `src/app/api/shop/marketing/route.ts`, `src/app/api/shop/marketing/confirm/route.ts` and `src/app/api/shop/marketing/unsubscribe/route.ts`: strict POST opt-in with per-IP and per-address rate limits, generic 202 for valid requests, 503 when mail is off; confirm and withdrawal links redirect to `/shop/bag?notify=marketing_confirmed|marketing_unsubscribed|marketing_invalid` without echoing the token; browser withdrawal uses POST with the locally saved token only (no session or email lookup).
- `src/features/shop/ShopMarketing.tsx`, `src/features/shop/marketingMemory.ts`, `src/features/shop/ShopBag.tsx` and `src/features/shop/ShopWishlist.tsx`: a separate opt-in form with its own email field and its own unchecked consent box inside the price-alert card (never bundled with the price-alert checkbox), consent copy naming the store and contact details, pending and active views, a withdrawal button using the saved token, and redirect notices on the bag and wishlist pages.
- `src/server/shop/subscriberActions.ts`, `src/server/audit/log.ts` and `src/features/shop/AdminSubscribers.tsx` with both admin subscriber pages: `/admin/subscribers` now has two tabs, a read-only price and stock alert list and a separate marketing tab with counts (`active`, `pending`, `withdrawn`), list and broadcast form. The form sends only to active marketing consent rows, requires the confirmation box naming the active marketing count, keeps the optional image and records audit action `shop.marketing.broadcast` with sent and failed counts only. No address, subject or message text enters the audit log or application logs.
- `src/i18n/he.ts` and `src/i18n/en.ts`: `shop.marketing`, `shop.admin.marketing`, `shop.email.marketingConfirm` and `shop.email.marketingBroadcast` keys in both languages.
- `docs/SECURITY.md`: added the `shop_marketing_consents` row (normalised email key, fields, withdrawal as the control, audit/log rules, consent text version, lawyer review open).

### Security review for Phase 4

Consent is explicit (`consent: true` in a strict schema that rejects unknown keys) and double opt-in: only `active` rows are ever mailed, and missing or unknown statuses fail closed as `withdrawn`. Marketing rows are not tied to accounts or orders and are never seeded from purchases, profiles, saved mixes, CRM or price alerts. Opt-in is rate-limited per IP and per normalised address; the response is a generic 202 so the endpoint cannot probe whether an address is subscribed, and the withdrawal token is returned only when a fresh confirmation mail was sent. Confirm and withdrawal links use unguessable tokens and never echo the token after redirecting. Withdrawal needs the row's own token; there is no email or session lookup for marketing consent. Admin sends re-check `requireAdminSession`, validation, the confirmation box, mail configuration and a non-empty active list inside the action; every marketing mail is labelled as an advertisement, names the sender details and carries a simple free withdrawal link, per section 30A. Audit records and logs carry counts only, never an address, subject or message text.

### Checks

- Focused unit run: `shopMarketing.test.ts` (11, including the 7-day token expiry, unknown-status fail-closed reads, idempotent confirm and withdraw, token rotation and stable withdrawal token, active-only claims, stale claim retry and release), `shopMarketingRoutes.test.ts` (12), `shopMarketingBroadcast.test.ts` (12, including the advertisement label in Hebrew and English, sender details, escaping and the withdrawal link), `shopSubscriberAction.test.ts` (8, audit action and counts only) and `i18nKeyParity.test.ts` (6): 49 tests in 5 files pass.
- Full unit suite: 229 files / 2,681 tests pass; `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the new opt-in card on `/shop/bag` (and the wishlist modal), the redirect notices and the two-tab `/admin/subscribers` page were not viewed in a browser at 360px in Hebrew RTL and English LTR, light and dark (the admin side needs a signed-in session fixture); no real confirmation or marketing mail was sent because mail sending is not configured in tests; the Hebrew and English consent and advertising copy has not been reviewed by a lawyer.


## Shop Phase 5 implementation record (2026-12-26)

Shop Phase 5 (buyer profile order view and hardening pass) is implemented with the proposed defaults. No new collection, no new dependency, no change to checkout, payments, consent or order state.

- `src/features/profile/purchaseHistoryView.ts`: `toPurchaseHistoryOrders(orders, productImages)` returns one view per paid order with its lines (photo, name, size, quantity, unit price, compare-at price only when above the charged price, line total), money (stored `subtotal` or the sum of stored line totals on legacy orders, discount only when stored, stored shipping and total), fulfilment status and status history without admin emails, carrier and tracking text, normalized refunds with totals from `refundProgress` (legacy whole-order refunds become one synthetic row), and the cancellation notice count plus latest received date only (never name, ID number or reason).
- `src/features/profile/PurchaseHistory.tsx`, `src/features/profile/ProfilePage.tsx`, `src/app/(he)/profile/page.tsx`, `src/app/(en)/en/profile/page.tsx`: one card per order with line rows, totals block, tracking block, order progress, refunds summary and notice line; search covers reference, product names and tracking number; status filter and 6-per-page paging stay; cancellation link and returns information are shown. Both pages still load only the session user's own orders through `listBuyerPaidShopOrders`.
- `src/server/securityHeaders.ts`: added `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()` and `Cross-Origin-Opener-Policy: same-origin-allow-popups`; the general CSP stays deferred as documented.
- `src/server/http/jsonBody.ts`: `readJsonBody(request, maxBytes)` rejects a declared or actual oversized body with 413 and malformed JSON with 400 without changing valid responses. Applied with the 16 KB cap to contact, price alerts, marketing opt-in, stock notifications, cancellation, analytics, discount preview and review vote routes, and with the 64 KB cap to checkout; the token unsubscribe POST routes use the same cap and treat an invalid body as a missing token.
- Rate limits added through `consumeRateLimit`: `POST /api/shop/orders/claim` (per signed-in user, 10/hour), `GET /api/shop/paypal/return` and `/cancel` (per IP, 60/10 min), and the token confirm/unsubscribe links for price alerts, stock notifications and marketing consent including marketing POST (per IP, 30/10 min). Tokens are still never echoed.
- `e2e/fixtures/session.ts` and `e2e/fixtures/index.ts`: test-only `signedIn` fixture with a `sessionRole` option. It creates a throwaway account through the public sign-up endpoint (waiting once on a 429 using `x-retry-after`), keeps the session cookie in the Playwright context, can set the role in `user` and seed `shop_orders` / `shop_addresses` directly in the e2e Mongo database only when the database name ends in `_e2e` (or `E2E_SEED_DB=1`), skips with a clear reason when no session or database is available, and removes its seeded rows, sessions, account rows and user after the test. No app route, backdoor or dependency was added.
- `e2e/pages/ProfilePage.ts`, new `e2e/pages/GatedAreasPage.ts` and new `e2e/tests/ui/signedInShop.spec.ts`: signed-in buyer profile checks (order card, totals, discount, tracking, refunds, notice, cancellation link, seeded address, search, no admin email or notice identity in the page, role gate from `/advisor` and `/admin/questions` to `/client`) in Hebrew RTL and English LTR, light and dark, at 360/768/1440, plus an admin smoke of `/admin/questions`, `/admin/inbox`, `/admin/subscribers`, `/admin/orders`, `/advisor` and `/client` in both locales, themes and widths.
- `src/i18n/he.ts` and `src/i18n/en.ts`: `shop.purchaseHistory*` keys for the totals, tracking, progress, refunds, notice wording and updated search placeholder in both languages.
- `docs/SECURITY.md`: added the Phase 5 hardening section (headers, body caps, rate limits, profile read projection and fixture guard).

### Checks

- Focused unit run: `purchaseHistory.test.ts` (11), `securityHeaders.test.ts` (6), `jsonBody.test.ts` (7), `shopOrderClaimRoute.test.ts` (4), `shopPaypalReturnRoutes.test.ts` (4), `shopPriceAlertRoutes.test.ts` (13), `shopStockNotifyRoutes.test.ts` (13), `shopMarketingRoutes.test.ts` (13), `shopCancellationRoute.test.ts` (10), `i18nKeyParity.test.ts` (6) pass.
- Signed-in Playwright pass with the guarded local `_e2e` database: `signedInShop.spec.ts` 2/2 pass (profile matrix, search, role gate; admin smoke). Screenshots of the profile at 360px Hebrew dark, 360px English light and 1440px Hebrew light, and the admin inbox and questions pages at 360px Hebrew dark, were viewed in this pass.
- Full unit suite, `npm run typecheck`, `npm run lint` and `npm run build` results are recorded in `summary.txt` for this change.
- Not checked: no real mail was sent; the lawyer review of the cancellation and marketing copy remains open; the general CSP and the remaining Step 45 items stay open. The signed-in fixture writes only to a `_e2e` database (or `E2E_SEED_DB=1`) and skips otherwise, so CI and local runs without that database keep the earlier browser coverage only.


## Signed-in browser verification follow-up (2026-12-26)

After Phase 5 added the guarded signed-in fixture, the previously unverified signed-in and gated screens were checked in a browser where the `_e2e` database and no-mail sign-up are available. No new dependency, collection, route or app behavior was added beyond one layout fix found by the pass.

### Fixture and page objects (test only)

- `e2e/fixtures/session.ts`: added `seedMarketingConsent` (`shop_marketing_consents`), `seedMix` (`saved_mixes`) and `seedCase` (`advisor_cases`) to the same throwaway account helper, with the same `_e2e` database guard and cleanup of every inserted row. The fixture is never imported by app code.
- New `e2e/pages/ShopQuestionsPage.ts` and `e2e/pages/AdminQuestionsPage.ts`; extended `e2e/pages/GatedAreasPage.ts` (marketing tab and counts, remaining admin titles, client and advisor panels) and `e2e/pages/ShopPage.ts` (bag marketing card). Selectors stay in page objects.
- New `e2e/tests/ui/signedInVerification.spec.ts` (4 tests) and extended `e2e/tests/ui/signedInShop.spec.ts` admin smoke.

### What was verified in the browser

- Phase 3 question round trip: a signed-in buyer asks a question on `/shop/products/bought-the-dip` at 360px in Hebrew dark; an admin answers it on `/en/admin/questions` at 1440px in English light; the buyer reloads the English product page at 768px in English light and sees the store reply. No horizontal overflow at each step.
- Phase 4: the bag marketing card is visible with a bag item at 360px Hebrew dark and 768px English light. The admin smoke opens the marketing tab on `/admin/subscribers` in both languages, themes and the 360/768/1440 matrix, sees the seeded active, pending and withdrawn counts, the unchecked consent confirmation and the active address in the list, and no overflow. Because e2e runs with mail off, the card shows the unavailable state; the opt-in submit, confirmation mail and withdrawal flows were not exercised in a browser.
- Admin smoke now also covers `/admin/products`, `/admin/discounts`, `/admin/reviews` and `/admin/analytics` in addition to `/admin/questions`, `/admin/inbox`, `/admin/subscribers`, `/admin/orders`, `/advisor` and `/client`.
- Client workspace with a seeded saved mix and case: `/client` and `/en/client` render the deal overview, case notes, advisor share panel, client tasks, client documents, client bank letters panel, client surveys, document library, support tickets and partner directory in Hebrew dark 360, Hebrew light 768, English light 1440 and English dark 360 with no overflow.
- Advisor workspace (admin account) with a seeded saved mix and case: `/advisor` and `/en/advisor` render the workspace, personal task dashboard, advisor reports, pipeline editor, document library, admin partners panel and case list, and after opening the case the detail header, deal, notes, tasks, documents, bank letters and surveys panels, in the same four-state matrix with no overflow.

### Layout bug fixed

- `src/features/crm/AdvisorCrmWorkspace.tsx`: the case grid had no explicit mobile column (`grid gap-6 lg:grid-cols-3`), so the implicit column sized to the longest client email and pushed the advisor page 57px wider than a 360px screen. Changed to `grid grid-cols-1 gap-6 lg:grid-cols-3`, added `min-w-0` on the case list and detail wrappers, and set the long client email in the list to block truncation. `src/features/crm/CaseDetailPanel.tsx`: the case header email now uses `break-all`, so a long address wraps inside the header instead of overflowing. The advisor browser test fails at 360px without this fix and passes with it.

### Checks

- `npx playwright test signedInVerification.spec.ts --project=ui-chromium` with the guarded local `_e2e` database: 4/4 pass. `signedInShop.spec.ts`: 2/2 pass.
- Full unit suite: 231 files / 2,707 tests pass. `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: the marketing opt-in submit/confirm/withdrawal flow and admin broadcast (mail is off in e2e); deep CRM write flows (case creation, task edits, document upload, bank letter approval and export, survey answer, partner referral); Step 30 report generation/export flows; Step 41 alert panel; Step 43 API routes in a live session; real mail delivery and the lawyer review of the cancellation and marketing copy. The signed-in specs still skip with the fixture's reason when the guarded `_e2e` database is unavailable or mail requires verification.


## Browser verification follow-up 2: reports, alerts and case writes (2026-12-26)

Adds to the follow-up above. No app source, route, dependency or collection changed in this pass.

- `e2e/pages/ReportDialogPage.ts` and new `e2e/tests/ui/reports.spec.ts` (2 tests): calculator report dialog at 360px Hebrew dark (yearly checked, monthly and advisor off, then turned on; dialog fits with no horizontal overflow) downloads `makeyev-report-mix-*.html` containing the Hebrew RTL report, yearly and monthly schedule headings, advisor metrics heading and assumptions heading; comparison report dialog at 768px English light downloads `makeyev-report-compare-1on1-*.html` containing the English LTR report, highlights and assumptions. Report open-in-new-tab and print were not clicked in the browser.
- `e2e/pages/ProfilePage.ts` and the new `signed-in profile alerts` test in `signedInVerification.spec.ts`: on `/profile` at 360px Hebrew dark the Step 41 panel shows its empty list; subscribing with threshold 0.25 and consent adds one row with an unsubscribe button; unsubscribing removes the button and keeps the row as proof, and the unsubscribed row still renders on `/en/profile` at 768px English light with no overflow. Mail delivery and token links stay unit/route checked.
- Case-note write flow: on `/en/client` at 768px English light a client adds a case note, edits it and deletes it through the confirmation dialog; the empty state returns and there is no overflow.
- Task write flow: on `/en/advisor` at 1440px English light an admin with a seeded case creates a task, marks it complete (the reopen button appears) and deletes it. The task test seeds a separate synthetic client id because the app correctly refuses a task owner who is the case client.
- `e2e/fixtures/session.ts` cleanup now also removes child rows of seeded cases (`advisor_tasks`, `case_document_checklist`, `case_document_files`, `case_bank_letters`, `case_submission_events`, `case_surveys`, `case_survey_responses`) and rows created by the throwaway account in `case_notes`, `rate_subscriptions` and `alert_preferences`, so repeated local runs stay clean.

### Checks

- `npx playwright test reports.spec.ts signedInVerification.spec.ts signedInShop.spec.ts --project=ui-chromium` with the guarded local `_e2e` database: 11/11 pass.
- Full unit suite: 231 files / 2,707 tests pass. `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: report open-in-new-tab and print; email delivery and token links for alerts; marketing opt-in submit/confirm/withdrawal and admin broadcast (mail off in e2e); document upload/download, bank letter approval/export, survey create/answer, partner referral, case creation and document library editing in a browser; Step 43 API routes in a live session; real mail and the lawyer reviews.


## Browser verification follow-up 3: case documents and bank letters (2026-12-26)

Adds to the follow-ups above. No app source, route, dependency or collection changed in this pass.

- New `e2e/tests/ui/crmWrites.spec.ts` (2 tests) and additions to `e2e/pages/GatedAreasPage.ts`.
- Case document flow at 1440px English light on `/en/advisor` with a seeded case: the panel shows its empty list; the advisor requests a payslip document (one item, status Requested); uploads a 1x1 PNG (filename shown, status Received); downloads the file and the downloaded bytes equal the uploaded PNG bytes with suggested filename `payslip-e2e.png`; marks it Verified (upload input gone). After switching to 360px Hebrew dark, the verified title and filename render after reload with no horizontal overflow.
- Bank letter flow at 360px Hebrew dark on `/advisor` with a seeded case: the panel shows its empty list; the advisor creates an English draft (one card, missing-fields box visible); edits recipient, subject and body and the saved subject appears on the card; approves after checking the missing-fields acknowledgement (approved card count 1, no approve button, download link shown); downloads the package and the HTML has `<html lang="en" dir="ltr">` plus the saved subject and body; records an advisor-reported submission linked to the approved letter, sees the event, then deletes it and the empty state returns. After switching to 768px English light, the approved letter still renders after reload with no overflow.
- Both tests use a synthetic separate client id because the signed-in admin account cannot also be the case client. That seed setup makes the deal overview show its missing-mix state and the notes panel show its load error; these are side effects of the seed data, not the tested flows.

### Follow-up 4: the two observed UI issues are fixed (2026-12-26)

- `CaseBankLettersPanel.tsx`: the letter card key is now `letter.id` instead of `${letter.id}:${letter.updatedAt}`, so save and approve no longer remount the card. A `useEffect` on the `letter` prop syncs the editable fields (recipient, subject, body, official link) after a server update, so regenerate still replaces the draft text. The saved, reopened and approved notices now stay visible on the updated card.
- `CaseDocumentsPanel.tsx`: the general-files block renders when there are files or when the viewer can upload (`generalFiles.length > 0 || canUpload`). An empty list shows the existing "no files" text, and the first general file can be uploaded from the UI.
- `e2e/pages/GatedAreasPage.ts` gained general-upload, filename-filter and bank-letter-notice locators and an upload method. `e2e/tests/ui/crmWrites.spec.ts` now uploads a general file before checklist items exist, checks it survives reload, and checks the Hebrew saved and approved notices after save and approve.
- Checks: `npx playwright test crmWrites.spec.ts --project=ui-chromium` with a temporary local `_e2e` Mongo database and mail off: 2/2 pass (the run also built and started the production app). `npm run typecheck` and `npm run lint` pass.
- Not checked: the full signed-in browser set after this fix; document correction and delete, bank letter regenerate/delete/preview, and the other items listed under follow-up 3 remain unverified in a browser.

### Checks

- `npx playwright test reports.spec.ts signedInVerification.spec.ts signedInShop.spec.ts crmWrites.spec.ts --project=ui-chromium` with the guarded local `_e2e` database: 13/13 pass.
- Full unit suite: 231 files / 2,707 tests pass. `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Not checked: client upload/download/view of documents and bank letters in a browser; document correction status and file delete; deleting a checklist item; bank letter regeneration, delete, edit-after-approve reopening and preview frame content; document library edit; survey create/answer; partner referral; admin case creation; email delivery and marketing flows (mail off); Step 43 API routes in a live session; real mail and lawyer reviews.


## Browser verification follow-up 5: remaining CRM and partner flows (2026-12-27)

Adds to the follow-ups above. No app source, route, dependency or collection changed in this pass; the only production-code touch was restoring two missing TypeScript declarations in the e2e page object.

- `e2e/pages/GatedAreasPage.ts` gained locators and interaction methods for document correction, file delete, checklist item delete, document library create/edit/delete, bank letter regenerate/preview/delete, admin partner create/delete, admin referral status, client referral request/withdraw, survey create/results/delete and answer, and admin case creation; missing `documentGeneralUpload` and `bankLetterNotice` declarations were restored so `npm run typecheck` passes.
- `e2e/tests/ui/crmWrites.spec.ts` now has 6 tests:
  - Case document management at 1440px English light on `/en/advisor` with a seeded case: request a document, upload `draft-e2e.png`, delete the file (notice "File deleted."), request a correction with a note (status Needs correction, upload stays available), delete the checklist item (empty state returns), then create, edit and delete a document library link (publisher, version and saved/deleted notices checked). Reloaded at 360px Hebrew dark with no horizontal overflow.
  - Bank letter writes (regenerate/preview/delete) at 1440px English light: create a draft, fill it, open the preview iframe and check its body contains the subject, regenerate and confirm the body was replaced with the rebuilt draft, edit and approve, then edit after approval and confirm the letter returns to draft with the reopened notice and approve button back, re-approve, delete, and create a second letter whose rebuild prompt is dismissed (draft stays in place) before deleting it. Reloaded at 360px Hebrew dark with the empty state and no horizontal overflow.
  - Client case flows with a separate signed-in client account: the advisor requests a document, creates and approves a bank letter and creates a second draft that the client cannot see, and creates a rating survey. The client uploads and downloads the requested document (downloaded bytes equal the uploaded PNG), sees only the approved letter with no create or approve controls, previews and downloads the approved package HTML, and submits a 5 rating answer (submitted note shown). The advisor sees a response count of 1 and the survey result average 5 with the buyer email. Reloaded at 360px Hebrew dark with no horizontal overflow, then the survey is deleted.
  - Admin case creation and partner referrals with three signed-in accounts (client, admin, separate throwaway advisor because the app correctly refuses to assign the actor as advisor on their own case): the admin creates a case for the client with the supplied mix label and the advisor account and sees the created case detail and success state; adds a partner and sees the partner card. The client sees the partner directory, requests a referral with phone and note (card shows Sent, phone and note), the admin marks it contacted (admin and client cards show "Provider contacted you"), the client withdraws consent (phone disappears, "Consent withdrawn" and the deleted-details notice shown, admin card shows no client email), and after reload at 360px Hebrew dark the withdrawn card remains visible with no horizontal overflow; the admin deletes the partner.
- `e2e/fixtures/session.ts` cleanup now also removes UI-created cases where the account is client or assigned advisor and removes `partner_referrals` rows by `userId`, keeping repeated local runs clean.
- Discovery: `createAdvisorCase` rejects `advisor.id === actor.id` with `invalid_target`; the admin creation test now uses a separate throwaway advisor account instead of assigning the admin to their own case.

### Checks

- `npx playwright test crmWrites.spec.ts --project=ui-chromium` with a temporary local `_e2e` Mongo database and mail off: 6/6 pass.
- `npx playwright test reports.spec.ts signedInVerification.spec.ts signedInShop.spec.ts crmWrites.spec.ts --project=ui-chromium` with the guarded local `_e2e` database: 17/17 pass.
- Full unit suite: 231 files / 2,707 tests pass. `npm run typecheck` and `npm run lint` pass.
- Not checked: admin partner edit (only create and delete exercised); survey close/reopen and single-choice or free-text answers (only rating answer exercised); client access to a document after revocation; real email delivery and marketing flows (mail off in e2e); Step 43 API routes in a live session; real mail and the lawyer review of the cancellation and marketing copy.


## Browser verification follow-up 6: partner edit, survey lifecycle and share revocation (2026-12-27)

Adds to the follow-ups above. No app source, route, dependency or collection changed in this pass; only the e2e page object and spec changed.

- `e2e/pages/GatedAreasPage.ts` gained locators and methods for the advisor share status and revoke button, partner edit (name, specialty, enabled flag), survey question rows with type and options, survey status toggle, and client single-choice, free-text and submit answers.
- The partner referral test now edits the partner: it changes the name and specialty and disables the partner, confirms the admin card shows the enabled/disabled state and the saved email, confirms the disabled partner is hidden from the client directory, then re-enables and renames it and confirms the client sees the final name.
- New `signed-in survey close and mixed answers` test: an advisor creates a survey with a single-choice question and a free-text question, closes it (the client sees the closed note and no answer form), reloads and reopens it, and the client answers "Beta" and a free-text comment. The client sees the submitted note after reload. The advisor sees one response, the aggregate shows `Beta: 1` and `1 written comments`, the response shows the comment and the client name. The Hebrew dark 360px reload shows the submitted state with no horizontal overflow. The survey is deleted at the end.
- New `signed-in client access after share revocation` test: an advisor requests a document and approves a bank letter; the client uploads a PNG and sees the approved letter; the client revokes the share and the row shows Revoked with no revoke button. After reload the client still sees the requested document and the approved letter, downloads both (the document bytes equal the uploaded PNG and the letter HTML contains the subject) and the layout fits at 360px Hebrew dark. The advisor's case list is now empty and the case detail and checklist API answer 404 for the advisor while the client checklist still answers 200.
- The existing client and admin fixture cleanup covers the new cases and their child rows.

### Checks

- `npx playwright test crmWrites.spec.ts --project=ui-chromium` with the local `_e2e` Mongo database and mail off: 8/8 pass (the new and extended tests are tests 6 to 8).
- `npm run typecheck` and `npm run lint` pass.
- Not checked: real email delivery and marketing flows; Step 43 API routes in a live session; real mail and the lawyer reviews of the cancellation and marketing copy. The wider signed-in set was not re-run in this pass because no app code changed.


## Live API v1 session verification (2026-12-27)

Adds to the records above. No app source, route, dependency or collection changed in this pass; only the e2e session fixture cleanup and a new API spec changed.

- New `e2e/tests/api/v1Live.spec.ts` (api-chromium project): creates a throwaway admin account, an advisor account and a client account through the public sign-up endpoint with the guarded `_e2e` database, seeds one mix and one case for the advisor, and issues real credentials through the admin session routes.
- Admin credential routes: the create route answers 401 for a signed-out context and 403 for an advisor session; the admin create answers 201 with a `mfk_` secret and metadata; the list route returns the credential without the secret or hash; a narrow credential answers 403 `insufficient_scope` on `/api/v1/cases` while `/api/v1/mixes` still answers 200; the client-role credential answers 403 `forbidden` on `/api/v1/cases` while its own mix list answers 200.
- v1 routes with a key-only request context: missing key answers 401 `missing_api_key`; `GET /api/v1` returns the version, scopes, owner role and endpoint list with `X-API-Version: v1`, `X-Request-Id` and `Cache-Control: no-store`; `GET /api/v1/mixes` via `X-API-Key` lists the seeded mix; the summary answers 200 and a foreign id answers 404 `not_found`; cases list and detail contain the seeded case; a foreign case id answers 404; `PATCH /api/v1/cases/{id}` updates the next action and the change is visible on the next GET; `GET /api/v1/reports` returns a report and generation time.
- Task idempotency: a request without `Idempotency-Key` answers 400 `idempotency_key_required`; the first create answers 201 and echoes the key; an identical retry answers 201 with `Idempotent-Replayed: true` and the same task id; a different body under the same key answers 409 `idempotency_conflict`; the session task list shows one task with that title.
- Key lifecycle: rotation returns a new secret, the old secret answers 401 `invalid_api_key` and the new secret answers 200; revocation answers 200 `changed: true`, a second revoke answers `changed: false`, the rotated secret then answers 401, and rotating the revoked credential answers 409 `invalid_state`.
- `e2e/fixtures/session.ts` cleanup now also removes the account's `api_credentials` and the `api_idempotency_keys` rows that reference them. A database check after the run showed zero rows in `api_credentials`, `api_idempotency_keys`, `advisor_tasks`, `advisor_cases` and `saved_mixes`, and no recent leftover user rows.

### Checks

- `npx playwright test v1Live.spec.ts --project=api-chromium` against the production build on `http://localhost:3100` with the local `_e2e` Mongo database and mail off: 1/1 pass.
- `npm run typecheck` and `npm run lint` pass.
- Not checked: the per-credential rate limit (429) was not pushed to its threshold in the live session; it stays unit covered. No API management UI exists or was added. Real email delivery and marketing flows, real mail and the lawyer reviews of the cancellation and marketing copy remain open.


## Verification follow-up 7: report open/print and API rate limit (2026-12-27)

Adds to the records above. No app source, route, dependency or collection changed in this pass.

- `e2e/pages/ReportDialogPage.ts`: added `openInNewTab()` (waits for the new page in the browser context) and a `ReportDocumentPage` for the opened report document (`body`, `printButton`, `stubPrint`, `clickPrint`, `wasPrintCalled`).
- `e2e/tests/ui/reports.spec.ts`: new test opens the comparison report from the dialog in a new tab, checks the tab URL is a `blob:` URL, the report body contains the comparison heading, highlights and assumptions sections, the print button shows `Print / save as PDF`, and clicking it calls `window.print` (stubbed headless).
- `e2e/tests/api/v1Live.spec.ts`: after the scope checks, the narrow credential sends repeated `GET /api/v1` requests until the per-credential read rate limit returns 429; the test asserts `error.code` is `rate_limited` and `Retry-After` is `60`.
- Cleanup after the run showed zero rows in `api_credentials`, `api_idempotency_keys`, `advisor_tasks`, `advisor_cases` and `saved_mixes`, and no recent leftover user rows.

### Checks

- `npx playwright test v1Live.spec.ts --project=api-chromium` against the production build with the local `_e2e` database and mail off: 1/1 pass.
- `npx playwright test reports.spec.ts --project=ui-chromium` under the same server: 3/3 pass (2 existing and 1 new).
- `npm run typecheck` and `npm run lint` pass.
- Not checked: the per-credential write rate limit (60 per 60 seconds) was not pushed to 429 in the live session (the read limit was; both use the same limiter code). Real email delivery and marketing flows, real mail and the lawyer reviews remain open. Remaining plan items require owner decisions: Step 45 shop details (webhook, price, shipping, stock, size chart, fees, invoices/VAT, tracking, retention), Step 25 OCR provider/samples and the deferred Step 44 assistant.


## Verification follow-up 8: write rate limit live and marketing consent mail flow (2026-12-27)

Adds to the records above. No app source, route, dependency or collection changed in this pass; the e2e API spec, docs and one-off scratch scripts under `.cache` (not committed) changed.

- `e2e/tests/api/v1Live.spec.ts`: after the scope checks, the main credential sends `PATCH /api/v1/cases/{id}` until the per-credential write rate limit returns 429; the test asserts `error.code` is `rate_limited` and `Retry-After` is `60`. Both the read and write loops now allow for a loop crossing a 60-second fixed-window boundary (250 read attempts, 130 write attempts): the first write loop of 70 attempts crossed a window boundary (`rate_limit_counters` showed 47 hits in one window and 28 in the next), so no 429 was returned; the widened loop passed.
- Marketing opt-in, confirm and withdraw flow verified against a local HTTP stand-in for the Resend API (`POST /emails`, `GET /messages`), with the production build started with `RESEND_API_KEY` set to a placeholder, `RESEND_BASE_URL` pointing at the local stub, `SITE_URL=http://localhost:3100`, the `_e2e` database and stock set. No real email was sent and no account was signed in.
- English light 768px `/en/shop/bag` with a seeded bag: the marketing form shows with the submit button disabled until the email is filled and the consent box is ticked (the box starts unchecked). Submitting shows the pending copy and a "Check your inbox" message; the consent row is `pending` with `consentAt`, no `confirmedAt` and policy version `shop-marketing-v1`. The stub captured one mail from the configured sender with the configured API key, with absolute confirm and unsubscribe links on the configured site origin in both text and HTML. Opening the confirm link lands on `/en/shop/bag?notify=marketing_confirmed` (token not echoed), shows the confirmed notice and active view with the withdraw button, and the row becomes `active` with `confirmedAt`. Clicking the withdraw button returns to the form and the row becomes `withdrawn` with `withdrawnAt`.
- Hebrew dark 360px `/shop/bag`: the form/pending/active/notice copy is RTL and the confirmation mail has `dir="rtl"` and a Hebrew subject; confirming works; opening the mailed unsubscribe link lands on `/shop/bag?notify=marketing_unsubscribed` (token not echoed), shows the notice and form again and marks the row `withdrawn`. An invalid confirm token lands on `/shop/bag?notify=marketing_invalid` without echoing the token and shows the invalid notice. Element-level screenshots of the marketing card in form, pending and active states at 360px dark were viewed: RTL layout, icon, checkbox and full-width buttons render correctly and the page width does not exceed the viewport in any of the three states.
- Test rows were deleted from `shop_marketing_consents` after the run; the stub buffer was cleared. Rate-limit counters stay under their short TTL.

### Checks

- `npx playwright test v1Live.spec.ts --project=api-chromium` against the production build with the local `_e2e` database and mail off: 1/1 pass (first run failed because the 70-attempt write loop crossed a fixed-window boundary; after widening the loop and confirming the counter split in Mongo, 1/1 pass).
- `node .cache/verify-marketing.mjs` (one-off Playwright + Mongo script against the mail-stub server): all 40 checks printed ok and ended `MARKETING FLOW OK`.
- `npm run typecheck` and `npm run lint` pass.
- Not checked: real Resend delivery (needs a real API key and verified sender/domain); the marketing broadcast send path with the stub; concurrent marketing requests or the 5-per-hour IP limit live; the admin marketing tab in the same mail-stub run. Remaining plan items still require owner decisions: Step 45 shop details (live PayPal webhook, price, shipping, stock, size chart, fees, invoices/VAT, carrier tracking, retention and lawyer review of the cancellation and marketing copy), Step 25 OCR provider/samples and the deferred Step 44 assistant.


## Verification follow-up 9: auth mails and admin marketing broadcast with a local mail stub (2026-12-27)

Adds to the records above. No app source, route, dependency or collection changed in this pass; only docs and one-off scratch scripts under `.cache` (not committed) changed.

- Production build started with a placeholder `RESEND_API_KEY`, `RESEND_BASE_URL` pointing at the local stub, `SITE_URL` and `BETTER_AUTH_URL` on `http://localhost:3100`, the `_e2e` database and stock set. All mail went to the stub and nothing was delivered for real.
- Email verification (English): sign-up answered 200 with no session token and no session; the stored user was unverified; sign-in before verification answered 403 `EMAIL_NOT_VERIFIED`. The stub captured one verification mail with the configured API key, LTR HTML, the call to action and an absolute link on the local origin. Opening the link signed the account in and set `emailVerified: true` in both the session and the stored row.
- Password reset (English): requesting the code answered 200 and the stub captured one LTR mail with a 4-digit code and no link. Submitting the code with a new password answered 200; the old session then returned null (`revokeSessionsOnPasswordReset`), the old password was refused with 401, the new password signed in with 200, and the admin role was unchanged. Side observation: with a session cookie present, Better Auth rejects a reset POST with 403 `MISSING_OR_NULL_ORIGIN` unless the request also sends a trusted `Origin` or Referer; a same-origin browser fetch does, so this is expected protection, not a defect.
- Admin marketing tab and broadcast: seeded two active consents (one English, one Hebrew), one pending and one withdrawn in the `_e2e` database. The admin marketing tab showed counts 2/1/1, all four addresses and an unchecked confirmation box. The first broadcast (`E2E studio news`, with two paragraphs and literal `<b>tag</b>`) showed "The message was sent to 2 subscribers." and the stub captured exactly two mails, only to the active addresses. Subjects were `Advertisement: E2E studio news` and `פרסומת: E2E studio news`; HTML was LTR/RTL with the label at the start of the text; the admin `<b>tag</b>` appeared escaped; each mail linked to the shop on the configured origin in its own language and carried its own unsubscribe token. Both active rows recorded a `marketing:` broadcast key, claims were released, pending and withdrawn rows stayed unmarked, and an audit record stored sent 2, failed 0 with the admin actor.
- Opening the English row's broadcast unsubscribe link redirected to `/en/shop/bag?notify=marketing_unsubscribed` without echoing the token, showed the notice and marked the row withdrawn. After reload the tab showed 1/1/2 and the confirmation label named 1 subscriber. A second broadcast (`E2E second send`) showed "sent to 1 subscribers" and the stub captured only the remaining Hebrew row; the withdrawn row was not mailed again and a second audit record stored sent 1, failed 0.
- Account deletion (Hebrew): sign-up produced an RTL verification mail; after verifying, the first `POST /api/auth/delete-user` with the password answered `Verification email sent` and left the row in place. The stub captured an RTL deletion-code mail with a 6-character code and no link. Posting that code as `token` answered `User deleted`; the user row, sessions and accounts were gone, the session returned null, and an `account.delete` audit record existed.
- Test users, consent rows, verification rows and the stub buffer were cleaned after the run; the broadcast and account-delete audit records stay as append-only history.

### Checks

- `node .cache/verify-mail-auth-admin.mjs` against the local mail stub with mail configured: 84/84 checks passed, ended `AUTH MAIL AND ADMIN BROADCAST FLOW OK`.
- No repository source changed in this pass, so typecheck and lint were not re-run here.
- Not checked: real Resend delivery (needs a real key and verified sender); the Google sign-in path; mail-failure paths (stub returning errors) for auth and broadcast; the UI forms for forgot password and delete-account (the API endpoints underneath them were exercised live; existing unit and mocked browser tests cover the forms).


## Verification follow-up 10: marketing limits under concurrency and image broadcast (2026-12-27)

Adds to the records above. No app source, route, dependency or collection changed in this pass; only docs and one-off scratch scripts under `.cache` (not committed) changed.

- Same mail-on production build and local Resend stub.
- Per-IP opt-in limit under concurrency: 8 parallel `POST /api/shop/marketing` requests from one fresh `X-Forwarded-For` address produced exactly 5 × 202 and 3 × 429 `rate_limited`; only the 5 accepted addresses had pending rows (complete fields, distinct confirm/unsubscribe tokens, accepted response token equals the stored row token); exactly 5 English confirmation mails were sent, each with its row's own confirm and unsubscribe token; a 9th sequential request answered 429 and created no row; the IP counter recorded 9 hits in the window.
- Per-address limit: the same address sent from 4 different IPs answered 202, 202, 202, then 429 `rate_limited`; one pending row existed; 3 Hebrew RTL confirmation mails were sent, each resend rotated the confirm token and kept the unsubscribe token. Using the first (stale) confirm link redirected to `notify=marketing_invalid` without echoing the token and left the row pending; the latest confirm link redirected to `notify=marketing_confirmed` and activated the row. The address counter recorded 4 hits.
- Admin broadcast with an image: a text file selected in the admin image field was rejected by the server with "The image must be a PNG or JPEG up to 5MB."; no mail went out, the active row stayed unmarked and no broadcast audit record was written. Choosing a small PNG showed the preview tile and sending showed "The message was sent to 1 subscribers."; the single mail went only to the active row (not the withdrawn one), its HTML had `<img src="cid:broadcast-image">` and the paragraphs, its text had no cid, and it carried one attachment with `content_id: broadcast-image`, `content_type: image/png`, filename `tiny.png` and bytes equal to the uploaded file. The active row recorded a `marketing:` key, claims were released, the withdrawn row stayed unmarked and an audit record stored sent 1, failed 0.
- Viewed the admin marketing screenshot after the image send: the preview tile, the "sent to 1 subscribers" message and the two-row list render correctly. One UI observation: after a successful send the file input resets (`No file chosen`) but the preview tile stays visible until the admin removes or replaces the image; this is recorded for a decision, not changed in this pass.
- Test consent rows, the admin account, verification rows, test rate counters and the stub buffer were removed after the run; the broadcast audit record stays append-only.

### Checks

- `node .cache/verify-marketing-limits-image.mjs` against the local mail stub: 53/53 checks passed, ended `MARKETING LIMITS AND IMAGE BROADCAST FLOW OK`.
- No repository source changed in this pass, so typecheck and lint were not re-run here.
- Not checked: real Resend delivery; concurrent admin broadcast submissions; the 5MB image size boundary live (type rejection and a small PNG were live; unit tests cover the cap); the UI after sending a second broadcast without reload.


## Verification follow-up 11: admin image preview reset and mail-failure paths (2026-12-27)

Adds to the records above. App change: `src/features/shop/AdminSubscribers.tsx` clears the chosen image preview (and revokes its object URL) when a send result arrives, matching the form reset React performs after the action; before this the preview tile stayed visible after the input reset to "No file chosen". Test change: `e2e/pages/GatedAreasPage.ts` gains locators and helpers for the marketing broadcast form, and `e2e/tests/ui/signedInShop.spec.ts` gains a focused signed-in admin test that picks a valid PNG, submits the form and asserts the preview is removed and the file input is empty after the result. The test server runs without mail configured, so the result it reaches is the unconfigured message; the same state change drives the reset for every result, and the successful-send path was checked live with the mail stub.

- Focused e2e test: run against the production build with the local `_e2e` database and mail off. With the fix temporarily removed and rebuilt, the test failed at the preview assertion (`toHaveCount(0)`, received 1). With the fix restored and rebuilt, 1/1 passed.
- Mail-failure stub: `.cache/mock-resend.mjs` (one-off scratch stub, not committed) gained control endpoints: `POST /fail` with `{ all: true }` or `{ recipients: [...] }` makes matching sends answer HTTP 500 with a Resend-shaped error and store nothing, `POST /fail` with `{ all: false }` restores normal sends, `GET /stats` reports attempts, stored and failed counts, and `POST /reset` clears the counters and failure mode.
- Auth mail failures (English account): with every send failing, a password reset OTP request answered 200, a delete-user request with the password answered 200 with the "Verification email sent" message and the account was kept, and no mail was stored (2 attempts, 2 failed). The reset-Otp and deletion-code failures were swallowed and logged with a short code. After restoring the stub, retrying the delete request mailed a working 6-character code and `User deleted` was returned; the user row was gone.
- Sign-up verification mail failure: sign-up answered its generic 200, created no session, created an unverified user row, and stored no mail (1 attempt, 1 failed).
- Marketing opt-in failure: with every send failing, `POST /api/shop/marketing` answered 502 `send_failed` with no `unsubscribeToken`; a complete pending consent row remained and no mail was stored. After restoring the stub, the retry answered 202, kept the pending row, rotated the confirm token, kept the unsubscribe token, and the captured confirmation mail carried the current tokens.
- Admin broadcast failures (two active consent rows, plus withdrawn and pending rows): with every send failing, the form showed "The send failed or was partial. 0 were sent and 2 failed.", the stub saw 2 failed attempts and stored no mail, both active rows stayed active with no broadcast key and no claim, and the audit record stored sent 0 failed 2 with no recipient addresses. With only one recipient failing, the form showed "The send failed or was partial. 1 were sent and 1 failed.", the stub stored only the successful recipient's mail (2 attempts, 1 failed, 1 stored), the successful row was marked with a `marketing:` key and its claim released, the failed row stayed active and unmarked with its claim released, and the audit record stored sent 1 failed 1.
- Server log during the failed sends recorded the short failure code (`[mail] send failed (application_error)`) and none of the test email addresses.
- Test users, sessions, accounts, verification rows, consent rows, test rate counters and the stub buffer were cleaned after the run; the broadcast audit records stay append-only.

### Checks

- `npm run typecheck` passed; `npx eslint` on the three changed files passed; `npm run build` passed with the fix and again with the fix temporarily removed for the failing run.
- `npx playwright test e2e/tests/ui/signedInShop.spec.ts --project=ui-chromium -g "marketing broadcast clears"` against the production build and `_e2e` database: failed before the fix (preview count 1), 1/1 passed after.
- `node .cache/verify-mail-failures.mjs` against the mail-on build and the erroring stub: 47/47 checks passed, ended `MAIL FAILURE PATHS OK`.
- Not checked: real Resend delivery (needs a real API key and verified sender/domain); the auth forgot-password and delete-account browser forms under mail failure (the API endpoints were exercised live instead); concurrent failed broadcast submissions. Remaining plan items still require owner decisions: Step 45 shop details (live PayPal webhook, price, shipping, stock, size chart, fees, invoices/VAT, carrier tracking, retention and lawyer review of the cancellation and marketing copy), Step 25 OCR provider/samples and the deferred Step 44 assistant.


## Verification follow-up 12: auth browser forms under mail failure (2026-12-27)

Adds to the records above. No app source, route, dependency or collection changed in this pass; only docs and one-off scratch scripts under `.cache` (not committed) changed. Same mail-on production build and local Resend stub as follow-up 11.

- `.cache/verify-mail-failure-browser.mjs` (one-off scratch script, not committed) drives the real browser forms with Playwright against the mail-on build and `_e2e` database, with the stub returning HTTP 500 for every send.
- Baseline account: created through the normal sign-up API and verified with the captured verification link.
- Forgot-password form: with every send failing, clicking the forgot link, entering the address and pressing send reached the code step with no visible error; the stub recorded 1 failed attempt and 0 stored mail, and no automatic resend happened while the 30-second cooldown ran. After restoring the stub, the resend button unlocked and sent a mail with a 4-digit code; entering the code and a new password showed the password-updated confirmation, the old password was rejected on sign-in and the new password signed in through the browser form.
- Delete-account form: signed in at `/en/profile`, with every send failing, opening the delete modal, typing the password and pressing send moved to the code step with no visible error; the stub recorded 1 failed attempt, 0 stored mail and the account stayed. The resend while still failing was attempted and failed (2 failed attempts, 0 stored). After restoring the stub, the resend mailed a 6-character code; entering it deleted the account row, all its sessions and sign-in accounts, and cleared the browser session.
- Server log during the browser run recorded `[mail] send failed (application_error)` and none of the test email addresses.
- Test user, sessions, accounts, verification rows, new rate limit docs, the stub buffer and failure mode were cleaned after the run; the user count returned to 10 and no test consent rows existed.

### Checks

- `node .cache/verify-mail-failure-browser.mjs`: 26/26 checks passed, ended `MAIL FAILURE BROWSER FORMS OK`.
- No repository source changed in this pass, so typecheck, lint and build were not re-run here (the build from follow-up 11 was reused).
- Not checked: real Resend delivery; concurrent failed broadcast submissions; the forgot-password and delete-account forms in Hebrew RTL or on mobile widths.


## Verification follow-up 13: Hebrew RTL and mobile auth forms, delete-code box fit fix (2026-12-27)

Adds to the records above. App changes:

- `src/components/ui/CodeInput.tsx`: a caller's `boxClassName` now replaces the default `h-12 w-12 text-xl` size and type classes instead of being appended to them. Conflicting Tailwind classes from the base won, so the delete-account modal rendered 48x48 boxes with `text-xl` instead of the intended 40x44 boxes. The group gap changed from 8px to 6px (`gap-1.5`), so six 40px boxes plus five 6px gaps (270px) fit the 279px of modal content width at 360px. The reset code keeps its 48x48 boxes with a slightly tighter gap; the delete code still reads as one group in LTR order inside the RTL modal.
- `src/features/profile/ProfilePage.tsx`: the code-box comment now states the measured fit (6x40 + 5x6 = 270 inside 279px).
- Before the fix, the 360px delete code step rendered five boxes on the first row and one on the second row; the script measured 48px box width and a 279px inner width, so the documented one-row intent was not met.

Live pass with the mail-on production build, the erroring local Resend stub and the `_e2e` database (`.cache/verify-auth-rtl-mobile.mjs`, one-off scratch script, not committed):

- Setup: a verified account was created through the normal sign-up API with a Hebrew referrer. The captured verification mail had the Hebrew subject and RTL content; opening the link verified the account.
- Forgot-password in Hebrew at 420, 1280 and 360 widths: the page was `lang=he dir=rtl` with no horizontal page overflow; the forgot link sat at the right (start) edge of the sign-in column; the forgot panel was computed RTL with Hebrew copy; send code sat above the centered back-to-signin button; all controls stayed inside the viewport. With every send failing, the form reached the code step with no visible error and the stub recorded 1 failed attempt and 0 stored mail. The reset panel was RTL; the address chip was marked `dir=ltr`; the four code boxes stayed on one row in LTR order, centered under the verify button, with the group marked `dir=ltr`; verify, resend and back controls stayed inside the viewport. At 420 and 1280, back-to-signin returned to the credentials form. At 360, no automatic resend happened during the 30-second cooldown; after recovery, resend mailed a Hebrew 4-digit code, the code and new password showed the Hebrew password-updated confirmation, the old password was rejected and the new password signed in on the Hebrew form.
- Delete-account in Hebrew at 420 and 1280: the profile page was RTL with no overflow; the delete trigger was Hebrew; the modal had `dir=rtl` and computed RTL; the warning copy was Hebrew; the modal fit the viewport with no horizontal overflow; the close button sat at the inline end (left in RTL); the modal actions were flipped (cancel left of the primary send-code button) and labeled in Hebrew; cancel closed the modal.
- Delete-account at 360 with every send failing: the modal fit the 360px viewport; a correct password and send moved to the code step with no visible error and no stored mail (1 failed attempt); the account stayed; the code step was Hebrew RTL with the address marked `dir=ltr`; the six code boxes rendered at 40x44 with a 6px gap on one row in LTR order, inside the modal (rows=1, boxWidth=40, gap=6, modal clientWidth=327). The code-step actions were flipped for RTL and labeled in Hebrew. A resend while still failing was attempted and failed (2 failed attempts, 0 stored). After restoring the stub, resend mailed a Hebrew deletion mail with a 6-character code; entering it deleted the user row, all sessions and all sign-in accounts, and cleared the browser session.
- Server log during the failed sends recorded `[mail] send failed (application_error)` and none of the test email addresses.
- Screenshots viewed: 360 reset code panel, 360 delete steps 1 and 2, 420 delete step 1. They show the RTL text and controls, the six boxes on one row, and the flipped actions as checked.
- Cleanup: the test user, sessions, accounts, verification rows, new rate-limit documents, the stub buffer and failure mode were removed; user count returned to 10 and the `verification` collection is empty. One pre-existing `rateLimit` counter for `/verify-email` (a zero-address key that existed before the run) was refreshed by the setup verification link and kept. Services were stopped and ports 3100, 3199 and 27017 are free.

### Checks

- `npm run typecheck`, `npx eslint src/components/ui/CodeInput.tsx src/features/profile/ProfilePage.tsx` and `npm run build` passed.
- `npx vitest run tests/unit/codeInput.test.ts`: 13/13 passed.
- `node .cache/verify-auth-rtl-mobile.mjs`: the first run failed the one-row check at 360px (48px boxes, wrapped 5+1); after the fix the full run passed 122/122 and ended `AUTH RTL MOBILE CHECKS OK`.
- Not checked: real Resend delivery; 320px width; light and dark themes for these forms (unchanged by this fix); concurrent failed broadcast submissions (still open from follow-up 12).


## Verification follow-up 14: concurrent admin marketing broadcast submissions (2026-12-27)

Adds to the records above. No app source, route, dependency or collection changed in this pass; only docs and one-off scratch scripts under `.cache` (not committed) changed. The mail-on production build from follow-up 13 was reused with the local erroring-capable Resend stub and the `_e2e` database.

- Setup: an admin account created through the normal sign-up + verification link flow (role set to admin in the database for the test), three active marketing consent rows, one withdrawn and one pending row, all seeded for the run. The admin pages confirmed only the seeded active rows could receive the broadcast.
- `.cache/verify-concurrent-broadcast.mjs` (one-off scratch script, not committed) opened the marketing tab in two pages of the same signed-in admin context, filled both forms and clicked both submit buttons together. The stub was extended to record the addresses it attempted, exposed through `GET /stats`.
- All sends failing: one page showed "The send failed or was partial. 0 were sent and 3 failed." and the other showed "The send failed or was partial. 0 were sent and 0 failed." The stub recorded exactly 3 failed attempts, one per active address, and stored no mail. Neither the withdrawn nor the pending address was attempted. After both submissions every active row was still active, unmarked and with no claim left. Two audit records were written (metadata sent 0 failed 3 and sent 0 failed 0); each matched one of the result messages and contained no recipient addresses.
- All sends succeeding: one page showed "The message was sent to 3 subscribers." and the other showed "The send failed or was partial. 0 were sent and 0 failed." The stub recorded exactly 3 stored mails, one per active address, with no duplicate recipient and no withdrawn or pending address mailed. All three active rows carried the same `marketing:` broadcast key with no claim left. Two audit records were written (sent 3 failed 0 and sent 0 failed 0); their totals add up to 3 sent and 0 failed, matching the two result messages.
- Observation for a decision (fixed in follow-up 15): the concurrent submission that found no claimable rows ends as `ok: false, message: 'failed', sent: 0, failed: 0`, so the admin sees "The send failed or was partial. 0 were sent and 0 failed." and a 0/0 audit record is written. This happened both when the other run failed every send and when the other run delivered to every recipient. The wording treats "another run already claimed the list" as a failure even though nothing failed. Changing it needs a decision on the message text (in both languages), the result state and whether the 0/0 audit record should be kept.
- Cleanup: the admin user, sessions, accounts, verification rows, consent rows, new rate-limit documents and stub state were removed; user count is 10, no test consent rows remain, verification rows are 0. The four broadcast audit records stay append-only. Services were stopped and ports 3100, 3199 and 27017 are free.

### Checks

- `node .cache/verify-concurrent-broadcast.mjs`: 24/24 checks passed, ended `CONCURRENT BROADCAST CHECKS OK`.
- No repository source changed in this pass, so typecheck, lint and build were not re-run (the follow-up 13 build was reused).
- Not checked: real Resend delivery; three or more simultaneous submissions; a forced interleaving where one run claims rows after another has already sent them (the race in the claim filter was not reproduced in these runs).


## Verification follow-up 15: concurrent broadcast wording decision implemented (2026-12-28)

Adds to the records above. App change:

- `src/server/shop/subscriberActions.ts`: a broadcast run that claims zero rows (`result.claimed === 0`) is no longer reported as a failed send. It returns `{ ok: true, message: 'busy', sent: 0, failed: 0 }`, which covers both a concurrent send holding every active row and a list that changed after the counts were read. Runs that did claim rows keep the existing `sent` / `failed` results with their real counts. The audit record now stores `{ claimed, sent, failed }` so a 0/0 attempt is distinguishable from a delivery failure.
- `src/features/shop/subscriberForm.ts` gains the `'busy'` message key; `src/features/shop/AdminSubscribers.tsx` renders `busy` as a neutral status (`role="status"`, surface-soft style) instead of a danger alert.
- `src/i18n/en.ts` and `src/i18n/he.ts` add `shop.admin.subscribers.messages.busy`: "No messages were sent from this request. Another send may be in progress, or the list changed. Try again shortly." / "לא נשלחו הודעות מהבקשה הזו. ייתכן ששליחה אחרת מתבצעת כרגע, או שהרשימה השתנתה. נסו שוב בעוד רגע."
- `tests/unit/shopSubscriberAction.test.ts`: audit metadata assertion updated to include `claimed`, and two new cases cover `claimed: 0` (busy, ok true, audit 0/0/0) and partial failure counts. Focused run 10/10.

### Checks

- `npm test`: 231 files / 2,709 tests passed (run alone; a concurrent run with the production build hit one hook timeout, rerun alone was clean).
- `npm run typecheck`, `npm run lint` and `npm run build` passed.
- Not checked live: a second run of `.cache/verify-concurrent-broadcast.mjs` against a rebuilt mail-on server was not performed in this pass; the behavior is covered by the unit tests. Real Resend delivery, three or more simultaneous submissions and the claim-filter interleaving remain open from follow-up 14. Remaining plan items still require owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant.


## Verification follow-up 16: shop cancellation pages, admin refund history and CSS slice cache (2026-12-28)

Adds to the records above. App changes:

- `src/styles/navigation.css`: `.footer-link` no longer applies `text-transform: capitalize`. The footer labels already carry their own capitalization in both language files; CSS capitalize turned the new English shop footer link into "Cancel An Order" while the page heading reads "Cancel an order". All other footer labels are unchanged (they were already capitalized), and Hebrew has no case.
- `scripts/postcss-inline-imports.cjs`: emits one PostCSS `dependency` message per inlined slice (file and parent `globals.css`), so the bundler invalidates the cached CSS transform when any slice changes. Observed before the change: editing `navigation.css` and running `npm run build` left the old `.footer-link` rule in `.next/static/chunks` until `.next` was removed. Verified after the change with a temporary probe rule in `navigation.css`: the probe appeared in the built CSS after an incremental build and disappeared after removing it, without clearing `.next`; the probe was then removed from source and output.

Live browser pass (one-off scratch script `.cache/verify-cancellation.mjs`, not committed) against the production build on port 3100 with a new local `makeyev_e2e` database in the dev mongod and mail off (`RESEND_API_KEY` empty):

- Public matrix: Hebrew dark 360, Hebrew light 768, Hebrew light 1440, English light 1440, English dark 360 and English light 768. On each: the home cancellation band link is visible, has the localized label and the proper `/shop/cancellation` or `/en/shop/cancellation` href, and clicking it reaches the page; the page has the right `dir` and `lang`, localized title, form, labels, hints and submit label; the order-number input is `dir=ltr`; the shop footer link is visible with the localized label and href; the product page returns section opens and shows the cancellation link with the localized label and href; no state has horizontal page overflow.
- Form behaviour: a nonexistent reference returned the localized order-not-found error with `role="alert"` in Hebrew and English. A valid notice for a seeded paid order showed the localized success panel with the order reference, a status role and the back-to-shop link. Database checks after each submit: one notice stored on the paid order with trimmed name, ID digits normalized (hyphens removed), the entered reason, locale `he` or `en`, and a Date receivedAt; one `shop.order.cancellation` audit record with `metadata.source: online`, `actorId: null` and no name or ID number in the stored record.
- Admin order card: a throwaway admin account was created through the public sign-up endpoint and its role set in the `makeyev_e2e` database. At Hebrew dark 360, Hebrew light 768, English light 1440 and English dark 360, `/admin/orders?q=` showed the seeded order's cancellation notice block with localized title, received date, name, ID number and reason, with no overflow.
- Previously unviewed admin blocks: a second seeded order with one 50 ILS partial refund showed the refund history (amount, date, admin email, PayPal status COMPLETED), refunded-so-far total 50, remaining 104 and no fully-refunded badge; the mail-off buyer receipt note was visible. Viewed with screenshots at Hebrew dark 360 and English light 1440; no overflow. The mail-configured receipt resend form was not viewed (mail was off).
- Screenshots viewed: Hebrew dark 360 and Hebrew light 768 cancellation form (viewport diagnostics), Hebrew and English success panels, Hebrew dark 360 and English light 1440 admin cancellation notice cards, and Hebrew dark 360 and English light 1440 admin partial-refund cards. The English footer now reads "Home · Shop · Cancel an order · Contact Us".
- Cleanup: seeded orders, their audit records, the `shop-cancellation` rate-limit counters and the throwaway admin (sessions, accounts, user) were removed; created `makeyev_e2e` collections returned to zero documents and the database was dropped, leaving the dev mongod with only its original `admin`, `config`, `dev` and `local` databases. Ports 3100 and 27017 were stopped.

### Checks

- Browser script: 283/283 checks passed, ended `CANCELLATION CHECKS OK`. The first run failed only the three English footer-link text checks with "Cancel An Order"; after the CSS fix and a clean build, all passed.
- `npm run build` passed (clean build after the footer fix, and incremental builds for the PostCSS dependency changes); `npm run typecheck` and `npm run lint` passed after all changes.
- `npm test`: 231 files / 2,709 tests passed (run before the CSS-only and PostCSS plugin changes; no TypeScript app logic changed after that run).
- Not checked: the mail-configured admin buyer receipt resend form (mail was off), real Resend delivery, a real PayPal refund through the admin form, and the lawyer review of the cancellation and marketing copy. Remaining plan items still require owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant.

## Verification follow-up 17: financial profile, dashboard, goal profile, scenario analysis and payoff priority (2026-12-28)

Adds to the records above. Browser passes used one-off scratch scripts under `.cache` (not committed) against a production build on port 3100 with a fresh local `makeyev_e2e` database in the dev mongod and mail off (`RESEND_API_KEY` empty).

- Calculator goal profile and analysis (public pages, 360/768/1440, Hebrew RTL and English LTR, light and dark): loaded the published reference mix `mix-2700k` through the sample menu, then opened the collapsed Goals and constraints panel. Verified localized heading, occupancy options and owner-occupied default; the results and missing lists stay hidden until the first edit; an entered monthly payment limit clears the no-limit note and adds the shorter-term option; goal type, payoff horizon, cash reserve and risk complete the status lines and clear the missing list; switching occupancy to investment shows the mismatch note, rental inputs, optional costs list, the rental summary with hand-checked figures (8,000 rent, 5% vacancy gives 400 allowance, 7,600 effective rent, 1,300 declared costs, 6,300 before mortgage, 12,268 first payment gives -5,968 after mortgage, 0.6195 coverage), and the rental analysis with base and combined downside rows and the 30-row debt trajectory; the analysis section shows three track explanation cards, Spitzer versus equal-principal table, assumptions and no horizontal page overflow. 148/148 checks passed; screenshots viewed at Hebrew dark 360 and English light 1440 (goal panel, analysis section, rental analysis).
- Payoff-priority table (Step 35, public pages, loaded reference mix): a first browser pass checked 16 conditions and viewed Hebrew dark 360 and English light 1440 screenshots. It found a real defect: the shared prepayment phone rule hid the priority table's Track and Balance columns at 360px, the eight-column table needed horizontal scrolling at 1440px because its headers did not wrap, and its scroll wrapper had no role, label or tab stop while the scrollbar is hidden. Fixed in `src/features/calculator/PrepaymentSection.tsx` (both prepayment table wrappers are now labelled focusable regions with `tabIndex={0}`, the priority table has an extra `prepayment-priority-table` class) and `src/styles/schedule.css` (priority headers wrap at every width; the phone rule that hides columns 2 and 3 now excludes the priority table). After a fresh build, 22/22 checks passed: all eight columns present and visible at 360, priority table fits the panel at 1440 (client width 1078, scroll width 1078), wrapper has role region, an aria-label and tabindex 0 and accepts focus, no page overflow or page errors; screenshots viewed again at both sizes and the table now shows Track, Balance, Verified fee and the rest with Month payment removed fully visible at 1440.
- Financial profile and dashboard (signed in, throwaway account created through public sign-up): empty state shows all six sections without a dashboard or export. Added a mortgage through the modal (label, lender, track type, balance, rate, payment, reset date, end date, provenance dates), verified the saved document, manual provenance source, default reset reminder off, audit record with counts only and no amount or label, then edited the balance and saw the dashboard total follow it, then cancelled and confirmed entry deletion. Seeded a full profile through `PUT /api/financial-profile` and verified: export downloads `attachment; filename="financial-profile.json"` with all sections and the seeded mortgage; dashboard totals assets 2,250,000, liabilities 950,000, net 1,300,000, equity 1,100,000, outflows 6,000 and income 25,000 with every source line naming its record; updated date; manual provenance lines; two upcoming items with Soon on the 20-day reset and not on the 90-day renewal; two term items (mortgage 10 years, loan 2 years 8 months); attention list with the undated loan and the stale pension; the attention Edit button opens the prefilled modal that fits 360px; delete-whole-profile confirmation removes the dashboard and database row and records `profile.delete`. 214/214 checks passed across Hebrew dark 360, Hebrew light 768, English light 1440 and English dark 360 with no page overflow; screenshots viewed (Hebrew dark 360 dashboard, English light 1440 dashboard, Hebrew light 768 section, Hebrew dark 360 edit modal).
- Cleanup: throwaway profiles, audit rows, users, sessions, accounts, reminder rows and alert preference rows were removed; the created `makeyev_e2e` database was dropped, leaving the dev mongod with only its original `admin`, `config`, `dev` and `local` databases. Ports 3100 and 27017 were stopped.

### Checks

- Goal profile and analysis script: 148/148 checks passed, ended `GOAL AND ANALYSIS CHECKS OK` (after fixing three script expectations: the missing list appears only after the first edit, the debt table rows are year indices 1-30, and the page overflow check).
- Financial profile script: 214/214 checks passed, ended `FINANCIAL PROFILE CHECKS OK` (after fixing three script expectations: localized date display, 10-year term text in Hebrew, and a boolean check).
- Payoff-priority script: 16/16 checks before the fix, 22/22 checks after the fix and rebuild, ended `PAYOFF PRIORITY CHECKS OK`.
- After the priority table fix: `npm run build` passed, `npm run typecheck` passed, `npm run lint` passed and `npx vitest run tests/unit/mixAnalysis.test.ts` passed (23 tests).
- Not checked in this pass: the mail-configured admin buyer receipt resend form (mail was off), real Resend delivery, real PayPal flows, and the lawyer reviews. Remaining plan items still require owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant.

## Verification follow-up 18: admin buyer receipt form with mail configured (2026-12-28)

Adds to the records above. No app source, route, dependency or collection changed in this pass; only docs and one-off scratch scripts under `.cache` changed. The production build from follow-up 17 was reused with a fresh `makeyev_e2e` database; mail was turned on with a local Resend stub (`RESEND_API_KEY=re_local_stub`, `RESEND_BASE_URL=http://127.0.0.1:3199`) so no real mail service or key was used.

- Setup: a throwaway admin account was created through the public sign-up endpoint; the stub captured the Hebrew verification mail, the link verified the account, sign-in succeeded with an Origin header, and the role was set to `admin` in the test database. Two paid orders were seeded: `E2E-RCPT-HE-...` for a Hebrew buyer and `E2E-RCPT-EN-...` for an English buyer, both with no `receiptNotifiedAt`, one item `E2E Test Tee` size M, total 100 ILS and an Israeli shipping address.
- Form appearance (before sending): at Hebrew dark 360, Hebrew light 768, English light 1440 and English dark 360, the admin order card showed the localized Buyer receipt title, intro, confirm checkbox and Send receipt button for both order locales; the confirm checkbox was required and the submit button was type submit; the disabled note and sent note were absent; the hidden reference matched the order; the card fit the viewport with no horizontal page overflow; the status badge showed the localized Unfulfilled label (an early run showed a raw key because the script seeded the invalid value `new`; fixed in the script, the app was correct). Screenshots viewed at Hebrew dark 360 and English light 1440.
- Send flow: in Hebrew dark 360 the Hebrew-locale order was sent; in English light 1440 the English-locale order was sent. After each click the form disappeared and the localized sent note appeared ("Receipt sent to the buyer: 28 Dec 2026, 18:03" and the Hebrew equivalent "הקבלה נשלחה לקונה: 28.12.2026, 18:03" as formatted), persisted after reload, and did not come back. The card fit the viewport and no page errors occurred.
- Stub mail and database checks: each send produced exactly one mail to the order buyer, with bearer auth `re_local_stub`, localized subject ("ההזמנה ... אושרה | Makeyev Finance" / "Order ... confirmed | Makeyev Finance"), heading, order reference, item name, total 100 and the locale-specific cancellation link (`http://localhost:3100/shop/cancellation` for Hebrew, `/en/shop/cancellation` for English) in HTML and text, with `dir="rtl"` or `dir="ltr"` in the HTML. Each order got `receiptNotifiedAt` as a Date, and each audit record had action `shop.order.receipt`, target type `shop_order`, `metadata.source: admin`, and no buyer email, item or total.
- Cleanup: test orders, audit rows and the throwaway admin (sessions, accounts, alert preferences, user) were removed and counted zero; the whole `makeyev_e2e` database was dropped, leaving the dev mongod with only its original `admin`, `config`, `dev` and `local` databases. Ports 3100, 3199 and 27017 were stopped.

### Checks

- `node .cache/verify-admin-receipt.mjs`: 92/92 checks passed, ended `ADMIN RECEIPT CHECKS OK` (early runs failed only script setup issues: state language keys, a Playwright API misuse for the `required` property, a sign-in request without an Origin header, a bad seed fulfillment status, and waiting out the sign-up rate limit; none were app defects).
- No app source changed in this pass, so typecheck, lint, build and tests were not re-run. `npm test` was run at the start of this continuation and passed: 231 files / 2,709 tests.
- Not checked: the admin receipt button when the mail provider fails (only the success path was driven), real Resend delivery, real PayPal flows, the live concurrent admin broadcast submissions noted as not checked in follow-up 15, and lawyer reviews. Remaining items require owner decisions: Step 45 shop details, Step 25 OCR provider/samples, Step 44 assistant and international shipping.

## Verification follow-up 19: admin receipt failure path (2026-12-28)

Follow-up 19 checked what the admin sees when the mail provider fails during the receipt resend. The check found a real UI defect: the server action threw on a failed send, so Next.js replaced the whole admin orders page with its generic "This page couldn't load" error screen (React error #441) instead of keeping the order card with a message. That behavior was fixed in this pass.

- Source changes: `resendOrderReceipt` in `src/server/shop/adminActions.ts` now returns a short state (`src/features/shop/receiptForm.ts`) instead of throwing on an expected mail failure, invalid input, a non-admin session or a missing order. The receipt form in `src/features/shop/AdminOrders.tsx` is now a small `ReceiptForm` component with `useActionState` and `useFormStatus` (pending button state, spinner, disabled while sending). A failed send shows a localized inline message with `role="alert"` and test id `admin-order-receipt-error`; the changed-order guard, confirmation check, idempotent stamp, audit record and double-locale refresh are unchanged. New keys `shop.admin.receiptErrors` were added to both `src/i18n/he.ts` and `src/i18n/en.ts`. No new dependency, route or collection was added.
- Unit test first: the `resendOrderReceipt` tests in `tests/unit/shopAdminActions.test.ts` were rewritten to expect returned states (`forbidden`, `invalid`, `not_found`, `failed`, and `ok` on success). They failed against the old throwing action (`formData.get is not a function` because the old signature was `(formData)`) and passed after the fix: 40/40 tests in the file, including the failed-send case that asserts no audit row and no refresh.
- Live setup: the production build was rebuilt and served on port 3100 with a fresh `makeyev_e2e` database. Mail was on with the local Resend stub on port 3199 (`RESEND_API_KEY=re_local_stub`, `RESEND_BASE_URL=http://127.0.0.1:3199`), extended with a fail mode that answers HTTP 500 for `POST /emails` and an attempts log. A throwaway admin was created through public sign-up, verified through the stub mail and given the admin role in the test database. One paid Hebrew order with no `receiptNotifiedAt` was seeded.
- Failure path: with fail mode on, the admin order card showed the receipt form, the confirm box was checked and the button was pressed. The server action returned HTTP 200 with the state (not a 500), the admin page and order card stayed rendered, the form stayed available for a retry, and the localized Hebrew error appeared: "לא ניתן לשלוח את הקבלה. ההזמנה לא השתנתה. נסו שוב." with `role="alert"`. No page errors or console errors occurred. The order had no `receiptNotifiedAt`, no `shop.order.receipt` audit row was written, the stub logged one failed attempt to the buyer address, and no message was stored. Recovery: with fail mode off, the same card's form succeeded, the sent note appeared, the form disappeared, `receiptNotifiedAt` was set, one audit row was written and the stub stored one mail to the buyer.
- Locale and viewport check: the failure message was also checked in English light desktop (1440) and Hebrew dark mobile (360). The English message read "The receipt could not be sent. The order was not changed. Try again." The receipt box fit both viewports, the 360 page had no horizontal overflow, and there were no page errors. Screenshots of the receipt box were viewed for both.
- Cleanup: the seeded orders, audit rows and throwaway admin (sessions, accounts, user) were removed, the whole `makeyev_e2e` database was dropped (remaining databases: `admin`, `config`, `dev`, `local`), ports 3100, 3199 and 27017 were stopped, and the scratch scripts and screenshots were deleted.

### Checks

- `node .cache/verify-receipt-failure.mjs`: 26/26 checks passed after the fix (first run on the old build reproduced the generic error page and also showed script-level stub assertions counting the verification mail; the stub assertions were corrected to filter the buyer address, no app issue there).
- `node .cache/verify-receipt-failure-locales.mjs`: 8/8 checks passed.
- `npx vitest run tests/unit/shopAdminActions.test.ts`: 40/40 passed. `npx vitest run tests/unit/i18nKeyParity.test.ts tests/unit/i18nLocales.test.ts`: 19/19 passed. `npm run typecheck`, `npm run lint` and `npm run build` passed. `npm test`: 231 files / 2,709 tests passed.
- Not changed, flagged for a follow-up decision: `refundShopOrder` and the other plain-form admin actions still throw on expected provider or validation failures, so a PayPal failure on the refund form could show the same generic error page. This pass did not change them, in line with the rule not to restructure unrelated working code. Still not checked: real Resend delivery, real PayPal flows, the live concurrent admin broadcast submissions noted in follow-up 15, and lawyer reviews. Remaining items require owner decisions: Step 45 shop details, Step 25 OCR provider/samples, Step 44 assistant and international shipping.

## Verification follow-up 20: refund and fulfilment admin actions return inline errors (2026-12-29)

Adds to the records above. App changes:

- `src/server/shop/adminActions.ts`: `refundShopOrder` and `updateFulfillmentStatus` now take the previous action state plus `FormData` and return a short state (`src/features/shop/refundForm.ts`, `src/features/shop/fulfillmentForm.ts`) instead of throwing on expected cases. Refund messages: `forbidden`, `invalid` (reference, confirmation, attempt id or amount), `not_found` (missing/unpaid order), `no_capture`, `exceeds_remaining`, `not_configured`, `failed` (PayPal rejected or threw, or the store write failed; the PayPal error is logged as a short message and the order is not recorded). No-op refunds (already fully refunded or repeated attempt id) return `ok: true` after refreshing as before. Fulfilment messages: `forbidden`, `invalid` (reference, status or tracking fields), `not_found`. The shipping notification failure is still logged and swallowed after a successful status save.
- `src/features/shop/AdminOrders.tsx`: the fulfilment and refund forms are now `FulfillmentForm` and `RefundForm` components using `useActionState`, with `useFormStatus` pending buttons and localized inline `role="alert"` messages (`admin-order-fulfillment-error`, `admin-order-refund-error`). The receipt form was refactored onto the same shared `OrderSubmitButton` / `OrderActionError` helpers; its behavior and test ids are unchanged.
- `src/i18n/en.ts` and `src/i18n/he.ts`: new keys `shop.admin.refundErrors` and `shop.admin.fulfillmentErrors` in both languages.
- `tests/unit/shopAdminActions.test.ts`: the `updateFulfillmentStatus` and `refundShopOrder` tests were rewritten for the returned states, including the failed PayPal and failed store write cases. 40/40 in the file.

### Checks

- `npx vitest run tests/unit/shopAdminActions.test.ts tests/unit/i18nKeyParity.test.ts tests/unit/i18nLocales.test.ts`: 59/59 passed.
- `npm run typecheck`, `npm run lint` and `npm run build` passed. `npm test`: 231 files / 2,709 tests passed.
- Not checked live in a browser this pass: the refund form's PayPal failure path (PayPal was not called), Hebrew RTL/360px rendering of the new inline error lines, or the real PayPal refund flow. Still open: the review and question admin actions (`hide/unhide/deleteShopReviewAction`, `answer/hide/unhide/deleteShopQuestionAction`) remain plain throwing forms and could show the same generic error page on an expected race/validation failure; the stock actions are already caught in `AdminStock.tsx`. Remaining items require owner decisions: Step 45 shop details, Step 25 OCR provider/samples, Step 44 assistant and international shipping.

## Verification follow-up 21: review and question admin actions return inline errors (2026-12-29)

Adds to the records above. App changes:

- `src/server/shop/adminActions.ts`: the seven review and question moderation actions (`hideShopReviewAction`, `unhideShopReviewAction`, `deleteShopReviewAction`, `answerShopQuestionAction`, `hideShopQuestionAction`, `unhideShopQuestionAction`, `deleteShopQuestionAction`) now take the previous action state plus `FormData` and return a `ModerationActionState` from `src/features/shop/moderationForm.ts`. Messages: `forbidden` (non-admin), `invalid` (missing id, or an answer that fails the schema), `not_found` (review/question gone or no longer matching), `blocked` (answer text blocked by moderation), with audit and refresh behavior unchanged on success. The id helpers return null instead of throwing.
- `src/features/shop/ModerationControls.tsx`: shared client helpers `ModerationSubmitButton` (pending spinner, keeps button box), `ModerationError` (localized inline `role="alert"` with generic fallback), `ModerationActionForm` (hide/unhide form with its own `useActionState`) and `ConfirmModerationForm` (delete behind the existing confirmation dialog with its own state). The file was renamed from `ModerationForm.tsx` because Windows treats `ModerationForm.tsx` and `moderationForm.ts` as the same file.
- `src/features/shop/AdminReviews.tsx` and `src/features/shop/AdminQuestions.tsx`: review hide/unhide/delete and question hide/unhide/delete use the shared forms; the question reply form is now `QuestionAnswerForm` with `useActionState` and its own inline error. Error test ids: `admin-review-hide-error`, `admin-review-unhide-error`, `admin-review-delete-error`, `admin-question-answer-error`, `admin-question-hide-error`, `admin-question-unhide-error`, `admin-question-delete-error`.
- `src/i18n/en.ts` and `src/i18n/he.ts`: new keys `shop.admin.reviews.actionErrors` and `shop.admin.questions.actionErrors` in both languages.
- `tests/unit/shopAdminActions.test.ts` and `tests/unit/shopQuestionAdminActions.test.ts`: the review and question action tests were rewritten for the returned states (`forbidden`, `invalid`, `not_found`, `blocked`, success), keeping the audit-redaction and refresh assertions. 40/40 and 7/7 in those files.

### Checks

- `npx vitest run tests/unit/shopAdminActions.test.ts tests/unit/shopQuestionAdminActions.test.ts tests/unit/i18nKeyParity.test.ts tests/unit/i18nLocales.test.ts`: 66/66 passed.
- `npm run typecheck`, `npm run lint` and `npm run build` passed. `npm test`: 231 files / 2,709 tests passed.
- Not checked live in a browser this pass: Hebrew RTL/360px rendering of the new moderation error lines, the delete confirmation dialog flow after the component change, and the `blocked` answer message with a real browser form. Remaining items require owner decisions: Step 45 shop details, Step 25 OCR provider/samples, Step 44 assistant and international shipping.

## Verification follow-up 22: unified modern email template style (2026-12-29)

Adds to the records above. App changes:

- Added `src/server/mail/theme.ts` with one shared palette and inline-styled shell: warm cream page `#F5F2EC`, rounded white card (`border-radius:16px`, stone border `#E4DED3`), navy ink `#18293C`, muted stone text, soft inner panels, one dark pill CTA and the brand wordmark. `renderMailShell` repeats direction and alignment on `<html>`, `<body>`, the wrapper table and the content cell; `mailButton`, `mailLink`, `mailHeading` and `mailRule` escape their inputs at the shared boundary.
- Migrated all 17 email builders across 15 template modules plus auth: verification/reset/delete-code mails, shop receipt/shipped/cancellation, marketing confirmation/broadcast, price confirm/drop/broadcast, stock confirm/back/return, rate-expiry, rate-change, mortgage reset, insurance renewal, task reminder, contact form and support ticket. Auth OTP keeps the `#0f5c4b` code accent inside a soft code chip and the auth CTA stays a full-width block button. Receipt and shipment tables use subtle dividers and grouped summary rows; tracking details, alert cards, reminder details and disclaimers sit in soft panels. Contact/support keep their English labels, `<strong>` label markup and `dir="auto"` value cells while dropping the old `#555555`/`#2A85BE` table chrome.
- Preserved all existing copy, text alternatives, escaping, links, legal advertisement placement, test ids and RTL/LTR handling. No dependency, route, collection, schema or i18n copy changed.
- Added `tests/unit/mailTheme.test.ts` (4 tests) covering shell direction, wider digest width, escaping in shared helpers, and that every email builder renders the shared card/wordmark without the legacy harsh colors.

### Checks

- `npx vitest run tests/unit/mailTheme.test.ts` passed (4/4). Focused email/notify tests passed before the full suite.
- `npm test`: 232 files / 2,713 tests passed. `npm run typecheck`, `npm run lint` and `npm run build` passed.
- Rendered 21 preview mails (Hebrew and English, RTL and LTR, across auth, shop, alerts, reminders, contact and support) to temporary files outside the repo. Playwright checked all 21 at 390px and 1280px widths with no horizontal overflow; screenshots viewed at both widths for 15 representative templates.
- Not checked live this pass: real Resend delivery and the browser pass for follow-ups 20/21 moderation/order inline errors (still pending). Remaining items require owner decisions: Step 45 shop details, Step 25 OCR provider/samples, Step 44 assistant and international shipping.

## Verification follow-up 23: inline admin action errors browser pass and admin locale links (2026-12-29)

Adds to the records above. This closes the browser pass left pending by follow-ups 20 and 21 and fixes the English admin navigation defect it found.

- Browser pass for follow-ups 20/21 (production build on port 3100, fresh `makeyev_e2e` database, mail off and PayPal unconfigured, no external call): admin orders at Hebrew RTL 360 dark and English LTR 1440 light; admin reviews at Hebrew RTL 360 light and English LTR 1440 light; admin questions at Hebrew RTL 360 dark and English LTR 1440 light. Refund form: `not_configured` and `exceeds_remaining` inline errors keep the page and order card rendered and leave the order unchanged. Fulfilment form: `invalid` (tracking with angle brackets) and `not_found` (order row removed behind the open page) show inline. Reviews: hide succeeds (stored hidden with the admin email), hide/unhide/delete `not_found` show inline; the delete confirmation dialog opens, cancel leaves the row published, confirm soft-deletes with an audit row and hides the actions; dialog action order flips for RTL (confirm at the right/start edge) and LTR (confirm at the left/start edge). Questions: a blocked answer shows the localized inline message and stores no answer, a clean answer stores and clears the line, hide succeeds, unhide/delete `not_found` show inline, and the delete dialog cancel/confirm follows the same RTL/LTR order and audit rule. Every error line has `role="alert"`, fits inside its card and the checked viewport width, with no horizontal page overflow. A failed submission resets the uncontrolled form (React form action), so a retry needs the confirmation checkbox ticked again, as a real user would do.
- Defect found and fixed: on English admin pages the shared `Link` adapter already adds `/en`, and `AdminShell`, `AdminInbox` and `AdminProducts` added it again, producing `/en/en/admin/...` prefetch and navigation 404s. Admin pagination and analytics range links were plain anchors built from the locale-stripped `usePathname()`, so they dropped `/en` and navigated to the Hebrew admin page. Fix: those components now pass unprefixed app paths to `Link` (which maps them into the current locale segment), and the pagination and range anchors in `AdminOrders`, `AdminReviews`, `AdminQuestions` and `AdminAnalytics` are `Link` too. Hebrew URLs are unchanged.
- Lasting e2e assertions added to `signedInShop.spec.ts` (admin smoke loop, both locales): admin rail `href` is `${prefix}/admin/questions` and `${prefix}/admin/inbox`, inbox question link is `${prefix}/admin/questions?status=published`, product review link starts with `${prefix}/admin/reviews?product=`, analytics range link starts with `${prefix}/admin/analytics`. New page-object locators in `e2e/pages/GatedAreasPage.ts`.
- Checks: one-off browser script `node .cache/verify-admin-inline-errors.mjs` (removed after the run): 103/103 checks passed, ending `ADMIN INLINE ERRORS CHECKS OK`. `npm run typecheck`, `npm run lint` and `npm run build` passed. `npm test`: 232 files / 2,713 tests passed. `E2E_BASE_URL=http://localhost:3100` with `MONGODB_URI` on `makeyev_e2e` and `npx playwright test e2e/tests/ui/signedInShop.spec.ts --project=ui-chromium`: 3/3 passed, including the new href assertions. Screenshots of the Hebrew 360 dark/light error lines, the RTL delete dialog and the English 1440 error lines were viewed: the error line renders under the form in red without breaking the layout, and the RTL/LTR dialog action order matches the assertions.
- Cleanup: the server and mongod were stopped and the scratch database, script, screenshots and `f23-*` scratch files were removed. No commit was made in this pass.
- Not checked: the refund `failed` branch where PayPal itself rejects the refund or the store write fails (no PayPal sandbox app in this run; covered by unit tests), the refund `invalid` message in a browser, real Resend delivery (mail off), a real PayPal capture/refund, and widths other than 360 and 1440 for these error lines. Remaining items require owner decisions: Step 45 shop details (live PayPal webhook, price, shipping, stock, size chart, fees, invoices/VAT, carrier tracking, retention and lawyer review of the cancellation and marketing copy), Step 25 OCR provider/samples, the deferred Step 44 assistant and international shipping.

## Verification follow-up 24: international shipping browser pass and fixes (2026-12-30)

Adds to the record above. The international shipping implementation from 2026-12-30 was browser-verified and two defects it had were fixed.

- Browser pass (production build on port 3100, fresh `makeyev_e2e` database, mail off, placeholder PayPal credentials, no external call): admin shipping at Hebrew RTL 360 dark and English LTR 1440 light; checkout bag with a US destination at Hebrew 360 and payload check. One-off script `node .cache/verify-shipping.mjs` (removed after the run): 43/43 checks passed, ending `SHIPPING CHECKS OK`. Checked: admin shipping title/create/list with no horizontal overflow; invalid negative rate refused inline with no row created; US rate created at 60, edited to 75, paused (bag disables checkout and shows the unavailable note), resumed (bag shows 75 shipping and total 204), client postal validation rejecting `1` for US, checkout body carrying country `US` and postal `10001`, delete confirmation cancel keeping the row and confirm removing it, empty state after delete, audit actions `shop.shipping.create/update/set_active/delete` with no admin email in metadata, and the order route returning 422 `shipping_unavailable` for US before the rate exists and after it is deleted.
- Defect 1 fixed: the admin shipping page failed React hydration (error #418) because `Intl.DisplayNames` and `Intl.Collator` give different Hebrew country names and order in Node and in the browser (for example FK, HK and PS labels differ and PS sorts in a different place). `src/features/shop/countries.ts` now carries static `SHOP_COUNTRY_NAMES` (Hebrew and English for all 249 codes) and precomputed `SHOP_COUNTRY_ORDER` per language; `shopCountryName` and `shopCountryOptions` no longer call Intl at render time, so server and browser render identical names and order. `tests/unit/shopCountries.test.ts` now checks that every code has both names and that options follow the stored order.
- Defect 2 fixed: in `src/features/shop/AdminShipping.tsx` the create-rate form reset after a refused rate, which switched the country select to the first option (Uganda in Hebrew order), so fixing the amount and retrying could create a rate for the wrong destination. The country and amount are now controlled and the form reset is prevented on the create form; a successful create clears both. New lasting e2e test `admin shipping create keeps the chosen country after a refused rate` in `signedInShop.spec.ts` with locators and `submitInvalidShippingRate` in `GatedAreasPage`; it asserts the English error text, the kept `US` country and `-5` amount at 360px with no horizontal overflow.
- Checks: `npm run typecheck`, `npm run lint` and `npm run build` passed. Focused unit tests: `shopCountries` (5), `shopShipping` (9), `shopShippingActions` (10), `shopAddress` (9), `shopCheckout` (4) all passed. `npx playwright test e2e/tests/ui/shop.spec.ts --project=ui-chromium`: 25/25 passed. `signedInShop.spec.ts`: 3 passed, 1 skipped on the final run because the throwaway sign-up hit the rate limit after repeated runs (the buyer profile test passed earlier in this pass). Cleanup: the scratch scripts were removed, the `makeyev_e2e` database was dropped, and ports 3100 and 27017 were stopped.
- Not checked: a real PayPal international order, real mail, widths other than 360 and 1440 for the shipping admin, carrier/zones beyond per-country flat rates. Remaining plan items still need owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant.

## Verification follow-up 25: address book and saved-address checkout (2026-12-30)

Adds to the record above. Browser-checked the profile address book and checkout with a saved international address; fixed one defect.

- Browser pass (production build on port 3100, fresh `makeyev_e2e` database, mail off, placeholder PayPal credentials, no external call; an active US flat rate of 75 ILS seeded in the test database): Hebrew RTL dark 360 for the profile address book, saved address card and bag; English LTR light 1440 for the profile card and edit flow. One-off script `node .cache/verify-address-shipping.mjs` (removed after the run): 29/29 checks passed, ending `ADDRESS SHIPPING CHECKS OK`. Checked: an invalid US address shows the localized error, stores no row and keeps the modal open with the typed name, country and postal code; a valid US address saves, the card shows the Hebrew and English country names and postal code with the default badge; the bag selects the saved US address by default, shows the 75 shipping and 204 total, hides the manual form, and a mocked checkout carries the saved country `US`, postal `10001`, city and phone; invalid edit shows the error, keeps the edited street and country sub-selection, then a valid edit stores and displays the new postcode and street; no horizontal overflow at 360 or 1440; no page errors.
- Defect fixed: the address book create and edit forms (uncontrolled forms with a server action) reset after a refused address, so a small phone or postal mistake cleared every typed field and switched the country back to Israel. `src/features/shop/AddressBook.tsx` now prevents the form reset on both forms, keeping the typed values until a save succeeds; the create modal unmounts after success so the next one starts clean.
- Lasting e2e coverage: new test `address book keeps a refused international address and saves it` in `signedInShop.spec.ts`, with add-address locators and helpers in `ProfilePage`; it types a US address with a bad phone at Hebrew 360 dark, checks the error text and kept name, country and postal code, then saves and checks the card text and no overflow. Also extended `e2e/fixtures/session.ts` cleanup to remove `shop_addresses` rows created through the UI for the throwaway account, not only seeded ones.
- Checks: `npm run typecheck`, `npm run lint` and `npm run build` passed. `npx playwright test e2e/tests/ui/signedInShop.spec.ts e2e/tests/ui/profile.spec.ts --project=ui-chromium`: 10/10 passed (the buyer profile, the new address book test, the admin smoke and shipping create test, the marketing broadcast test, and all five profile gate tests). Cleanup: scratch scripts removed, the `makeyev_e2e` database dropped, and ports 3100 and 27017 stopped.
- Not checked: a real PayPal order, real mail, and address book layouts at tablet width; remaining plan items still need owner decisions (Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant).

## Verification follow-up 26: address book and add modal at tablet widths (2026-12-30)

Adds to the record above. No app source, route, dependency or collection changed in this pass.

- Browser coverage: extended the signed-in test `address book keeps a refused international address and saves it` in `e2e/tests/ui/signedInShop.spec.ts` to check tablet widths after the address is saved: Hebrew 768 light (`dir="rtl"`) and English 1024 light (`dir="ltr"`). At each width the saved address card shows `US Home`, the local country name and the postal code, the page has no horizontal overflow, and the add-address modal stays fully inside the viewport. Added `closeAddressCreate` to `e2e/pages/ProfilePage.ts` to close the modal through its own close control.
- Checks: `npm run typecheck` and `npm run lint` passed. `npx playwright test e2e/tests/ui/signedInShop.spec.ts --project=ui-chromium -g "address book keeps"` passed (1/1). The test used the local production build on port 3100 with a fresh `makeyev_e2e` database and mail off.
- Cleanup: the `makeyev_e2e` database was dropped (only `admin`, `config`, `dev` and `local` remain) and ports 3100 and 27017 were stopped.
- Not checked: a real PayPal order, real mail, and the saved-address bag layout at tablet width. Remaining plan items still need owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant.


## Verification follow-up 27: saved address checkout at tablet widths (2026-12-30)

Adds to the record above. No app source, route, dependency or collection changed in this pass.

- Browser coverage: added the signed-in e2e test `saved address checkout fits the bag at tablet widths` in `e2e/tests/ui/signedInShop.spec.ts`. With a seeded default saved address and one bag item, at Hebrew 768 light (`dir="rtl"`) and English 1024 light (`dir="ltr"`) on the bag page: the checkout form and saved-address picker are visible, the saved address button shows `E2E Home` and is pressed, the manual form starts closed, opening the new-address form shows the prefilled name, returning to the saved address closes the manual form again, and the page has no horizontal overflow at each step. Added saved-address picker locators and `checkoutSavedAddress(id)` to `e2e/pages/ShopPage.ts`.
- Checks: `npm run typecheck` and `npm run lint` passed. `npx playwright test e2e/tests/ui/signedInShop.spec.ts --project=ui-chromium -g "saved address checkout fits the bag"` passed (1/1). The test used the local production build on port 3100 with a fresh `makeyev_e2e` database and mail off.
- Cleanup: the `makeyev_e2e` database was dropped (only `admin`, `config`, `dev` and `local` remain) and ports 3100 and 27017 were stopped.
- Not checked: a real PayPal order and real mail. Remaining plan items still need owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant.


## Verification follow-up 28: applied document value provenance and input sync (2026-12-30)

- Session provenance: applying reviewed values from an uploaded document now records, per track and field, which document supplied the value and the raw text typed from it. The existing track card shows these lines under the fields (field label, formatted value, source filename) while editing; editing that field by hand, removing the track or loading another plan clears them. `src/features/refinance/documentReview.ts` gained `fieldSourceKey`, `recordAppliedFieldSources`, `clearFieldSources` and `dropTrackFieldSources`; `RefinancePage.tsx` wires them into apply, manual edits, track removal and plan load. Nothing is persisted in the saved refinance snapshot: storing document ids there still needs the owner's data-model decision, and a document can be deleted after its values are applied. Hebrew and English keys `refinance.documentImport.appliedFromHeading` and `.sourceFile` were added to both language files.
- Defect fixed: after applying a reviewed value, the calculation state updated but the number input still showed the old text (the balance field stayed empty). `NumberField` in `RefinancePage.tsx` now replaces its visible text when the value changes from outside while keeping the typed text during typing (a trailing decimal point still survives). A browser test caught this before the fix.
- Tests: `tests/unit/documentReview.test.ts` grew from 30 to 35 cases (only changed fields get a source, empty changes keep the map, a second document replaces the source it changes, manual edit drops one field, track removal drops that track). New signed-in e2e test `applied document values show their source until edited by hand` in `e2e/tests/ui/signedInVerification.spec.ts` uploads a 1x1 PNG, applies a balance of 850,000 and checks the input value and source line at Hebrew dark 360 (RTL) and English light 1440 (LTR), then checks the source disappears after a manual edit and removes the upload; added document/import locators to `e2e/pages/RefinancePage.ts` and cleanup of `refinance_documents` and `saved_refinances` for the throwaway account in `e2e/fixtures/session.ts`.
- Checks: `npm test` passed before the source change (238 files / 2,763 tests); focused `npx vitest run tests/unit/documentReview.test.ts` 35/35 passed; `npm run typecheck`, `npm run lint` and `npm run build` passed. Focused Playwright run passed 6/6 (the new provenance test and five refinance input/seed tests); `refinance.spec.ts` 14/14 passed on a full rerun. One combined run of `refinance.spec.ts` + `refinanceProposal.spec.ts` had a single failure in the calculator-seed test (rate showed 6 instead of 5.75 while a mocked live prime arrived) that passed alone and in the full rerun; it was not changed in this pass.
- Cleanup: the `makeyev_e2e` database was dropped and ports 3100 and 27017 were stopped.
- Not checked: a real OCR provider (none chosen), persistence of document provenance in a saved plan, real PayPal and real mail. Remaining plan items still need owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the saved-plan provenance shape, and the deferred Step 44 assistant.

## Verification follow-up 29: saved-plan document provenance (2026-12-30)

Adds to the record of follow-up 28. App changes:

- `src/features/refinance/documentReview.ts`: added `SavedFieldSource` (`trackId`, `field`, `documentId`, `filename`), `serializeFieldSources` (track and field order, drops removed tracks, empty id becomes null), `restoreFieldSources` (keeps only tracks in the form, first duplicate wins, ignores unknown fields and blank filenames) and `forgetFieldSourceDocumentId` (clears the stored id of a removed upload while keeping its filename note). `AppliedFieldSource.rawText` is now optional because the review raw text stays in the session and is not stored in a saved plan.
- `src/server/refinances/schema.ts`: snapshot version 4 gains an optional `fieldSources` array of `{ trackId (1..60), field (reviewable field enum), documentId (1..64 or null), filename (1..200) }`, capped at 60 entries, defaulting to empty. No version bump: older version 1 to 3 records normalize with `fieldSources: []`, and older version 4 records without the field read with an empty list. Extra properties are refused.
- `src/features/refinance/snapshot.ts`: `RefinanceSnapshot` carries `fieldSources`; `buildRefinanceSnapshot` takes optional entries, drops ones for tracks not in the form and still requires the schema to accept them (a malformed entry refuses the save).
- `src/features/refinance/SaveRefinanceButton.tsx` and `RefinancePage.tsx`: the save control receives the session provenance map and serializes it next to the snapshot; loading a saved plan restores the source lines, and removing an upload forgets its document id.

### Checks

- Unit tests first: `tests/unit/documentReview.test.ts` grew from 35 to 40 cases (order and removed-track filtering, restore rules, duplicate entries, blank filename and unknown field, forgetting a removed document id, save/reload round trip without raw text); `tests/unit/savedRefinanceSchema.test.ts` grew from 10 to 17 cases (default empty, accepted entries, malformed entries, 60-entry cap, normalization of old versions); `tests/unit/refinanceSnapshot.test.ts` gained one provenance case (stores known tracks, drops removed tracks, refuses malformed entries); `tests/unit/savedRefinanceRepo.test.ts` input updated for the defaulted field. The four focused files passed 73/73 and the refinance-related unit set 111/111.
- `npm run typecheck`, `npx eslint` on the changed files and `npm run build` passed.
- Signed-in browser test `applied document values show their source until edited by hand` in `e2e/tests/ui/signedInVerification.spec.ts` was extended: after applying a balance of 850,000 it removes the upload (the note stays), saves a named plan, reopens it by deep link and checks the restored input value and source line, then edits the balance by hand, saves in place, reopens the plan and checks that the source stays cleared. It passed at Hebrew dark 360 (RTL) and English light 1440 (LTR). Added `removeDocument`, `saveNewPlan` and `saveInPlace` to `e2e/pages/RefinancePage.ts`. The first run failed only at the old remove-upload step at the end (after a reload the upload panel is gone), so that step moved earlier; no app defect was found.
- `e2e/tests/ui/refinance.spec.ts` + `e2e/tests/ui/refinanceProposal.spec.ts`: 62 passed, 1 failed. The failure was the same intermittent calculator-seed case noted in follow-up 28 (rate showed 6 instead of 5.75 while a mocked live prime arrived), which passed 3/3 alone with `--repeat-each=3`; it was not changed in this pass.
- Cleanup: the `makeyev_e2e` database was dropped (only `admin`, `config`, `dev` and `local` remain), ports 3100 and 27017 were stopped, and `test-results` was removed.
- Not checked: a real OCR provider (none chosen), real PayPal and real mail. The provenance entry keeps a document id that may point to a deleted upload after it is later removed outside the editing session (no UI links to it). Remaining plan items still need owner decisions: Step 45 shop details, Step 25 OCR provider/samples and the deferred Step 44 assistant.

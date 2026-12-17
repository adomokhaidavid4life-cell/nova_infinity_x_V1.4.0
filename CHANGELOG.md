# Changelog

## 1.4.0 - Protected app delivery and Source Code Edition
- **The calculator is no longer in the public website.** The workspaces and all the mathematics are built into a separate bundle, embedded in the new `app-bundle` function and served at `/api/app/workspaces.js` only to a signed-in account whose plan is active at that moment (401 signed out, 403 without a plan, re-checked against Gumroad daily). The public JavaScript dropped from 477 kB to 166 kB.
- Build guards: a Vite plugin fails the build if any protected source file reaches the public bundle, and `scripts/check-public-bundle.mjs` fails if calculator content appears anywhere in `dist/`. Both were shown to fail when a leak is introduced.
- New `npm run source-edition`: generates a calculator-only project (no accounts, paywall, server, database or payment code) for the Source Code product, and verifies its own output.
- Trade-off: the signed-in app needs a connection to load, so offline use of the paid app is gone (the sign-in screen still loads offline).
- 14 new server tests and 6 new browser checks for who can obtain the calculator code.

## 1.3.2 - Security and billing fixes found by end-to-end verification
- **Billing fix:** `subscription_cancelled_at` is Gumroad's membership END date, not the cancellation moment. The old rule added a full extra period (31 / 366 days) after it, so cancelled members kept access for up to about a year. Access now ends at the earliest of `subscription_ended_at` / `subscription_cancelled_at`.
- Rate limiting no longer trusts `X-Forwarded-For` (caller-controlled); only Netlify's `x-nf-client-connection-ip` is used.
- Registration rejects NUL/control characters in email and display name with 400 (they used to cause a 500).
- Re-entering a still-valid key by its owner refreshes a stale (e.g. lapsed-then-renewed) entitlement immediately.
- Licence-key binding hash is case-insensitive; falls back to the Gumroad purchase `id` if `sale_id` is missing.
- Content-Security-Policy is now enforced (verified clean in Chromium); added `Strict-Transport-Security`.
- 8 new unit tests (auth helpers, cancellation semantics). 873 tests in total.

## 1.3.1 - Verification release
- Regenerated `package-lock.json` so it matches `package.json` (adds `@neondatabase/serverless` and `@types/node`; `npm ci` now works).
- First run of `typecheck`, `lint`, `test` and `build` against real dependencies. All pass.
- Fixed 9 ESLint `no-loss-of-precision` errors in `src/series/estimate.test.ts` and `src/series/identify.test.ts` by writing over-precise reference literals in their shortest round-trip form. The parsed values are identical, so no test behaviour changed.
- No application or Netlify function source changes were needed.

## 1.1.0

### Added
- **Numerical Methods workspace**: bisection, Newton (exact symbolic derivative) and secant root finding; trapezoid, Simpson, adaptive Simpson and Romberg integration. Iteration and refinement tables, observed order of convergence, convergence plots, and integrals compared with the exact value when the symbolic engine finds one.
- **Sequences & Series workspace**: sequence limits (exact where possible, numerical with an honest error bar otherwise), nth-term, geometric, ratio, root, comparison, integral and alternating-series tests, series sums with an error estimate, closed-form matches, and recurrences with fixed points, stability and cobweb diagrams.
- **Graphing sliders**: letters `a b c d h k m n p q r s t` in a formula become parameters with a slider, a typed value, an animate button and an editable range.
- Shared plot and table components (`src/components/ui`), with legible text on phones.
- About 270 automated tests added (828 in total), including references computed independently with mpmath.

### Changed
- Algebra and Calculus history is now stored per browser in `localStorage`. Supabase, its migrations and its environment variables are removed, so the app needs no setup and no backend.
- Package metadata, social preview tags and the README describe this project instead of the starter template.

### Fixed
- **Graphing canvas grew without limit below the `lg` breakpoint** (tablets, phones, narrow windows): the single-column grid track was sized by its content, so the SVG's own width fed back into the width measurement. Every workspace grid now uses an explicit `minmax(0, 1fr)` track.
- The first-open state of the new workspaces shows a worked example instead of an empty panel.

### Removed
- `.env`, `.bolt/`, `supabase/`, `src/lib/supabase.ts` and the `@supabase/supabase-js` dependency, with the 12 packages only it needed pruned from `package-lock.json`.

## 1.2.0 - Account foundation
- Added customer registration and sign-in screens with responsive styling.
- Added Netlify Functions for registration, login, current-session lookup and logout.
- Added scrypt password hashing and hashed opaque session tokens.
- Added PostgreSQL schema for users, sessions, the five agreed products, entitlements and licence activations.
- Preserved all existing mathematics workspaces and engines.
- Gumroad verification and paid-entitlement enforcement remain the next implementation stage.

## 1.3.0 - Purchases and access control
- Added Gumroad licence activation (server-side verification, one key per account, encrypted storage, daily re-verification).
- Added entitlement rules for the five products; the app requires hosted, lifetime, annual, monthly or bundle access. Source Code alone does not unlock hosted access.
- Added a purchase and activation screen, an Account panel with plan list and change-password.
- Hardened authentication: scrypt N=65536 with transparent upgrade of old hashes, rate limiting, timing equalisation, Origin checks, expired-session purge.
- Fixed the service worker caching `/api/*` responses; cache bumped to v2.
- Added security headers (CSP in Report-Only), migration `002`, `DEPLOYMENT.md`, `STATUS.md`, updated `.env.example`.
- Added `@types/node` and a functions typecheck (`tsconfig.functions.json`).
- Lockfile still needs regenerating with `npm install` (see `STATUS.md`).

# Status: what is done, tested and pending

Legend: **Verified** = actually executed and passed, with what it ran against stated. **Not verified** = could not be
run in the build environment; it is listed so nobody assumes otherwise.

## Verification run (v1.4.0)

| Layer | What ran | Result |
|---|---|---|
| Project commands | `npm install`, `typecheck` (strict, app + functions against real Neon types), `lint`, `test`, `build` (Node 22.23.5) | all exit 0; 44 test files, 873 tests; build includes the leak guards |
| SQL | both migrations on real PostgreSQL 16, then run a second time | clean; idempotent; the 6 expected tables |
| Server, end to end | the real function handlers + the real `@neondatabase/serverless` driver + real Postgres (only the HTTP hop to Neon is a local stand-in); Gumroad mocked | 124 / 124 attack and behaviour checks (14 are about who can obtain the calculator code) |
| Browser | real Chromium, **enforced** CSP, full journey: register, paywall, bad key, activate, workspace, service worker, offline, sign-out, sign-in; scan of every public file for calculator content; 13 guessed URLs; direct function URL | 35 / 35 |
| Browser sweep | all 8 workspaces, desktop and phone viewport, input typed and an action clicked, under enforced CSP | 0 CSP violations, 0 page errors |
| Netlify runtime | `netlify-cli` 27.20.1 `netlify dev`: real `netlify.toml` parsing, rewrites, headers, function bundling (the 600 kB bundle embedded in `app-bundle`) and invocation; real driver over HTTPS to a local Neon stand-in; real outbound HTTPS to a local Gumroad stand-in | 15 / 15, including the bundle served byte-for-byte to a paying account and refused without a session |
| Shipped bundle | scan of `dist/` for server secrets, env names, crypto/driver code, source maps, and calculator content | none found; public JS is 166 kB (was 477 kB before the calculator moved behind the gate) |
| Source Code Edition | `npm run source-edition` output installed and built on its own, then run in Chromium with no backend | typecheck, lint, 828 tests, build all pass; all 8 workspaces work on desktop and phone; no account/payment/server terms anywhere |
| Gumroad | response fields and semantics checked against Gumroad's official License keys help article | see bug 1 below |

The 110 server checks cover: input validation and control characters; duplicate email; SQL-injection strings stored
as data; CSRF (7 foreign-origin shapes on all 5 POST routes); wrong methods; login/session lifecycle; timing
equalisation (wrong-password and unknown-email medians within 3%); legacy-hash upgrade; hostile stored hashes;
atomic rate limiting under 40-way concurrency; X-Forwarded-For spoofing; password change; all five products;
refund / chargeback / dispute / lapsed and renewed subscriptions; two accounts racing for one key; Gumroad outage
and 5xx handling; encrypted key storage; and absence of secrets from responses and error logs.

### Protected delivery (1.4.0)
The workspaces and all the mathematics are no longer in the public site. They are compiled to a separate bundle embedded in
the `app-bundle` function, which answers 401 with no session, 403 without an active plan, and checks the plan (including the
daily Gumroad re-check) on every request. Two build guards fail the build if protected code reaches `dist/`; both were
confirmed to fail when a leak is introduced on purpose. Real limits: a paying customer's browser still receives the code
(they could save it), logins can be shared, and the paid app no longer works offline.

### Bugs found by this verification and fixed in 1.3.2
1. **Billing (most serious).** `subscription_cancelled_at` was treated as the moment of cancellation and a full period
   (31 / 366 days) was added. Gumroad documents these timestamps as the membership **end** date, so cancelled members
   kept access up to one extra month (monthly) or about one extra year (annual). Access now ends at the earliest end
   date. The old unit test asserted the bug and was replaced.
2. Rate limiting trusted the first `X-Forwarded-For` entry, which the caller controls. Only Netlify's own header is
   used now.
3. NUL and other control characters in email or display name caused a 500; they are rejected with 400.
4. An owner re-entering a key for a lapsed-then-renewed membership stayed locked out for up to 24 h; the row is now
   refreshed immediately when Gumroad confirms the key is valid.
5. Key-to-account binding is now case-insensitive and falls back to the purchase `id` if `sale_id` is absent.

Also in 1.3.2: CSP is **enforced** (verified clean in Chromium) and `Strict-Transport-Security` was added.
In 1.3.1: 9 lint errors fixed (over-precise numeric literals in two test files; values identical).

## Implemented
| Area | State |
|---|---|
| Password hashing | scrypt N=65536; old hashes still verify and are upgraded at next login |
| Sign-in hardening | rate limits (IP and email), timing equalisation, Origin check on POST routes, expired-session purge |
| Account management | change password (signs out other devices); plan list in an Account panel |
| Gumroad activation | server-side verify, per-product ID mapping, one key per account, key stored encrypted + keyed hash |
| Entitlements | rules in `entitlements.ts`; daily re-verification for refunds, chargebacks, lapsed memberships |
| Paywall | every workspace needs hosted, lifetime, annual, monthly or bundle access; source-only does not unlock hosted |
| Service worker | never caches `/api/*` |
| Headers | nosniff, frame deny, referrer, permissions, HSTS, enforced CSP |

## Not verified (cannot be done from the build environment)
- **Real Gumroad.** Responses were mocked from Gumroad's documentation. The first real purchase must be tested for
  each product (checklist in `DEPLOYMENT.md`). In particular confirm what a real cancelled and a real refunded
  membership return.
- **Real Neon.** The real driver was used, but against a local stand-in for Neon's HTTP endpoint, so Neon-specific
  behaviour (pooler, cold starts, latency, connection-string options) is untested.
- **Netlify production.** `netlify dev` was used with its edge-functions layer bypassed (that layer needs to download
  a runtime). Not seen on production: CDN behaviour, `x-nf-client-connection-ip` and `request.url` behind the real
  edge, HSTS delivery, deploy-time env scoping. The header was present in `netlify dev`.
- **Other browsers.** Only Chromium was run (Firefox and Safari were not). Google Fonts was stubbed at the network
  layer, so CSP was exercised for those hosts but real font loading was not.
- Load, long-running behaviour (30-day session expiry in real time) and a full penetration test.
- Email verification, password reset, account deletion and scheduled cleanup of old rows are not implemented.

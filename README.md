# Nova Infinity X

A scientific and advanced mathematics workspace. React 18, TypeScript, Vite, Tailwind. The mathematics runs in the browser, but the calculator code itself is only delivered to signed-in accounts with an active plan: the public site contains just the sign-in and purchase screens. Accounts, purchases and licence checks run on Netlify Functions with a Neon PostgreSQL database and Gumroad. See `DEPLOYMENT.md` for setup and `STATUS.md` for what is tested. Besides account calls, the only external request is for two web fonts from Google Fonts.

Every answer says what kind of answer it is: **exact** (derived symbolically), **approximate** (a decimal or an estimate), or **numerical evidence** (found by evaluating at large n). Nothing numerical is presented as a proof.

## Workspaces

| Workspace | What it does |
| --- | --- |
| Calculator | Scientific arithmetic, live preview, exact fractions, angle modes |
| Algebra | Simplify, factor, solve equations and systems, divide, substitute, with steps |
| Calculus | Derivatives, indefinite/definite/improper integrals, limits, continuity, asymptotes, extrema |
| Graphing | Multi-function plots, pan and zoom, asymptote-aware curves, **sliders for parameters** (write `a*sin(b*x)` and drag `a` and `b`, or animate them), per-function analysis |
| Matrices & Vectors | Arithmetic, determinant, inverse, rank, row reduction, LU, eigenvalues, vector operations |
| Complex Numbers | Arithmetic, polar/Euler forms, powers, roots, logs, polynomial equations, Argand plane |
| Numerical Methods | Bisection, Newton (with the exact symbolic derivative) and secant root finding; trapezoid, Simpson, adaptive Simpson and Romberg integration. Iteration tables, observed order of convergence, convergence plots, and every integral checked against the exact value when one exists |
| Sequences & Series | Sequence limits (exact where possible, numerical with an error bar otherwise), convergence tests (nth-term, geometric, ratio, root, comparison, integral, alternating), series sums with an error estimate and closed-form matches, and recurrences `aₙ₊₁ = f(aₙ)` with fixed points, stability and cobweb diagrams |

History for Algebra and Calculus is kept per browser in `localStorage`.

## Getting started

```bash
npm install
npm run dev        # development server
npm test           # unit tests (Vitest)
npm run typecheck  # TypeScript (app and Netlify functions)
npm run build      # public site in dist/ + protected app embedded in a function
npm run source-edition  # generate the calculator-only Source Code Edition (see below)
```

Requires Node.js 20.19+ or 22.12+.

## What the new engines do, briefly

**Numerical Methods.** Bisection reports a guaranteed error bound and refuses a sign change that comes from a pole (`1/x` on `[-1, 2]`). Newton and secant report the observed order of convergence (about 2 and 1.6), and flag repeated roots from linear convergence. Fixed rules estimate their own error by comparing `n` and `2n` panels; for Simpson's rule on `sin x` that estimate agrees with the true error to three digits.

**Sequences & Series.** Convergence is decided by the standard tests, in an order that prefers exact reasoning, and each step says whether it is exact or numerical. Sums use the method that suits the series: a closed form for geometric series, compensated direct summation for geometric-type decay, Cohen–Villegas–Zagier acceleration for alternating series (checked against the alternating-series bound), and Euler–Maclaurin with an integral tail for power-law decay. The quoted error is an estimate that was checked to cover the true error on every reference series in the test suite. A closed form such as `π²/6` is offered only as a numerical match, and only when the sum is known to 9 digits or better.

**Graphing sliders.** Letters `a b c d h k m n p q r s t` in a formula become parameters, with a slider, a typed value, an animate button and an editable range. Typing a value outside the range widens it. The symbolic analysis follows the sliders once they stop moving.

## Quality

More than 800 automated tests cover the engines. Beyond hand-checked cases they include:

- 43 series whose sums were computed independently with mpmath at 30 digits, checking both the value and that the error bar covers the true error (`src/series/references.ts`);
- 60 random smooth integrals checked against mpmath: the trapezoid and Simpson error estimates stay within a factor of 2 of the true error (typically within 1%), and the adaptive Simpson and Romberg estimates are never more than 5% too small (`src/numerics/references.ts`);
- 120 random polynomials with known roots, checking that bisection's guaranteed error bound always contains a true root, and that Newton and secant never report convergence to a non-root;
- known-answer tests for roots (√2, π/2), integrals (e − 1, π/4, 2/3), logistic-map cycles of period 2 and 4, the golden ratio, the Dottie number;
- classification tests for about 60 series of every kind, including the tricky borderline ones (`1/(n ln n)` diverges, `1/(n ln² n)` converges).

## Known limits

Be aware of these before you build on it.

- Convergence tests that say *estimated* or *checked numerically* rest on evaluating terms at large n. That is evidence. A series with extremely slow behaviour (for example logarithms of logarithms) can fool a numerical test, and the app says "could not be decided" rather than guess when the evidence is weak.
- The Calculus engine's symbolic coverage is a deliberate subset. Where it cannot integrate or take a limit it says so and falls back to numerical methods.
- Graphing plots explicit functions `y = f(x)`. It has no implicit curves, parametric or polar plots, inequalities, regression or tables.
- Series terms and recurrences use double-precision arithmetic. Sums are reliable to about 12 digits at best.

## Structure

```
src/
  math/        tokenizer, parser, evaluator, exact rationals
  algebra/     symbolic algebra and solvers
  calculus/    differentiation, integration, limits, analysis
  linear/      matrices and vectors
  complex/     complex arithmetic and solvers
  graphing/    sampling, viewport logic, parameters
  numerics/    root finding, quadrature, convergence analysis
  series/      term parser, limits, convergence tests, summation, recurrences
  plot/        plot and table types shared by the workspaces
  features/    React UI for each workspace
  components/  layout, branding and shared UI (plots, tables, fields)
  auth/        sign-in, purchase screen and account menu (public site)
  protected/   the signed-in app; built into its own bundle, never part of the public site
  pwa/         service worker registration
netlify/functions/   accounts, licence activation, entitlements and the gated app bundle
scripts/     build guards and the source-edition generator
```

Engine code (`math`, `algebra`, `calculus`, `linear`, `complex`, `graphing`, `numerics`, `series`, `plot`) is independent of React and is covered by the `*.test.ts` files beside it.

## Deploying to Netlify

This project is a Progressive Web App (PWA). On a supported phone or desktop browser, visitors can install it from the browser menu and launch it in a standalone app window. It is a web app, not a native Android APK or iOS App Store package.

The repository includes `netlify.toml`. To deploy, import the project repository into Netlify. Netlify will run `npm run build` and publish the `dist/` directory automatically. You can also deploy manually by running `npm install`, `npm run build`, then uploading the generated `dist/` folder.

For local production preview, run `npm run preview` after building. A service worker is registered in production builds only. The PWA caches the app shell and same-origin resources for offline fallback; Google Fonts may still require an internet connection on first use.

## License

See `LICENSE.txt`.

## Accounts, purchases and access

Products: Hosted Monthly $6.99, Hosted Annual $39.99, Hosted Lifetime $79, Source Code $49, Complete Bundle $99. There is no free trial.

- Customers register and sign in with an email and password (scrypt hashes; opaque session tokens stored only as SHA-256 hashes; HttpOnly, Secure, SameSite=Lax cookies).
- After buying on Gumroad, a customer enters the licence key from the receipt. The server verifies it with Gumroad, links it to exactly one account, and records an entitlement.
- Hosted Monthly, Annual, Lifetime and the Complete Bundle unlock the app. Source Code alone does not; it is delivered by Gumroad.
- Licences are re-checked with Gumroad at most once a day, so refunds, chargebacks and lapsed subscriptions take effect.

Endpoints: `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/password`, `/api/entitlements`, `/api/licence/activate`, `/api/app/workspaces.js`.

Setup: `DEPLOYMENT.md`. Environment variables: `.env.example`. Honest status: `STATUS.md`.

## Protecting the calculator

The public site (`dist/`, about 166 kB of JavaScript) holds only the sign-in screen, the purchase screen and a small loader. Every workspace and all the mathematics are compiled into a second bundle that is embedded in the `app-bundle` function and served at `/api/app/workspaces.js` only after the server confirms a valid session and an active plan, on every request. Without that, there is nothing on the public site to find, guess or unlock, and `npm run build` fails if protected code ever ends up in `dist/`.

What this cannot do: once a paying customer's browser has the code, they could save a copy, and an account can be shared by sharing its password. The licence terms cover that. Truly keeping the mathematics off every client would mean running every calculation on your server, which this project does not do.

## Source Code Edition

`npm run source-edition [output-dir]` writes a separate project containing only the calculator and its engines: no accounts, paywall, licence checks, database, server functions or payment code. It checks its own output and fails if any of that is found. This is what the "Source Code" product should contain.

Setup: `DEPLOYMENT.md`. Environment variables: `.env.example`. Honest status: `STATUS.md`.

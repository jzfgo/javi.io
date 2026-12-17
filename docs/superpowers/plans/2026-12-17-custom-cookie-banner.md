# Custom Cookie Banner & Direct GA4 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace CookieYes and GTM (`GTM-N7RN8K79`) with a lightweight bilingual custom cookie banner that loads GA4 (`G-XC1PL1R71D`) only after consent, and fix the home hero LCP delay.

**Architecture:** Extract GA4 and consent state management into a small client TypeScript module (`src/lib/analytics.ts`), set `data-cookie-consent` before first paint in `Head.astro` (and preserve it across `astro:before-swap`), render a compact bilingual `CookieBanner.astro` in `PageLayout.astro` with a reopen button in `Footer.astro`, and remove `.animate` from the above-the-fold hero on `/` and `/en/`. Verify behavior end-to-end with Playwright and Lighthouse.

**Tech Stack:** Astro 7, Tailwind CSS v4, TypeScript, Playwright, Lighthouse.

**Spec:** `docs/superpowers/specs/2026-12-17-custom-cookie-banner-design.md`

## Global Constraints

- Worktree only: `.worktrees/jav-366-cookie-banner` (branch `feat/cookie-banner`), never `master`.
- GA4 Measurement ID: `G-XC1PL1R71D` (stored in `SITE.GA_MEASUREMENT_ID` or exported constant `GA_MEASUREMENT_ID`).
- Storage key: `localStorage["cookie-consent"]` with values `"accepted"` | `"rejected"`.
- Zero network requests to `googletagmanager.com` or `cookieyes.com` before explicit `"accepted"` consent (including `<noscript>`).
- Bilingual copy: ES at root, EN at `/en/` (`Astro.currentLocale ?? "es"`).
- Equal visual weight for Reject and Accept buttons; WCAG AA contrast (≥ 4.5:1) in light and dark modes.
- ESLint stylistic rules: double quotes and semicolons.
- Validation gate: `pnpm lint && pnpm build && pnpm test:e2e`.

## Review Focus

- **`localStorage` throws in strict privacy / Safari private mode:** reading or writing consent must never throw or break page scripts; banner should still dismiss for the current page session.
- **Duplicate `page_view` or double `gtag/js` injection:** accepting on page 1, navigating via `ClientRouter`, or switching ES ↔ EN must load `gtag/js` at most once and fire exactly one `page_view` per view.
- **Consent revocation in the same session:** reopening via footer *Cookies* and clicking *Rechazar* after previously accepting must set `window["ga-disable-G-XC1PL1R71D"] = true`, expire `_ga*` cookies, and stop subsequent `astro:page-load` navigations from pushing `page_view`.
- **Language switch with banner open or closed:** switching ES ↔ EN via `ClientRouter` must update banner copy to the target locale when visible and never flash the banner when consent is already stored.
- **Keyboard & Escape dismissal on reopen:** opening from footer *Cookies* and pressing `Escape` must close the banner, restore focus to `#cookie-settings-button`, and leave stored consent unchanged.

---

### File Map

- **Modify:** `src/env.d.ts` — replace `gtmInitialized` with `gaInitialized`, `gtag`, `dataLayer` (`unknown[]`), and `ga-disable-*` index typing.
- **Modify:** `src/consts.ts` — export `GA_MEASUREMENT_ID = "G-XC1PL1R71D"`.
- **Create:** `src/lib/analytics.ts` — pure client helpers: `CONSENT_STORAGE_KEY`, `ConsentChoice`, `getStoredConsent`, `setStoredConsent`, `loadGa4`, `trackPageView`, `disableGa4`.
- **Create:** `src/components/CookieBanner.astro` — compact bilingual banner UI + client interaction listeners (`astro:page-load`, Accept/Reject, footer reopen, Escape key).
- **Modify:** `src/styles/global.css` — no-flash visibility rules for `#cookie-banner` driven by `html[data-cookie-consent="pending"]` and `#cookie-banner[data-open="true"]`.
- **Modify:** `src/components/Head.astro` — remove GTM script; set `data-cookie-consent` in the inline pre-paint script; copy `data-cookie-consent` in `astro:before-swap`.
- **Modify:** `src/layouts/PageLayout.astro` — remove GTM `<noscript>` iframe; mount `<CookieBanner />`.
- **Modify:** `src/components/Footer.astro` — add bilingual `Cookies` button (`#cookie-settings-button`) next to *Créditos / Credits*.
- **Modify:** `src/pages/index.astro` and `src/pages/en/index.astro` — remove `.animate` from the above-the-fold hero (`<h1>` and 3 intro `<p>` tags).
- **Create:** `scripts/test-cookies.mjs` — Playwright E2E regression suite covering all consent, GA4, ClientRouter, revocation, keyboard, and LCP behaviors.
- **Modify:** `package.json` — run `scripts/test-cookies.mjs` as part of `test:e2e`.

---

### Task 1: Consent & GA4 Client Module (`src/lib/analytics.ts`)

**Files:**
- Modify: `src/consts.ts`
- Modify: `src/env.d.ts`
- Create: `src/lib/analytics.ts`

**Interfaces:**
- Produces in `src/consts.ts`: `export const GA_MEASUREMENT_ID = "G-XC1PL1R71D";`
- Produces in `src/lib/analytics.ts`:
  - `export const CONSENT_STORAGE_KEY = "cookie-consent";`
  - `export type ConsentChoice = "accepted" | "rejected";`
  - `export function getStoredConsent(): ConsentChoice | null`
  - `export function setStoredConsent(choice: ConsentChoice): void`
  - `export function loadGa4(measurementId: string): void`
  - `export function trackPageView(measurementId: string): void`
  - `export function disableGa4(measurementId: string): void`

- [ ] **Step 1: Add `GA_MEASUREMENT_ID` to `src/consts.ts` and update `Window` types in `src/env.d.ts`**

  - In `src/consts.ts`, export `GA_MEASUREMENT_ID = "G-XC1PL1R71D"`.
  - In `src/env.d.ts`, replace `gtmInitialized?: boolean` with:
    - `gaInitialized?: boolean;`
    - `cookieBannerInitialized?: boolean;`
    - `dataLayer?: unknown[];`
    - `gtag?: (...args: unknown[]) => void;`
    - `[key: \`ga-disable-${string}\`]: boolean | undefined;`

- [ ] **Step 2: Implement `src/lib/analytics.ts`**

  - `getStoredConsent()`: wraps `localStorage.getItem(CONSENT_STORAGE_KEY)` in `try/catch`; if storage throws, falls back to `document.documentElement.dataset.cookieConsent`. Returns `"accepted"` or `"rejected"` if exact match, else `null`.
  - `setStoredConsent(choice)`: wraps `localStorage.setItem(CONSENT_STORAGE_KEY, choice)` in `try/catch` and sets `document.documentElement.dataset.cookieConsent = choice`.
  - `loadGa4(measurementId)`:
    - Sets `window[\`ga-disable-${measurementId}\`] = false`.
    - Ensures `window.dataLayer = window.dataLayer || []` and `window.gtag` pushes the `arguments` object into `window.dataLayer` (using `function gtag(..._args: unknown[]) { window.dataLayer!.push(arguments); }` — GA4's `gtag.js` specifically checks for `[object Arguments]`, not a plain array).
    - If `!window.gaInitialized`: sets `window.gaInitialized = true`, calls `window.gtag("js", new Date())`, calls `window.gtag("config", measurementId, { send_page_view: false })`, and appends `<script async src="https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}">` to `document.head`.
  - `trackPageView(measurementId)`:
    - Returns immediately if `getStoredConsent() !== "accepted"` or `window[\`ga-disable-${measurementId}\`] === true` or `!window.gtag`.
    - Calls `window.gtag("event", "page_view", { page_location: window.location.href, page_path: window.location.pathname + window.location.search, page_title: document.title })`.
  - `disableGa4(measurementId)`:
    - Sets `window[\`ga-disable-${measurementId}\`] = true`.
    - Iterates `document.cookie.split(";")` and for any cookie whose trimmed name is `"_ga"` or starts with `"_ga_"`, expires it with `Max-Age=0; path=/` both without `domain` and with `domain=.${location.hostname}` (and parent apex domain when applicable).

- [ ] **Step 3: Type-check and lint**

  Run: `pnpm lint && pnpm astro check`
  Expected: 0 errors.

- [ ] **Step 4: Commit**

  ```bash
  git add src/consts.ts src/env.d.ts src/lib/analytics.ts
  git commit -m "feat(analytics): add consent storage and direct GA4 client helpers"
  ```

---

### Task 2: Replace GTM with Pre-Paint Consent State & Compact `CookieBanner` + Footer Trigger

**Files:**
- Create: `src/components/CookieBanner.astro`
- Modify: `src/styles/global.css`
- Modify: `src/components/Head.astro`
- Modify: `src/layouts/PageLayout.astro`
- Modify: `src/components/Footer.astro`
- Modify: `src/pages/index.astro`
- Modify: `src/pages/en/index.astro`

**Interfaces:**
- Consumes from Task 1: `GA_MEASUREMENT_ID` from `@consts`; `CONSENT_STORAGE_KEY`, `getStoredConsent`, `setStoredConsent`, `loadGa4`, `trackPageView`, `disableGa4` from `@lib/analytics`.
- DOM contract (used by E2E tests in Task 3):
  - `html[data-cookie-consent="pending" | "accepted" | "rejected"]`
  - `#cookie-banner` (`<aside role="region" aria-label="...">`) with `[data-open="true"]` when reopened from footer
  - `#cookie-accept-button` and `#cookie-reject-button`
  - `#cookie-settings-button` inside `<footer>`

- [ ] **Step 1: Add banner visibility rules in `src/styles/global.css`**

  Add rules so `#cookie-banner` is hidden by default (`display: none`) and shown only when `html[data-cookie-consent="pending"] #cookie-banner` or `#cookie-banner[data-open="true"]` (`display: block`). Keep it free of layout shift (`position: fixed`).

- [ ] **Step 2: Update `src/components/Head.astro`**

  - Remove the `<!-- Google Tag Manager -->` inline script block (lines 212–232).
  - In the existing pre-paint inline `<script is:inline>`, immediately after applying theme, read `localStorage.getItem("cookie-consent")` inside `try/catch` and set `document.documentElement.dataset.cookieConsent` to `"accepted"` | `"rejected"` | `"pending"`.
  - In the `astro:before-swap` listener, copy `document.documentElement.dataset.cookieConsent` to `e.newDocument.documentElement.dataset.cookieConsent` so View Transitions never flash the banner.

- [ ] **Step 3: Create `src/components/CookieBanner.astro`**

  - Bilingual copy via `const locale = Astro.currentLocale ?? "es"`:
    - ES:
      - `regionLabel`: `"Preferencias de cookies"`
      - `message`: `"Uso cookies analíticas para entender qué contenido resulta útil."`
      - `reject`: `"Rechazar"`
      - `accept`: `"Aceptar"`
    - EN:
      - `regionLabel`: `"Cookie preferences"`
      - `message`: `"I use analytics cookies to see what content is useful."`
      - `reject`: `"Reject"`
      - `accept`: `"Accept"`
  - Compact layout matching `javi.io`:
    - Fixed bottom bar centered to `max-w-screen-sm` (`fixed bottom-4 inset-x-4 z-50 mx-auto max-w-screen-sm`), single elevated surface (`rounded-lg border border-black/15 dark:border-white/20 bg-stone-100/95 dark:bg-stone-900/95 backdrop-blur-sm shadow-sm px-4 py-3`).
    - Flex layout (`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`), compact copy (`text-xs leading-relaxed text-stone-700 dark:text-stone-300`) so its bounding box stays smaller than the page hero text on mobile.
    - Two equal-weight buttons (`#cookie-reject-button`, `#cookie-accept-button`): identical height/padding (`min-h-9 px-3 py-1.5 text-xs font-medium rounded-md border border-black/20 dark:border-white/25 text-stone-800 dark:text-stone-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black dark:focus-visible:outline-white`).
  - Client `<script>` (module, runs once; guarded with `window.cookieBannerInitialized`):
    - On `astro:page-load`:
      - If `getStoredConsent() === "accepted"`, call `loadGa4(GA_MEASUREMENT_ID)` then `trackPageView(GA_MEASUREMENT_ID)`.
      - Bind click listeners on `#cookie-accept-button`, `#cookie-reject-button`, and `#cookie-settings-button` (using event delegation on `document` so listeners survive `ClientRouter` DOM swaps without duplication!).
      - Accept handler: `setStoredConsent("accepted")`, remove `data-open` on `#cookie-banner`, call `loadGa4(GA_MEASUREMENT_ID)`, call `trackPageView(GA_MEASUREMENT_ID)` (handles `localStorage` unavailable fallback by setting `dataset.cookieConsent = "accepted"` in memory).
      - Reject handler: `setStoredConsent("rejected")`, remove `data-open` on `#cookie-banner`, call `disableGa4(GA_MEASUREMENT_ID)`.
      - Footer `#cookie-settings-button` click handler: set `banner.dataset.open = "true"`, focus `#cookie-reject-button`.
      - `keydown` listener for `Escape`: when `#cookie-banner[data-open="true"]` is open (reopened from footer), remove `data-open` and restore focus to `#cookie-settings-button` without changing stored consent.

- [ ] **Step 4: Mount `<CookieBanner />` and remove GTM `<noscript>` in `src/layouts/PageLayout.astro`, add footer trigger in `src/components/Footer.astro`**

  - In `src/layouts/PageLayout.astro`: remove lines 24–29 (`<!-- Google Tag Manager (noscript) -->`) and render `<CookieBanner />` after `<Footer />`.
  - In `src/components/Footer.astro`: next to the *Créditos / Credits* link, add `&middot;` and `<button id="cookie-settings-button" type="button" class="text-sm text-neutral-500 dark:text-neutral-400 hover:text-black hover:dark:text-white transition-colors duration-300 ease-in-out cursor-pointer">Cookies</button>`.

- [ ] **Step 5: Remove `.animate` from above-the-fold hero on `/` and `/en/`**

  - In `src/pages/index.astro` (lines 35–46) and `src/pages/en/index.astro` (lines 35–46), remove the `animate` class from `<h1>` and the three intro `<p>` tags so hero content paints immediately at FCP without waiting for JS `setTimeout`.

- [ ] **Step 6: Verify lint and full production build**

  Run: `pnpm lint && pnpm build`
  Expected: 0 ESLint errors, 0 Astro/TS errors, 93 pages built cleanly.

- [ ] **Step 7: Commit**

  ```bash
  git add src/components/CookieBanner.astro src/styles/global.css src/components/Head.astro src/layouts/PageLayout.astro src/components/Footer.astro src/pages/index.astro src/pages/en/index.astro
  git commit -m "feat(cookies): replace CookieYes and GTM with custom banner and direct GA4"
  ```

---

### Task 3: End-to-End Playwright Regression Suite & Lighthouse Verification

**Files:**
- Create: `scripts/test-cookies.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes DOM contract from Task 2 (`#cookie-banner`, `#cookie-accept-button`, `#cookie-reject-button`, `#cookie-settings-button`, `data-cookie-consent`, `G-XC1PL1R71D`).
- Produces: `scripts/test-cookies.mjs` invoked by `pnpm test:e2e`.

- [ ] **Step 1: Write `scripts/test-cookies.mjs`**

  Following the exact structure of `scripts/test-filters.mjs` (Playwright against `astro preview` on port `4398`, aborting/mocking `https://www.googletagmanager.com/**` requests while recording them so tests never hit the live network and work offline):
  - Test 1 (`first visit`): `/` shows `#cookie-banner` in Spanish (`Rechazar` / `Aceptar`), `/en/` shows English (`Reject` / `Accept`), 0 requests to `googletagmanager.com` or `cookieyes.com`, no `gtm.js` / `ns.html` iframe in DOM.
  - Test 2 (`hero paints immediately`): on `/` and `/en/`, `article h1` and intro `article p` elements do not have class `animate` and have computed `opacity === "1"`.
  - Test 3 (`reject persists and does not flash`): clicking `#cookie-reject-button` hides `#cookie-banner`, sets `localStorage["cookie-consent"] === "rejected"`, survives reload and `ClientRouter` navigation (`/blog/`, `/en/blog/`) with 0 GA4 requests.
  - Test 4 (`reopen from footer and Escape`): clicking `#cookie-settings-button` shows `#cookie-banner`; pressing `Escape` hides it, restores focus to `#cookie-settings-button`, and preserves `"rejected"`.
  - Test 5 (`accept loads GA4 once and tracks ClientRouter navigations`): clicking `#cookie-accept-button` sets `"accepted"`, hides banner, requests `https://www.googletagmanager.com/gtag/js?id=G-XC1PL1R71D` exactly once, pushes 1 `page_view` to `dataLayer`; navigating via `ClientRouter` to `/blog/` pushes a 2nd `page_view` without requesting `gtag/js` again; switching language to `/en/blog/` keeps banner hidden and pushes a 3rd `page_view`.
  - Test 6 (`revoke consent stops tracking and clears _ga cookies`): setting a dummy `_ga` cookie, opening `#cookie-settings-button`, clicking `#cookie-reject-button` sets `window["ga-disable-G-XC1PL1R71D"] === true`, clears `_ga` cookie, and navigating via `ClientRouter` pushes no new `page_view`.
  - Test 7 (`localStorage unavailable`): mocking `Storage.prototype.getItem`/`setItem` to throw still lets banner dismiss cleanly on click without uncaught page errors.

- [ ] **Step 2: Wire `scripts/test-cookies.mjs` into `package.json`**

  Update `"test:e2e"` in `package.json` to:
  `"test:e2e": "node scripts/test-filters.mjs && node scripts/test-cookies.mjs"`

- [ ] **Step 3: Run full validation suite (`lint`, `build`, `test:e2e`)**

  Run: `pnpm lint && pnpm build && pnpm test:e2e`
  Expected: All filter checks pass and all cookie/GA4 checks pass with 0 failures.

- [ ] **Step 4: Visual & Lighthouse verification against built preview**

  - Start `astro preview`, capture desktop + mobile screenshots in light and dark mode (with banner open on first visit) to verify spacing, contrast, alignment, and equal button weight.
  - Run Lighthouse (mobile) against local `astro preview` on `/` and `/blog/` and confirm:
    - 0 requests to `googletagmanager.com` and `cookieyes.com`.
    - `unused-javascript` disappears.
    - LCP element is real page content (never `#cookie-banner`), and LCP drops significantly.

- [ ] **Step 5: Commit**

  ```bash
  git add scripts/test-cookies.mjs package.json
  git commit -m "test(e2e): add Playwright regression tests for cookie banner and GA4"
  ```

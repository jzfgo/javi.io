# Custom Cookie Banner & Direct GA4 Design

**Date:** 2026-12-17
**Issue:** [JAV-366](https://linear.app/jzfgo/issue/JAV-366/mejorar-lcp-movil-cookieyes-gtm-y-animacion-del-hero)
**Branch / Worktree:** `feat/cookie-banner` (`.worktrees/jav-366-cookie-banner`)

## Intent & Why

Replace CookieYes and Google Tag Manager (`GTM-N7RN8K79`) with a lightweight, first-party bilingual cookie banner that loads Google Analytics 4 (`G-XC1PL1R71D`) directly **only after explicit consent**.

Lighthouse 13.8.0 showed mobile LCP of 3.9–7.4 s across all public routes because:
1. GTM injected CookieYes (9 external requests), whose banner `<p>` became the mobile LCP element.
2. `gtm.js` added 120 KiB (68 KiB unused JS) on every first visit even though no analytics fired before consent.
3. The home hero (`<h1>` and intro `<p>` paragraphs) used `.animate` (`opacity: 0` + JS `setTimeout`), delaying above-the-fold paint.

## Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Zero third-party requests and 0 KiB of analytics JS before the visitor clicks Accept.
  - Direct GA4 (`G-XC1PL1R71D`) loaded dynamically on acceptance, with accurate `page_view` tracking across Astro `ClientRouter` navigations and no duplicate counts.
  - Compact, bilingual (ES/EN), WCAG AA accessible bottom banner matching `javi.io` light/dark surfaces that never becomes the mobile LCP element and never flashes on repeat visits or View Transitions.
  - Footer "Cookies" trigger next to Credits to reopen and change or revoke consent at any time (setting `ga-disable-G-XC1PL1R71D = true` and clearing `_ga*` cookies on revoke).
  - Remove `.animate` from the above-the-fold hero on `/` and `/en/`.
- **Non-Goals:**
  - Multi-category granular consent drawer (analytics is the sole non-essential cookie category).
  - Google Consent Mode v2 cookieless pings when rejected.
- **Anti-Goals:**
  - Dark patterns (Accept and Reject must carry equal visual weight).
  - Banner flashing on repeat visits or broken controls when JS is disabled.
  - Modifying `master` directly or leaving GTM `<noscript>` iframe active without consent.

## Constraints

- Static Astro 7 + Tailwind CSS v4 + TypeScript site deployed to GitHub Pages.
- Bilingual ES (root) and EN (`/en/`), `Astro.currentLocale ?? "es"`.
- Must pass `pnpm lint`, `pnpm build` (includes `astro check`), `pnpm test:e2e`, and new cookie/GA4 Playwright tests.
- ESLint stylistic rules: double quotes (`@stylistic/quotes`), semicolons (`@stylistic/semi`).
- GA4 Measurement ID: `G-XC1PL1R71D`.

## Approaches Considered

1. **Direct GA4 on explicit consent (Chosen):** Remove GTM and CookieYes completely; load `gtag.js?id=G-XC1PL1R71D` dynamically only when `localStorage["cookie-consent"] === "accepted"`. Zero bytes and zero third-party requests on first visit/PSI, zero external CMP dashboard maintenance, strict GDPR/AEPD opt-in.
2. **Keep GTM and load it only after consent:** Avoids GA4 ID in repo, but keeps an unnecessary GTM layer (extra JS weight + manual cleanup of CookieYes inside GTM). Rejected because GTM was only added for CookieYes.
3. **Keep GTM always loaded with Consent Mode v2 (`denied` default):** Enables cookieless pings, but retains 68 KiB of unused `gtm.js` in PSI and adds complexity not needed here. Rejected.

## Key Design Decisions

- **No-flash visibility:** The existing inline `<script is:inline>` in `Head.astro` reads `localStorage.getItem("cookie-consent")` before first paint and sets `document.documentElement.dataset.cookieConsent` to `"accepted"`, `"rejected"`, or `"pending"`. CSS shows `#cookie-banner` only when `html[data-cookie-consent="pending"]` or `#cookie-banner[data-open="true"]`. With JS disabled, the banner stays hidden and GA4 never loads.
- **ClientRouter preservation:** `astro:before-swap` copies `data-cookie-consent` onto `newDocument.documentElement` so repeat-visit or pending state never flickers across transitions, while letting the banner re-render in the target locale (ES/EN) on language switch.
- **Compact non-LCP layout:** Fixed bottom bar inside `max-w-screen-sm` width with concise single-sentence copy (`text-xs`), `stone-100/95` / `stone-900/95`, `border-black/15` / `border-white/20`, `text-stone-700` / `text-stone-300` (WCAG AA ≥ 4.5:1), and two equal-weight buttons (**Rechazar** / **Aceptar**; **Reject** / **Accept**).
- **GA4 tracking module (`src/lib/analytics.ts`):** Pure TypeScript helper handling safe `localStorage` access, single-injection `loadGa4(id)` with `send_page_view: false`, `trackPageView(id)`, and `disableGa4(id)` (sets `window["ga-disable-" + id] = true` and expires `_ga*` cookies).
- **Left to builder:** Exact Tailwind spacing/responsive wrapping details within the compact `max-w-screen-sm` bottom bar, verified visually in light/dark mobile & desktop and with Lighthouse.

# Image Optimization & HiDPI Sharpness Design

**Date:** 2026-12-17
**Issue:** [JAV-365](https://linear.app/jzfgo/issue/JAV-365/optimizar-imagenes-de-tarjetas-heroes-y-logo-de-google-cloud)
**Branch / Worktree:** `perf/optimize-images` (`.worktrees/perf-optimize-images`)

## Intent & Why

Lighthouse 13.8.0 flagged unoptimized, unsized images as the largest payload on the site and a primary driver of mobile LCP degradation across listings and detail pages:
1. Card/work/education icons (`64×64` CSS px) are served at full `1024×1024` (~35–286 KiB each) because `getIconMap()` strips `ImageMetadata` down to `mod.default.src` and renders raw `<img>` without resizing or lazy loading.
2. Blog and project `hero` images render raw `<img src={hero.src}>` (up to 7.02 MiB for `javascriptmas`) without `width`/`height` (`unsized-images`), without responsive `srcset`, and wrapped in `.animate` (`opacity: 0` on initial paint), delaying LCP.
3. `src/assets/education/google-cloud.svg` weighs 1.4 MiB because it embeds a `1432×1432` base64 PNG inside an SVG `<clipPath>`.

At the same time, images must stay sharp on Retina (`2x`) and high-DPI mobile/desktop displays (`3x`).

## Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Serve raster icons (`64×64` CSS px) via Astro `<Image>` with `densities={[1, 2, 3]}` (`64`, `128`, `192` px WebP) and `quality={85}`, while keeping `<img>` with explicit `width="64" height="64"` for vector SVGs.
  - Apply lazy loading (`loading="lazy"`) to below-the-fold icons and eager loading (`loading="eager"`) to the first visible above-the-fold icons on listing pages.
  - Serve blog and project `hero` images (ES & EN) via Astro `<Image>` with responsive widths capped to each image's intrinsic width (`[400, 600, 800, 1200, 1800]`, plus intrinsic width when `< 1800`), `sizes="(max-width: 640px) calc(100vw - 2.5rem), 600px"`, `quality={85}`, explicit dimensions, `loading="eager"`, `fetchpriority="high"`, and without `.animate` on the hero wrapper.
  - Replace `src/assets/education/google-cloud.svg` with a lossless `512×512` `src/assets/education/google-cloud.webp` rendered from the existing gradient SVG so Astro generates crisp `1x`/`2x`/`3x` variants without double-lossy compression.
  - Eliminate `image-delivery-insight` and `unsized-images` in Lighthouse across `/`, `/blog/`, `/projects/`, `/work/`, and hero-bearing detail pages.
- **Non-Goals:**
  - Changing `og:image` meta tags in `PageLayout` / `Head.astro`.
  - Re-encoding or altering Markdown body images (already processed by Astro's asset pipeline).
- **Anti-Goals:**
  - Upscaling small images beyond their intrinsic dimensions.
  - Blurry icons or heroes on `2x`/`3x` screens due to aggressive low-quality compression or missing `2x`/`3x` candidates.
  - Duplicating SVG-vs-raster or hero responsive logic across pages.

## Constraints

- Static Astro 7 (`astro:assets` + `sharp`) + Tailwind CSS v4 + TypeScript site deployed to GitHub Pages.
- Container max content width is `600px` (`max-w-screen-sm px-5` in `src/components/Container.astro`).
- Bilingual ES (root) and EN (`/en/`) routes must stay in parity.
- ESLint stylistic rules: double quotes (`@stylistic/quotes`), semicolons (`@stylistic/semi`).
- Must pass `pnpm lint`, `pnpm build`, `pnpm test:e2e`, and Lighthouse checks.

## Approaches Considered

1. **Google Cloud logo — Lossless `512×512` WebP from existing SVG (Chosen):** Rasterize the existing `google-cloud.svg` once to a lossless `512×512` `google-cloud.webp`, letting Astro generate `64/128/192` px WebP variants via `<Image>`. Preserves the exact current gradient logo at ~1–3 KiB transferred (99.7%+ reduction) with zero double-lossy artifacts.
2. **Google Cloud logo — Classic flat 4-color SVG:** Tiny (~1–2 KiB), but replaces the newer gradient logo design Javier selected. Rejected.
3. **Shared `IconImage.astro` + `HeroImage.astro` components (Chosen):** Centralizes SVG-vs-raster handling (used in `ArrowCard.astro`, `work/index.astro`, `en/work/index.astro`) and responsive `hero` width capping (used in 4 `[...slug].astro` pages) instead of repeating conditional logic in 7 files.

## Key Design Decisions

- **`getIconMap()` signature (`src/lib/utils.ts`):** Returns `Record<string, ImageMetadata>` instead of `Record<string, string>`, accepting `Record<string, { default: ImageMetadata }>`.
- **`src/components/IconImage.astro`:** Renders `<img src={src.src} width={64} height={64} loading={loading} decoding="async" ... />` when `src.format === "svg"`, and `<Image src={src} width={64} height={64} densities={[1, 2, 3]} quality={85} loading={loading} decoding="async" ... />` for raster formats. Defaults `loading` to `"lazy"`.
- **`ArrowCard.astro`:** Changes `icon?: ImageMetadata` and adds `iconLoading?: "lazy" | "eager"` (default `"lazy"`), delegating rendering to `IconImage.astro`.
- **Listing pages above-the-fold eager hints:** First 4 cards in `/blog/`, `/en/blog/`, `/projects/`, `/en/projects/`, and first 3 work items in `/work/`, `/en/work/` pass `loading="eager"`; home page cards stay `"lazy"` (below the intro bio on mobile, or first 2 blog cards `"eager"` if near fold — keeping home cards `"lazy"` avoids competing with the text LCP on mobile).
- **`src/components/HeroImage.astro`:** Accepts `src: ImageMetadata` and `alt: string`. Builds `widths` from `[400, 600, 800, 1200, 1800].filter(w => w <= src.width)` plus `src.width` when `src.width < 1800` and not already present, ensuring native sharpness on Retina without upscaling. Renders `<Image>` with `sizes="(max-width: 640px) calc(100vw - 2.5rem), 600px"`, `quality={85}`, `loading="eager"`, `fetchpriority="high"`, `decoding="async"`, `class="w-full rounded-lg object-cover max-h-96"`, inside `<div class="my-10">` (no `.animate`).
- **Left to builder:** Automated Playwright/HTML verification checks to guard image dimensions, `srcset`, and transfer sizes against regression.

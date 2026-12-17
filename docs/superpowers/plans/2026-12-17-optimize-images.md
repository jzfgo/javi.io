# Image Optimization & HiDPI Sharpness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Optimize card/work/education icons, blog/project hero images, and the Google Cloud logo via Astro's `astro:assets` pipeline with `1x`/`2x`/`3x` HiDPI sharpness and zero Lighthouse `image-delivery-insight` or `unsized-images` warnings.

**Architecture:** Return `ImageMetadata` from `getIconMap()`, introduce two focused components (`IconImage.astro` for `64×64` raster/SVG icons and `HeroImage.astro` for responsive LCP heroes without `.animate`), replace the 1.4 MiB base64-embedded `google-cloud.svg` with a lossless `512×512` `google-cloud.webp`, and verify with automated image assertions plus Lighthouse.

**Tech Stack:** Astro 7 (`astro:assets`, `sharp`), Tailwind CSS v4, TypeScript, Playwright, Lighthouse CLI.

**Spec:** `docs/superpowers/specs/2026-12-17-optimize-images-design.md`

## Global Constraints

- Work only inside `.worktrees/perf-optimize-images` on branch `perf/optimize-images` (never touch `master`).
- Maintain ES/EN route parity across `/`, `/blog/`, `/projects/`, `/work/`, and detail `[...slug]` routes.
- ESLint rules: double quotes (`@stylistic/quotes`), semicolons (`@stylistic/semi`).
- Icon raster optimization: `width={64}`, `height={64}`, `densities={[1, 2, 3]}`, `quality={85}`.
- Hero optimization: `widths` filtered from `[400, 600, 800, 1200, 1800]` (capped at `src.width`, including `src.width` when `< 1800`), `sizes="(max-width: 640px) calc(100vw - 2.5rem), 600px"`, `quality={85}`, `loading="eager"`, `fetchpriority="high"`, no `.animate` on hero wrapper.
- Do not commit `pnpm-lock.yaml` churn or untracked artifacts.

## Review Focus

- **SVG icons passed to `IconImage.astro`:** must render a plain `<img>` with `width="64" height="64"` (never passed through Sharp rasterization, which would fail or rasterize vectors).
- **Heroes narrower than `1800px` (e.g. `1on1-skill/hero.png` at `988×658`, project heroes at `1500×600`):** `HeroImage.astro` must not emit widths larger than `src.width` and must include `src.width` so `2x`/`3x` screens get full native sharpness.
- **Work & education icons on `/work/` and `/en/work/`:** must have explicit `width`/`height` and optimized raster candidates (`sharemusic/icon.webp` and `google-cloud.webp`), not just `ArrowCard` pages.
- **No `.animate` opacity hide on blog/project hero wrapper:** hero must have `opacity: 1` on initial load without waiting for JS animation timers.
- **Google Cloud icon resolution & visual fidelity:** `google-cloud.webp` renders cleanly with transparency and gradients (no clipping/cropping artifacts) and weighs a tiny fraction of the 1.4 MiB original.

---

### Task 1: Replace `google-cloud.svg` with lossless `512×512` `google-cloud.webp`

**Files:**
- Delete: `src/assets/education/google-cloud.svg`
- Create: `src/assets/education/google-cloud.webp`

**Interfaces:**
- Produces: `src/assets/education/google-cloud.webp` (`512×512` lossless WebP, matched automatically by existing `import.meta.glob("/src/assets/education/*.{svg,png,webp}")`).

- [ ] **Step 1: Rasterize `src/assets/education/google-cloud.svg` to `512×512` lossless `src/assets/education/google-cloud.webp`**

Use `sharp` (or Playwright Chromium screenshot if Sharp/librsvg doesn't render `<clipPath>` + embedded `<image>` faithfully — verify visually by inspecting the generated file!) to produce a crisp `512×512` RGBA lossless WebP (`effort: 6, lossless: true`). Remove `src/assets/education/google-cloud.svg`.

- [ ] **Step 2: Verify output dimensions, format, alpha, and size**

Run a quick `sharp` metadata check confirming `512x512`, `webp`, `hasAlpha: true`, and file size dramatically smaller than 1.4 MiB, and inspect the generated image with `read_file` to verify the cloud gradient and transparency look identical to the original SVG.

- [ ] **Step 3: Commit**

```bash
git add src/assets/education/google-cloud.webp
git rm src/assets/education/google-cloud.svg
git commit -m "perf(assets): replace 1.4MB google-cloud.svg with lossless 512px WebP"
```

---

### Task 2: Return `ImageMetadata` from `getIconMap()` and introduce `IconImage.astro`

**Files:**
- Modify: `src/lib/utils.ts`
- Create: `src/components/IconImage.astro`
- Modify: `src/components/ArrowCard.astro`
- Modify: `src/pages/index.astro`, `src/pages/en/index.astro`
- Modify: `src/pages/blog/index.astro`, `src/pages/en/blog/index.astro`
- Modify: `src/pages/projects/index.astro`, `src/pages/en/projects/index.astro`
- Modify: `src/pages/work/index.astro`, `src/pages/en/work/index.astro`

**Interfaces:**
- Produces in `src/lib/utils.ts`:
  ```ts
  export function getIconMap(
    globResult: Record<string, { default: ImageMetadata }>
  ): Record<string, ImageMetadata>
  ```
- Produces in `src/components/IconImage.astro`:
  ```ts
  type Props = {
    src: ImageMetadata;
    alt: string;
    class?: string;
    loading?: "lazy" | "eager";
  };
  ```
- Produces in `src/components/ArrowCard.astro`:
  ```ts
  type Props = {
    entry: CollectionEntry<"blog-es" | "blog-en" | "projects-es" | "projects-en" | "work-es" | "work-en">;
    href: string;
    icon?: ImageMetadata;
    iconClass?: string;
    iconLoading?: "lazy" | "eager";
    tag?: string;
  };
  ```

- [ ] **Step 1: Update `getIconMap()` in `src/lib/utils.ts`**

Import `type { ImageMetadata } from "astro";` and return `mod.default` instead of `mod.default.src`.

- [ ] **Step 2: Create `src/components/IconImage.astro`**

Render `<img src={src.src} alt={alt} width={64} height={64} loading={loading} decoding="async" class={className} />` when `src.format === "svg"`, and `<Image src={src} alt={alt} width={64} height={64} densities={[1, 2, 3]} quality={85} loading={loading} decoding="async" class={className} />` otherwise.

- [ ] **Step 3: Update `ArrowCard.astro` and all listing pages (ES & EN)**

- Update `ArrowCard.astro` to accept `icon?: ImageMetadata` and `iconLoading?: "lazy" | "eager"` (default `"lazy"`), rendering `<IconImage />`.
- Update all `import.meta.glob` type assertions in `index.astro`, `blog/index.astro`, `projects/index.astro`, `work/index.astro` (and `/en/` mirrors) to `import.meta.glob<{ default: ImageMetadata }>(..., { eager: true })`.
- On `/blog/` & `/en/blog/`: pass `iconLoading="eager"` to the first 4 posts (across years) and `"lazy"` to the rest.
- On `/projects/` & `/en/projects/`: pass `iconLoading={i < 4 ? "eager" : "lazy"}`.
- On `/work/` & `/en/work/`: replace raw `<img>` for work and certification icons with `<IconImage />` (`loading={i < 3 ? "eager" : "lazy"}` on work items, `"lazy"` on certifications).

- [ ] **Step 4: Run `pnpm lint && pnpm build` to verify types and output**

Run: `pnpm lint && pnpm build`
Expected: zero lint errors, zero Astro/TS errors, and built HTML on `/blog/`, `/projects/`, `/work/`, `/` shows `width="64" height="64"` on every icon plus `srcset` with `1x`, `2x`, `3x` candidates for raster icons and plain SVG paths for `.svg` icons.

- [ ] **Step 5: Commit**

```bash
git add src/lib/utils.ts src/components/IconImage.astro src/components/ArrowCard.astro src/pages/
git commit -m "perf(icons): optimize raster icons via astro:assets with 1x/2x/3x densities"
```

---

### Task 3: Create `HeroImage.astro` and migrate blog & project heroes (ES & EN)

**Files:**
- Create: `src/components/HeroImage.astro`
- Modify: `src/pages/blog/[...slug].astro`
- Modify: `src/pages/en/blog/[...slug].astro`
- Modify: `src/pages/projects/[...slug].astro`
- Modify: `src/pages/en/projects/[...slug].astro`

**Interfaces:**
- Produces in `src/components/HeroImage.astro`:
  ```ts
  type Props = {
    src: ImageMetadata;
    alt: string;
  };
  ```
- Consumes: `post.data.hero` / `project.data.hero` (`ImageMetadata` from Zod `image()` schema).

- [ ] **Step 1: Create `src/components/HeroImage.astro`**

Compute `widths`:
```ts
const HERO_WIDTHS = [400, 600, 800, 1200, 1800];
const baseWidths = HERO_WIDTHS.filter((w) => w <= src.width);
const widths = src.width < 1800 && !baseWidths.includes(src.width)
  ? [...baseWidths, src.width]
  : baseWidths;
```
Render inside `<div class="my-10">` (no `.animate`):
```astro
<Image
  src={src}
  alt={alt}
  widths={widths}
  sizes="(max-width: 640px) calc(100vw - 2.5rem), 600px"
  quality={85}
  loading="eager"
  fetchpriority="high"
  decoding="async"
  class="w-full rounded-lg object-cover max-h-96"
/>
```

- [ ] **Step 2: Replace `<div class="animate my-10"><img ... /></div>` with `<HeroImage src={...} alt={...} />` in all 4 `[...slug].astro` pages**

Keep `image={post.data.hero?.src}` / `image={project.data.hero?.src}` on `<PageLayout>` unchanged.

- [ ] **Step 3: Run `pnpm lint && pnpm build` and inspect built hero HTML**

Run: `pnpm lint && pnpm build`
Expected: clean pass; `dist/blog/mi-recapitulacion-del-javascriptmas-de-scrimba/index.html` and `dist/blog/construyendo-mi-primer-skill-publico-para-claude-code-el-1on1/index.html` emit `<img ... width="..." height="..." srcset="..." sizes="(max-width: 640px) calc(100vw - 2.5rem), 600px" loading="eager" fetchpriority="high">` with no `.animate` ancestor, and `1on1-skill` includes `988w` without upscaling to `1200w`/`1800w`.

- [ ] **Step 4: Commit**

```bash
git add src/components/HeroImage.astro src/pages/blog/[...slug].astro src/pages/en/blog/[...slug].astro src/pages/projects/[...slug].astro src/pages/en/projects/[...slug].astro
git commit -m "perf(hero): migrate blog and project heroes to responsive Astro Image"
```

---

### Task 4: Add image regression test and run full verification + Lighthouse audit

**Files:**
- Create: `scripts/test-images.mjs`
- Modify: `package.json` (wire `test-images.mjs` into `test:e2e`)
- Modify: `CLAUDE.md` (mention image checks in `test:e2e` description if appropriate)

- [ ] **Step 1: Write `scripts/test-images.mjs`**

Against the built `dist/` served by `astro preview`, verify in headless Chromium:
- Every `<img>` on `/`, `/blog/`, `/projects/`, `/work/`, `/en/work/`, `/blog/mi-recapitulacion-del-javascriptmas-de-scrimba/`, `/blog/construyendo-mi-primer-skill-publico-para-claude-code-el-1on1/`, and `/projects/bahiazul-website-v1/` loads with `complete && naturalWidth > 0` and explicit `width` + `height` attributes.
- Every raster icon (`64×64`) has `srcset` containing `1x`, `2x`, and `3x` descriptors; SVG icons have `.svg` `src` without rasterization.
- No transferred icon response exceeds `30 KiB` (specifically checking `google-cloud` and blog/work/project icons).
- Hero images on blog/project detail pages have `loading="eager"`, `fetchpriority="high"`, `sizes`, `srcset` (with no candidate wider than intrinsic width), are NOT inside `.animate`, and transfer well under `300 KiB` (vs 7.02 MiB previously).

- [ ] **Step 2: Wire into `package.json` `test:e2e` and run `pnpm lint && pnpm build && pnpm test:e2e`**

Expected: all existing filter & cookie tests plus all new image checks pass.

- [ ] **Step 3: Run Lighthouse mobile audit on key routes**

Audit `/`, `/blog/`, `/projects/`, `/work/`, `/blog/mi-recapitulacion-del-javascriptmas-de-scrimba/`, and `/blog/construyendo-mi-primer-skill-publico-para-claude-code-el-1on1/` against `astro preview`. Verify `image-delivery-insight` and `unsized-images` pass with score 1 (zero warnings) and record before/after transfer weights & LCP.

- [ ] **Step 4: Commit**

```bash
git add scripts/test-images.mjs package.json
git commit -m "test(images): add Playwright regression checks for optimized icons and heroes"
```

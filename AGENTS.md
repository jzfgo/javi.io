# Developer & Agent Guidelines

This file provides guidance to coding agents (Claude Code, Codex CLI, etc.) and the developer when working with this repository.

## Project Overview

**javi.io** is Javier Zapata's personal website — portfolio, blog, CV, and work history. It is a fully static site with no backend or database.

- Stack: **Astro 7**, **Tailwind CSS v4**, **TypeScript**, **pnpm**
- Deployed to **GitHub Pages** via `pnpm deploy` (`gh-pages`)
- Bilingual: Spanish (default, no URL prefix) and English (`/en/`)

## Local Dev Environment

The project uses `direnv` with a `.envrc` that sets `SHARP_IGNORE_GLOBAL_LIBVIPS=1` (prevents sharp from compiling against Homebrew's libvips). Run `direnv allow` when:

- Entering the project folder for the first time
- Entering any new worktree (each worktree requires its own `direnv allow`)

## Commands

```bash
pnpm dev              # dev server at localhost:4321
pnpm build            # astro check + full production build
pnpm preview          # serve the built output
pnpm lint             # ESLint
pnpm lint:fix         # ESLint with auto-fix
pnpm astro check      # TypeScript / Astro type-checking only (faster than full build)
pnpm generate:cv      # generate CV PDF + DOCX from src/cv/
pnpm test:e2e         # Playwright checks for ?type= filters, language switch, cookie banner/GA4, optimized images, a11y & SEO/JSON-LD/OG regressions (needs pnpm build)
pnpm deploy           # push dist/ to GitHub Pages (run pnpm build first)
```

**Validation before any push:** `pnpm lint && pnpm build` — `pnpm build` runs `astro check` internally, so a passing build means types are clean too.

## Content Architecture

### Collections

| Collection                    | Path                                | Format         |
| ----------------------------- | ----------------------------------- | -------------- |
| `blog-es` / `blog-en`         | `src/content/blog-{es,en}/`         | `.md` / `.mdx` |
| `work-es` / `work-en`         | `src/content/work-{es,en}/`         | `.md` / `.mdx` |
| `projects-es` / `projects-en` | `src/content/projects-{es,en}/`     | `.md` / `.mdx` |
| `education`                   | `src/content/education/public.json` | JSON array     |

Schema is enforced via Zod in `src/content.config.ts`. Note: the `education` collection represents professional courses and certifications, not academic degrees — user-facing labels use "Certifications / Certificaciones" accordingly, despite schema field names like `institution` and `degree`.

### Bilingual content rule

Every blog post, project, and work entry **must** exist in both `*-es` and `*-en`.

- `blog` and `projects`: link with a shared `translationKey` in frontmatter — this is how the language switcher finds the paired page.
- `work`: matched by filename — no `translationKey` needed, just keep filenames identical across `-es` and `-en`.

```yaml
# blog-es/hola-mundo.md
translationKey: "hello-world"

# blog-en/hello-world.md
translationKey: "hello-world"
```

### Visibility flags

Both `work` and `education` entries support `include: { cv: bool, web: bool }` to control where they appear. Use these to hide entries from the website without removing them from the CV, or vice versa.

- `work`: defaults enforced by the Zod schema (`true` for both). Safe to omit.
- `education`: the entire `include` object and its fields are optional with no defaults. Consuming code handles `undefined` as `true`, but be aware when writing new rendering logic.

### Blog frontmatter

Required: `title`, `description`, `date`. Optional: `updatedDate` (must be later than `date`; if omitted it is derived automatically at build time from git commits whose subject starts with `content:` / `content(scope):` made on/after 2026-12-20 — see `scripts/editorial-date.mjs`; use the `content:` prefix only for editorial edits to a post, never for refactors/migrations; a frontmatter value overrides the derived one (so when editing a post that already has a frontmatter `updatedDate`, update or remove that line); the commit that adds a post and same-day edits never count as updates; needs full git history, hence `fetch-depth: 0` in CI/deploy (a shallow clone is detected and derives nothing); because PRs are squash-merged, an editorial PR's **title** (the squash commit subject) must also start with `content:`, and editorial and technical changes must not be mixed in one PR; Astro's content cache does not notice git-only changes, so run `rm -rf .astro node_modules/.astro` before a local `pnpm build` + `pnpm deploy`; drives the "Updated" label, JSON-LD `dateModified`, `article:modified_time` and sitemap `<lastmod>`), `draft`, `translationKey`, `hero` (image), `tags` (not rendered; used to pick related posts, keep them identical in both languages), `featured` (highlights the post on the homepage; set it on both languages of a single post, since only the most recent featured one is shown).

### Projects frontmatter

Required: `title`, `seoTitle` (descriptive `<title>`, without the author suffix), `description`, `date`, `type` (`"personal"` | `"professional"`).
Optional: `demoURL`, `repoURL`, `translationKey`, `hero` (image).

### CV generation

The CV is built from TypeScript source in `src/cv/sections.ts` and rendered as a web page at `/cv`. The `pnpm generate:cv` command produces `public/cv/javier-zapata-{lang}-{hash}.pdf/.docx` (e.g. `javier-zapata-es-a3f2c1.pdf`) via Playwright + docx. `public/cv/` is gitignored and generated automatically in CI and deploy workflows — run `pnpm generate:cv` locally to verify changes to `src/cv/`, without committing the generated binaries.

## i18n Routing

- Default locale: `es` — no URL prefix (`/blog/`, `/work/`, `/projects/`)
- English: prefix `/en/` (`/en/blog/`, `/en/work/`, `/en/projects/`)
- Configured in `astro.config.mjs` with `prefixDefaultLocale: false`
- Page components live in `src/pages/` (ES) and `src/pages/en/` (EN)

## Git Workflow

> **HARD STOP — before touching any file:** confirm a worktree is active (not `master`). If on `master`, create a worktree first. No exceptions.

- Worktrees go in `.claude/worktrees/<branch>` (with `.worktrees/` also gitignored — not as siblings to the repo; `.config/wt.toml` configures Worktrunk hooks)
- Squash-merge PRs by default
- Check `git status` before and after changes to avoid unintended files in commits
- `pnpm-lock.yaml` churn from platform-specific native bindings is not intentional — do not commit it

## Validation Checklist

Before pushing any change:

- [ ] `pnpm lint` passes
- [ ] `pnpm build` passes (includes `astro check`)
- [ ] If filter tabs, `Header.astro`, `/work`·`/projects`, `CookieBanner.astro`, `Footer.astro`, `Head.astro`, `PageLayout.astro`, `src/lib/analytics.ts`, `src/lib/seo.ts`, `IconImage.astro`, `HeroImage.astro`, `ArrowCard.astro`, `blog`/`projects` `[...slug].astro` pages, `404.astro`, `robots.txt.ts`, `index.astro` homepages, `astro.config.mjs`, `global.css`, or page headings changed: `pnpm test:e2e` passes (`PW_CHANNEL=chrome` locally if Playwright's Chromium isn't installed)
- [ ] If `src/cv/` changed: `pnpm generate:cv` passes locally (`public/cv/` is gitignored and built in CI/deploy — do not commit binaries)
- [ ] Only intentional files changed (no `pnpm-lock.yaml` platform churn)

## Definition of Done

A task is complete only when **all** of the following are true:

- [ ] Worktree confirmed active (not on `master`) before any file was touched
- [ ] `pnpm lint && pnpm build` passes
- [ ] Bilingual: any new content exists in both `*-es` and `*-en` (matching `translationKey` for blog/projects, identical filename for work)
- [ ] `pnpm generate:cv` verified if `src/cv/` was touched (output stays gitignored)
- [ ] Only intentional files changed

## Bug Investigation

Limit exploration to ~3–5 file reads before either fixing or asking a targeted question. Don't read speculatively — form a hypothesis first, then verify.

## Project Layout

```
src/
  components/       # Astro components
  content/          # Content collections (blog, work, projects, education)
  cv/               # CV data (sections.ts)
  layouts/          # PageLayout.astro
  lib/              # Client-side utilities (analytics.ts)
  pages/            # ES pages (default locale) + en/ subfolder for EN
  styles/           # global.css (Tailwind entry point)
  consts.ts         # Site metadata, section metadata, author bio, socials
  content.config.ts # Collection schemas (Zod)
  types.ts          # Shared TypeScript types
scripts/            # CV generation (Playwright PDF, docx) and Playwright E2E test scripts
public/             # Static assets, CNAME (cv/ generated at CI/deploy time, gitignored)
```

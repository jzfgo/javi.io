# javi.io

Javier Zapata's personal website ([javi.io](https://javi.io)) — portfolio, blog, work history, and CV.

Static bilingual site (Spanish default at `/`, English at `/en/`) built with **Astro 7**, **Tailwind CSS v4**, **TypeScript**, and **pnpm**, deployed to GitHub Pages.

## Features

- Bilingual content collections (`blog`, `work`, `projects`, `education`) with Spanish/English language switching
- Filterable work history and project listings (`?type=`)
- Web, PDF, and DOCX CV generation from `src/cv/sections.ts` via Playwright and `docx`
- Light/dark theme
- Custom cookie consent banner with direct GA4 integration and bilingual cookie policy pages
- Optimized responsive icons and hero images (`sharp`)
- Auto-generated sitemap, bilingual RSS feeds (`/rss.xml`, `/en/rss.xml`), and `robots.txt`

## Local Setup

- **Node.js:** `24` (see [.nvmrc](.nvmrc))
- **Package manager:** `pnpm`
- **direnv:** Run `direnv allow` in the repo root (and in each new worktree) so [.envrc](.envrc) sets `SHARP_IGNORE_GLOBAL_LIBVIPS=1`

```bash
pnpm install
pnpm dev
```

## Commands

| Command                | Action                                                                      |
| :--------------------- | :-------------------------------------------------------------------------- |
| `pnpm install`         | Install dependencies                                                        |
| `pnpm dev`             | Start local dev server at `localhost:4321`                                  |
| `pnpm dev:network`     | Start local dev server exposed on the local network                         |
| `pnpm build`           | Run `astro check` and build production site to `./dist/`                    |
| `pnpm preview`         | Preview the production build locally                                        |
| `pnpm preview:network` | Preview the production build on the local network                           |
| `pnpm lint`            | Run ESLint                                                                  |
| `pnpm lint:fix`        | Auto-fix ESLint issues                                                      |
| `pnpm generate:cv`     | Generate CV PDF and DOCX files into `public/cv/` (requires `pnpm build`)    |
| `pnpm test:e2e`        | Run Playwright checks (filters, cookies, images, a11y; requires `pnpm build`) |
| `pnpm deploy`          | Publish `dist/` to GitHub Pages via `gh-pages`                              |

See [AGENTS.md](AGENTS.md) for project conventions, content rules, and validation checklists.

## License & Credits

Site code and content © 2026 Javier Zapata, all rights reserved. Based on [Astro Nano](https://github.com/markhorn-dev/astro-nano) by Mark Horn, licensed under MIT. See [LICENSE](LICENSE) and [CREDITS.md](CREDITS.md) for full details.

- **Theme**: [Astro Nano](https://github.com/markhorn-dev/astro-nano) by [markhorn-dev](https://github.com/markhorn-dev), licensed under [MIT](https://github.com/markhorn-dev/astro-nano/blob/main/LICENSE)
- **Framework**: [Astro](https://astro.build), licensed under [MIT](https://github.com/withastro/astro/blob/main/LICENSE)
- **Logo icon**: ["Double Dragon"](https://game-icons.net/1x1/lorc/double-dragon.html) by [Lorc](https://lorcblog.blogspot.com), licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

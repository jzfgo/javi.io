---
title: "javi.io"
seoTitle: "javi.io: a bilingual portfolio built with Astro"
description: "My personal website, in Spanish and English and built with Astro 7. The CV generates itself from the same code, with skills ranked by how recent they are."
date: 2026-03-01
type: "personal"
repoURL: "https://github.com/jzfgo/javi.io"
translationKey: "javi-io"
skills:
  - "Astro"
  - "Claude Code"
  - "GitHub Actions"
  - "GitHub Pages"
  - "Playwright"
  - "TypeScript"
---

It's the site you're looking at. This is where I keep the blog, my projects, my work history, and my CV, all in a static site that lives in a **GitHub** repository.

## Two languages

It's built with **Astro 7**. Spanish has no prefix (`/blog/`) and English hangs from `/en/`. Every post and every project exists in both languages, and a shared field, `translationKey`, tells the language switcher which page pairs with which. The content is validated with **Zod**, so if I leave out a required field, the site doesn't build.

## The CV makes itself

The CV comes from the same **TypeScript** code that renders the `/cv` page. One command, `pnpm generate:cv`, generates the PDF with **Playwright** and the Word file with the `docx` library, in both languages.

I don't write the skills list by hand either. Each job and each project says which technologies it uses and what date it's from, and an algorithm gives them points, which halve in value every three years. Whatever I haven't touched in five years disappears, and the top 25 come out of what's left.

## Deployment

It's on **GitHub Pages**. On every PR, **GitHub Actions** runs the lint, the build, and the tests, and when it reaches `master` it gets published on its own.

The whole site is built with **Claude Code**, and I maintain it with it too.

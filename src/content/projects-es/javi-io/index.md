---
title: "javi.io"
seoTitle: "javi.io: portfolio bilingüe con Astro"
description: "Mi web personal, en español e inglés y hecha con Astro 7. El CV se genera solo desde el mismo código, con las skills ordenadas por lo recientes que son."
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

Es la web que estás viendo. Aquí tengo el blog, los proyectos, mi historial laboral y el CV, todo en un sitio estático que vive en un repositorio de **GitHub**.

## Dos idiomas

Está hecha con **Astro 7**. El español va sin prefijo (`/blog/`) y el inglés cuelga de `/en/`. Cada artículo y cada proyecto existen en los dos idiomas, y un campo común, `translationKey`, le dice al selector de idioma cuál es la pareja de cada página. El contenido se valida con **Zod**, así que si me dejo un campo obligatorio, la web no compila.

## El CV se hace solo

El CV sale del mismo código **TypeScript** que pinta la página `/cv`. Un comando, `pnpm generate:cv`, genera el PDF con **Playwright** y el Word con la librería `docx`, en los dos idiomas.

La lista de skills tampoco la escribo a mano. Cada trabajo y cada proyecto dicen qué tecnologías usan y de qué fecha son, y un algoritmo les da puntos, que valen la mitad cada tres años. Lo que no he tocado en cinco años desaparece, y de lo que queda salen las 25 primeras.

## Despliegue

Está en **GitHub Pages**. En cada PR, **GitHub Actions** pasa el lint, el _build_ y los tests, y al llegar a `master` se publica sola.

Toda la web está hecha con **Claude Code**, y también la mantengo con él.

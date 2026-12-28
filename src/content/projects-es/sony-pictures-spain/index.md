---
title: "Sony Pictures Spain"
seoTitle: "Web de Sony Pictures España: migración a AWS"
description: "La web de Sony Pictures en España. Me incorporé para desbloquear su migración de Google Cloud a AWS, que estaba parada por la base de datos."
date: 2023-11-02
type: "professional"
translationKey: "sony-pictures-spain"
skills:
  - "Amazon Web Services (AWS)"
  - "Blue-Green Deployment"
  - "Google Cloud Platform (GCP)"
  - "Next.js"
  - "PostgreSQL"
  - "React"
  - "Strapi"
  - "TypeScript"
demoURL: "https://sonypictures.es/"
hero: ../../../assets/projects/sony-pictures-spain/hero.webp
---

La web oficial de **Sony Pictures** en España, con información sobre sus películas y series, tenía que pasar de la infraestructura de **Interacso** en **Google Cloud** a la de **Sony** en **AWS**. A finales de 2023 la migración estaba bloqueada, y me incorporé como **Tech Lead** para sacarla adelante.

## El problema era la base de datos

El proyecto usaba **SQLite**, y en **AWS** hacía falta un motor compatible con RDS. Se eligió **PostgreSQL**, pero el equipo ya había probado todas las herramientas de migración de **Strapi** (el CMS) sin éxito, y me pidieron que buscara otra salida.

Buscando encontré [pgloader](https://pgloader.io/), una herramienta _open source_ para migrar bases de datos a **PostgreSQL**. Escribí un script que convertía los tipos (`datetime` a `timestamp`, `integer` a `serial` y `json` a `jsonb`), regeneraba las secuencias, los índices y las claves foráneas, y hacía limpieza al terminar. Funcionó, y **Strapi** siguió trabajando como si nada hubiera cambiado.

## Después de la migración

Me quedé a cargo del mantenimiento y de la evolución de la web, junto al PM y al desarrollador frontend.

Está hecha con **Next.js**, **React** y **TypeScript**, con **Tailwind CSS** para los estilos, **Strapi** como CMS y **PostgreSQL** como base de datos.

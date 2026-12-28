---
title: "Porcelanosa Ecommerce"
seoTitle: "Ecommerce headless de Porcelanosa con Next.js"
description: "La tienda online de Porcelanosa, migrada de Magento a una arquitectura headless con Next.js 15 y Payload CMS. Lideré el equipo de frontend."
date: 2025-12-01
type: "professional"
translationKey: "porcelanosa-ecommerce"
skills:
  - "Adobe Commerce"
  - "Apollo"
  - "BFF Pattern"
  - "Cloud Run"
  - "Docker"
  - "Feature Flags"
  - "Google Cloud Platform (GCP)"
  - "GraphQL"
  - "NextAuth"
  - "Next.js"
  - "Node.js"
  - "OAuth"
  - "Payload CMS"
  - "PostgreSQL"
  - "React"
  - "Redis"
  - "Sentry"
  - "Monorepo"
  - "TypeScript"
demoURL: "https://store.porcelanosa.com/"
hero: ../../../assets/projects/porcelanosa-ecommerce/hero.webp
---

**Porcelanosa** fabrica cerámica, cocinas y baños, y está presente en más de 150 países. Su tienda online funcionaba con **Magento** en servidores propios, y el proyecto consistió en llevarla a una arquitectura _headless_ (con el frontend separado de la tienda) sobre **Adobe Commerce Cloud**.

Nosotros hicimos el frontend nuevo, con **Next.js 15** y **Payload CMS**. Yo fui el **Tech Lead** en **Interacso** y lideré un equipo de 5 personas. El backend de **Adobe Commerce** tenía su propio Tech Lead, por parte de **Porcelanosa**.

## Payload, en medio de todo

El catálogo vive en **Adobe Commerce**. **Payload** gestiona lo que es del frontend (las páginas, el blog, la configuración y los _feature flags_), y además hace de BFF (_Backend For Frontend_): es el único punto por el que el frontend llega a **Adobe**.

```
Frontend → rutas de API de Next.js → servicios de Payload → Apollo → GraphQL de Adobe Commerce
```

Así la autenticación, la caché y la transformación de los datos se resuelven en un solo sitio, y el frontend no depende directamente de **Adobe Commerce**.

## Rendimiento y caché

Usamos **React Server Components** por defecto, y `'use client'` solo donde hace falta estado o interacción. La estrategia principal es ISR (_Incremental Static Regeneration_): las páginas se regeneran cada 10, 30 o 120 minutos, según el tipo de contenido.

La caché de producción está en **Redis**, y se puede purgar desde el panel de **Payload**, sin volver a desplegar.

## Tres mercados

La tienda está en producción en Estados Unidos, Reino Unido y Francia. El _middleware_ de **Next.js** detecta cuál toca y lo recuerda en una cookie, y las traducciones van con **next-intl**. Cada mercado tiene su propio código de tienda en **Adobe Commerce**.

## Sincronización del catálogo

**Payload** guarda referencias a las categorías, los productos y las variantes de **Adobe Commerce**, y hay que mantenerlas al día. Diseñé una sincronización incremental, por la API REST de **Adobe**, que solo pide lo que ha cambiado desde la última vez, en páginas de 100 elementos. La primera versión la implementó un compañero, y más adelante la refactoricé yo.

## Infraestructura y tecnologías

También diseñé y monté la infraestructura en **Google Cloud**. La aplicación va en un contenedor **Docker** en **Cloud Run**, y los errores llegan a **Sentry**, tanto los del servidor como los del navegador.

El resto del stack:

- **TanStack React Query** para el carrito, la lista de deseos y el perfil.
- **NextAuth** para el login de los clientes.
- **Tailwind CSS**, con un sistema de diseño basado en **Shadcn** y **Radix UI**.
- **PostgreSQL** como base de datos de **Payload**.
- **Turborepo** para el monorepo.

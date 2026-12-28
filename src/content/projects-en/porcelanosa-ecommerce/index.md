---
title: "Porcelanosa Ecommerce"
seoTitle: "Porcelanosa’s headless ecommerce with Next.js"
description: "Porcelanosa’s online store, migrated from Magento to a headless architecture with Next.js 15 and Payload CMS. I led the frontend team."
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

**Porcelanosa** makes ceramics, kitchens, and bathrooms, and is present in more than 150 countries. Its online store ran on **Magento** on its own servers, and the project was about moving it to a headless architecture (with the frontend separate from the store) on **Adobe Commerce Cloud**.

We built the new frontend, with **Next.js 15** and **Payload CMS**. I was the **Tech Lead** at **Interacso** and led a team of 5 people. The **Adobe Commerce** backend had its own Tech Lead, on **Porcelanosa**'s side.

## Payload, in the middle of it all

The catalog lives in **Adobe Commerce**. **Payload** manages what belongs to the frontend (the pages, the blog, the configuration, and the feature flags), and it's also the BFF (Backend For Frontend): the only point through which the frontend reaches **Adobe**.

```
Frontend → Next.js API routes → Payload services → Apollo → Adobe Commerce GraphQL
```

That way authentication, caching, and data transformation are handled in one place, and the frontend doesn't depend directly on **Adobe Commerce**.

## Performance and caching

We used **React Server Components** by default, and `'use client'` only where state or interaction is needed. The main strategy is ISR (Incremental Static Regeneration): pages are regenerated every 10, 30, or 120 minutes, depending on the type of content.

The production cache is in **Redis**, and it can be purged from the **Payload** panel, without redeploying.

## Three markets

The store is in production in the United States, the United Kingdom, and France. The **Next.js** middleware detects which one applies and remembers it in a cookie, and translations use **next-intl**. Each market has its own store code in **Adobe Commerce**.

## Catalog sync

**Payload** keeps references to the categories, products, and variants in **Adobe Commerce**, and they have to be kept up to date. I designed an incremental sync, over **Adobe**'s REST API, that only asks for what has changed since the last time, in pages of 100 items. A colleague implemented the first version, and I refactored it later.

## Infrastructure and technologies

I also designed and set up the infrastructure on **Google Cloud**. The application runs in a **Docker** container on **Cloud Run**, and errors go to **Sentry**, both from the server and from the browser.

The rest of the stack:

- **TanStack React Query** for the cart, the wishlist, and the profile.
- **NextAuth** for customer login.
- **Tailwind CSS**, with a design system based on **Shadcn** and **Radix UI**.
- **PostgreSQL** as **Payload**'s database.
- **Turborepo** for the monorepo.

---
title: "Fly-Fut Ligas"
seoTitle: "Fly-Fut Ligas: cloud football video platform"
description: "Amateur football matches recorded with drones and ready to watch on your phone. I designed and built the whole backend on my own, with NestJS and GCP."
date: 2022-09-01
type: "professional"
translationKey: "fly-fut-ligas"
skills:
  - "App Engine"
  - "Apple In-App Purchases"
  - "Cloud Build"
  - "DDD"
  - "Firebase"
  - "Google Cloud Platform (GCP)"
  - "NestJS"
  - "Node.js"
  - "OpenAPI"
  - "PostgreSQL"
  - "RBAC"
  - "REST API Design"
  - "Stripe"
  - "TypeORM"
  - "TypeScript"
hero: ../../../assets/projects/fly-fut-ligas/hero.png
---

**Fly-Fut Ligas** records amateur teams' football matches with drones and produces them as if they were professional. Afterwards, the players can watch and share the highlights from a mobile app.

Behind the app there's a system that processes the video in the cloud, and several internal management tools. I designed and developed **the whole backend on my own**:

- **The API**, in **NestJS** and documented with **OpenAPI**. It's split into three parts: the app, the back office, and the internal services. Login uses **Firebase Auth**, and permissions use hierarchical roles (RBAC).
- **The data model**, in **PostgreSQL** with **TypeORM** and following DDD (Domain-Driven Design) principles. It ended up with 85 entities and 175 migrations.
- **Payments and subscriptions**, with **Stripe** on Android and **Apple**'s in-app purchases on iOS. The backend receives the webhooks from both, reconciles the states, and manages when each subscription expires.
- **The video**, with a process on **Google Cloud** that automates recording, processing, and publishing.
- **Three isolated environments** (development, staging, and production), deployed with **Cloud Build** and reading their keys from **Secret Manager**.

![Fly-Fut Ligas iOS App](../../../assets/projects/fly-fut-ligas/fly-fut-ligas.png)

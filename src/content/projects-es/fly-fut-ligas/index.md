---
title: "Fly-Fut Ligas"
seoTitle: "Fly-Fut Ligas: vídeo de fútbol en la nube"
description: "Partidos de fútbol aficionado grabados con drones y listos para ver en el móvil. Diseñé y desarrollé en solitario todo el backend, con NestJS y GCP."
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

**Fly-Fut Ligas** graba con drones los partidos de equipos aficionados y los produce como si fueran profesionales. Después, los jugadores pueden ver y compartir las mejores jugadas desde una app móvil.

Detrás de la app hay un sistema que procesa el vídeo en la nube y varias herramientas internas de gestión. Yo diseñé y desarrollé **en solitario todo el backend**:

- **La API**, en **NestJS** y documentada con **OpenAPI**. Está dividida en tres partes: la app, el backoffice y los servicios internos. El login va con **Firebase Auth**, y los permisos, por roles con jerarquía (RBAC).
- **El modelo de datos**, en **PostgreSQL** con **TypeORM** y siguiendo los principios de DDD (_Domain-Driven Design_). Acabó teniendo 85 entidades y 175 migraciones.
- **Los pagos y las suscripciones**, con **Stripe** en Android y las compras integradas de **Apple** en iOS. El backend recibe los _webhooks_ de los dos, reconcilia los estados y gestiona cuándo caduca cada suscripción.
- **El vídeo**, con un proceso en **Google Cloud** que automatiza la grabación, el procesamiento y la publicación.
- **Tres entornos aislados** (desarrollo, staging y producción), que se despliegan con **Cloud Build** y leen sus claves de **Secret Manager**.

![Aplicación iOS Fly-Fut Ligas](../../../assets/projects/fly-fut-ligas/fly-fut-ligas.png)

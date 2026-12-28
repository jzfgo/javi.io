---
title: "Minerales de LaLiga"
seoTitle: "Minerales de LaLiga: 3D data art"
description: "3D crystals generated from real LaLiga player data, for Solán de Cabras. I was the Tech Lead and developed the website and the video generator."
date: 2024-12-01
type: "professional"
translationKey: "minerales-de-la-liga"
skills:
  - "Amazon Web Services (AWS)"
  - "Data Art"
  - "DataViz"
  - "Docker"
  - "Google Cloud Platform (GCP)"
  - "Next.js"
  - "Node.js"
  - "Payload CMS"
  - "React"
  - "React Three Fiber"
  - "Remotion"
  - "Three.js"
  - "Monorepo"
  - "TypeScript"
hero: ../../../assets/projects/minerales-de-la-liga/hero.webp
---

**Minerales de LaLiga** turns footballers' data into crystals. It's an interactive website we made for **LaLiga** and **Solán de Cabras** (a Spanish mineral water brand), to explain which minerals the water has and how they affect sports performance.

From real player data we generated the crystals for every team in **LaLiga EA Sports** and **LaLiga HyperMotion**. You could view and rotate them in 3D on your phone, compare them, and check the player ranking for each parameter. There was also a promotion to win your team's jersey, connected to the **Solán de Cabras** CRM.

I was the **Tech Lead**. I led the development team, coordinated communication with the other teams, and oversaw the architecture. I also developed the website and the video generator, and took care of the infrastructure migration.

## Our own tools

To be able to try things quickly, we made our own tools:

- **A data manager**, with **Streamlit**, to adjust how the data becomes crystals until they looked good.
- **A video generator**, with **Remotion** (video programmed in **React**), for sharing on social media.
- **Real-time adjustment** of how the crystals look, straight from the CMS.

## Technologies

The data is processed in **Python** and the crystals are generated parametrically in **Blender**. The website is built in **TypeScript** with **Next.js** and **Payload CMS**, and the crystals are rendered with **Three.js** (through **React Three Fiber**).

Everything lives in a **Turborepo** monorepo, split into five packages: the frontend, the CMS, the design system, the video generator, and the data manager. In production it runs in **Docker** containers, with **Nginx** in front.

## From Google Cloud to AWS

We started on **Google Cloud**, with **Cloud Run**, **Cloud SQL**, and **Cloud Storage**. Later the client asked us to move it to **AWS**, and we migrated it to **EC2**, **RDS**, and **S3**.

There we found that **AWS** rotates the database password automatically, and when that happens the backend loses its connection. We solved it by making it recover on its own: **Docker**'s healthcheck detects the failure, an _autoheal_ container restarts the backend, and on startup the backend reads the new password from **Secrets Manager**. Nobody has to touch anything.

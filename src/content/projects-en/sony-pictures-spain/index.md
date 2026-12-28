---
title: "Sony Pictures Spain"
seoTitle: "Sony Pictures Spain website: migration to AWS"
description: "The Sony Pictures website in Spain. I joined to unblock its migration from Google Cloud to AWS, which was stuck because of the database."
date: 2023-01-01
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

The official **Sony Pictures** website in Spain, with information about its movies and TV shows, had to move from **Interacso**'s infrastructure on **Google Cloud** to **Sony**'s on **AWS**. In late 2023 the migration was blocked, and I joined as **Tech Lead** to get it done.

## The problem was the database

The project used **SQLite**, and **AWS** needed an RDS-compatible engine. **PostgreSQL** was chosen, but the team had already tried all of **Strapi**'s (the CMS) migration tools without success, and they asked me to look for another way out.

Looking around I found [pgloader](https://pgloader.io/), an open-source tool for migrating databases to **PostgreSQL**. I wrote a script that converted the types (`datetime` to `timestamp`, `integer` to `serial`, and `json` to `jsonb`), regenerated the sequences, indexes, and foreign keys, and cleaned up at the end. It worked, and **Strapi** kept running as if nothing had changed.

## After the migration

I stayed in charge of maintaining and evolving the site, together with the PM and the frontend developer.

It's built with **Next.js**, **React**, and **TypeScript**, with **Tailwind CSS** for the styles, **Strapi** as the CMS, and **PostgreSQL** as the database.

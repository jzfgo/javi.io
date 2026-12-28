---
title: "Minerales de LaLiga"
seoTitle: "Minerales de LaLiga: arte de datos en 3D"
description: "Cristales en 3D generados con datos reales de los jugadores de LaLiga, para Solán de Cabras. Fui el Tech Lead y desarrollé la web y el generador de vídeo."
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

**Minerales de LaLiga** convierte los datos de los futbolistas en cristales. Es una web interactiva que hicimos para **Solán de Cabras** y **LaLiga**, con la idea de contar qué minerales tiene el agua y cómo influyen en el rendimiento deportivo.

A partir de datos reales de los jugadores generamos los cristales de todos los equipos de **LaLiga EA Sports** y **LaLiga HyperMotion**. Podías verlos y girarlos en 3D desde el móvil, compararlos y consultar el ranking de jugadores de cada parámetro. También había una promoción para ganar la camiseta de tu equipo, conectada con el CRM de **Solán de Cabras**.

Yo fui el **Tech Lead**. Lideré al equipo de desarrollo, coordiné la comunicación con los demás equipos y supervisé la arquitectura. También desarrollé la web y el generador de vídeo, y me encargué de la migración de la infraestructura.

## Herramientas propias

Para poder probar cosas rápido nos hicimos nuestras propias herramientas:

- **Un gestor de datos**, con **Streamlit**, para ajustar cómo se convierten los datos en cristales hasta que quedaran bonitos.
- **Un generador de vídeo**, con **Remotion** (vídeo programado en **React**), para compartir en redes sociales.
- **Un ajuste en tiempo real** del aspecto de los cristales, directamente desde el CMS.

## Tecnologías

Los datos se procesan en **Python** y los cristales se generan de forma paramétrica en **Blender**. La web está hecha en **TypeScript** con **Next.js** y **Payload CMS**, y los cristales se pintan con **Three.js** (a través de **React Three Fiber**).

Todo vive en un monorepo con **Turborepo**, repartido en cinco paquetes: el frontend, el CMS, el sistema de diseño, el generador de vídeo y el gestor de datos. En producción va en contenedores **Docker**, con **Nginx** delante.

## De Google Cloud a AWS

Empezamos en **Google Cloud**, con **Cloud Run**, **Cloud SQL** y **Cloud Storage**. Más tarde el cliente nos pidió llevarlo a **AWS**, y lo migramos a **EC2**, **RDS** y **S3**.

Allí nos encontramos con que **AWS** rota automáticamente la contraseña de la base de datos, y cuando eso pasa el backend se queda sin conexión. Lo resolvimos haciendo que se recupere solo: el _healthcheck_ de **Docker** detecta el fallo, un contenedor _autoheal_ reinicia el backend, y este, al arrancar, lee la contraseña nueva de **Secrets Manager**. Nadie tiene que tocar nada.

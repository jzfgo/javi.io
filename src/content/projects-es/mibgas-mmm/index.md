---
title: "Market Maker Monitoring"
seoTitle: "Market Maker Monitoring para MIBGAS"
description: "Sistema con el que MIBGAS vigila a los Market Makers del mercado español del gas. Diseñé la arquitectura de microservicios e implementé el backend."
date: 2025-12-01
type: "professional"
translationKey: "mibgas-mmm"
skills:
  - "BFF Pattern"
  - "Cloud Scheduler"
  - "Google Cloud Platform (GCP)"
  - "gRPC"
  - "Microservices"
  - "NestJS"
  - "Next.js"
  - "PostgreSQL"
  - "Puppeteer"
  - "React"
  - "REST API Design"
  - "Monorepo"
  - "TypeScript"
---

**MIBGAS** opera el mercado organizado de gas natural en España. La regulación le obliga a vigilar a los _Market Makers_ (los creadores de mercado, que se comprometen a ofrecer compra y venta) que trabajan en su plataforma. **MMM** (_Market Maker Monitoring_) es el sistema interno que automatiza esa vigilancia: recoge los datos del mercado, calcula si cada uno cumple y genera los informes.

Yo fui el **Tech Lead** y arquitecto de software, en un equipo de 2 o 3 personas y durante un año, más o menos. Diseñé la arquitectura, tomé las decisiones tecnológicas principales e implementé el backend.

## Arquitectura

Es un monorepo con **Turborepo**, desplegado en **Google Cloud**, con seis aplicaciones:

- **Frontend** (**Next.js 15** y **React 19**): donde los operadores consultan los datos del mercado, lanzan la recogida a mano si hace falta y descargan los informes.
- **Backend** (**NestJS** y **PostgreSQL**): una API REST con JWT que hace de BFF (_Backend For Frontend_), es decir, de única puerta de entrada para el frontend.
- **Recogida de datos** (**NestJS**): se trae cada día los libros de órdenes, las ofertas y las operaciones desde la API SOAP de **MIBGAS**. La lanza **Cloud Scheduler**.
- **Cumplimiento** (**NestJS**): el algoritmo que decide si se cumple o no. Lo implementamos desde cero a partir de la normativa española.
- **Informes** (**NestJS**): genera los PDF (**Puppeteer** y **Handlebars**) y los Excel (**ExcelJS**), los guarda en **Cloud Storage** y los envía por correo con **SendGrid**.
- **Backtesting** (**React** y **Vite**): una herramienta interna para comprobar los cambios en el algoritmo. Compara dos conjuntos de datos en CSV y mide cuánto se desvían (MAE, RMSE y MAPE).

## Decisiones técnicas

- **Los microservicios no están expuestos.** El frontend solo habla con el backend, a través de las rutas de API de **Next.js**, y la autenticación y los permisos se resuelven en un único punto. Entre servicios, la comunicación va por **gRPC**.
- **Cumplimiento e informes no guardan estado.** Toda la persistencia está en la base de datos del backend, y eso simplifica desplegarlos y escalarlos.
- **No se calcula dos veces lo mismo.** Un _mutex_ (un bloqueo) evita que se lancen a la vez dos cálculos del mismo periodo.

El sistema está en producción, vigila a unos 10 _Market Makers_ y genera los informes de cumplimiento automáticamente.

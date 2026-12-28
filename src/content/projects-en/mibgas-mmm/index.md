---
title: "Market Maker Monitoring"
seoTitle: "Market Maker Monitoring for MIBGAS"
description: "The system MIBGAS uses to monitor the Market Makers in Spain’s gas market. I designed the microservices architecture and implemented the backend."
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

**MIBGAS** operates the organized natural gas market in Spain. Regulation requires it to monitor the Market Makers (who commit to offering both buy and sell prices) that work on its platform. **MMM** (Market Maker Monitoring) is the internal system that automates that monitoring: it collects the market data, works out whether each one complies, and generates the reports.

I was the **Tech Lead** and software architect, in a team of 2 or 3 people and for about a year. I designed the architecture, made the main technology decisions, and implemented the backend.

## Architecture

It's a **Turborepo** monorepo, deployed on **Google Cloud**, with six applications:

- **Frontend** (**Next.js 15** and **React 19**): where operators look at the market data, start the collection by hand if needed, and download the reports.
- **Backend** (**NestJS** and **PostgreSQL**): a REST API with JWT that works as a BFF (Backend For Frontend), meaning it's the only way in for the frontend.
- **Data collection** (**NestJS**): fetches the order books, offers, and trades every day from **MIBGAS**'s SOAP API. **Cloud Scheduler** starts it.
- **Compliance** (**NestJS**): the algorithm that decides whether the rules are met. We implemented it from scratch from the Spanish regulations.
- **Reports** (**NestJS**): generates the PDFs (**Puppeteer** and **Handlebars**) and the Excel files (**ExcelJS**), stores them in **Cloud Storage**, and emails them with **SendGrid**.
- **Backtesting** (**React** and **Vite**): an internal tool to check changes to the algorithm. It compares two CSV datasets and measures how far apart they are (MAE, RMSE, and MAPE).

## Technical decisions

- **The microservices aren't exposed.** The frontend only talks to the backend, through **Next.js** API routes, and authentication and permissions are handled in one place. Between services, communication goes over **gRPC**.
- **Compliance and reports keep no state.** All the persistence is in the backend's database, which makes them simpler to deploy and scale.
- **Nothing gets calculated twice.** A mutex (a lock) stops two calculations for the same period from running at once.

The system is in production, monitors around 10 Market Makers, and generates the compliance reports automatically.

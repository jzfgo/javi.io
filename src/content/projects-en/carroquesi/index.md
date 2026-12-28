---
title: "CarroQueSí"
seoTitle: "CarroQueSí: a shared grocery list"
description: "A shared grocery list that remembers what each thing cost and suggests when to buy it again. A React and FastAPI PWA that reads receipts with Gemini."
date: 2026-03-26
type: "personal"
repoURL: "https://github.com/jzfgo/carroquesi"
demoURL: "https://carroquesi.web.app/"
translationKey: "carroquesi"
skills:
  - "Architectural Decision Records (ADR)"
  - "Agentic AI Development"
  - "AI Engineering"
  - "Alembic"
  - "Claude Code"
  - "Cloud Run"
  - "Docker"
  - "FastAPI"
  - "Feature Flags"
  - "Firebase"
  - "Google Cloud Platform (GCP)"
  - "GitHub Actions"
  - "LLM Integration"
  - "OCR"
  - "Open Food Facts"
  - "PostgreSQL"
  - "PWA"
  - "REST API Design"
  - "Pydantic"
  - "Python"
  - "React"
  - "Spec Driven Development"
  - "TDD"
  - "TypeScript"
  - "uv"
  - "Vite"
---

_Together we shop better_

**CarroQueSí** is a grocery list made for sharing. One person adds things from home, another ticks them off at the supermarket, and both see the same list within seconds.

The list also has a memory. It knows what gets bought at home, how often, and at what price, and it uses that to suggest what's due again. The prices come from the receipts: you take a photo, **Gemini** reads it, and you review the result before saving it.

The yardstick is that someone in the family who knows nothing about technology can use it without anyone explaining it. If a feature was only going to be used by me, it stays out.

The name is a Spanish pun on _carro_ (shopping cart), and the interface is in Spanish.

## What it does

- **Quick entry.** You can type "leche" (milk) and be done, or be more precise with `+quantity`, `#brand`, `@store`, and `|EAN`. It also reads barcodes, and gets the product data from **Open Food Facts**.
- **It recognises own brands.** If you type "Hacendado", it already knows it's from Mercadona. It knows 63 own brands from 13 Spanish supermarket chains.
- **It tells you what's due again.** From the third purchase of a product, it works out how often you buy it (the median of the intervals). It suggests it when between 0.9 and 1.5 times that interval has gone by. It's simple maths, there's no AI here.
- **It reads receipts.** The backend matches each line to a product on the list. First it looks for names already confirmed on other receipts from that store, and if it finds none, it looks for the closest one (fuzzy matching).
- **Notifications** when someone adds something or starts shopping, even if you have the app closed.

## How it's built

| Layer      | Technology                                       |
| ---------- | ------------------------------------------------ |
| Frontend   | React 19, TypeScript, and Vite 8 (PWA)           |
| Backend    | Python 3.14, FastAPI, and SQLModel               |
| Database   | PostgreSQL on Neon (SQLite locally and in tests) |
| Login      | Firebase Auth, with a Google account             |
| AI         | Gemini on Vertex AI                              |
| Deployment | Firebase Hosting and Cloud Run                   |

The frontend and the backend live in the same repo. Inside the app, **Firebase** only handles login and notifications; all the data goes through the **FastAPI** API and is stored in **PostgreSQL**.

## Decisions, and a few U-turns

I write down the important decisions as [ADRs](https://github.com/jzfgo/carroquesi/tree/main/docs/decisions) (Architecture Decision Records), with the alternatives I discarded and what each one costs. There are 27 so far. These are the ones that have shaped the project the most:

- **Asking every 5 seconds, instead of using WebSockets.** The app asks whether the list has changed, and only downloads it if the answer is yes. Finding out five seconds late that someone has picked up the milk isn't a problem, and this way **Cloud Run** can shut down when nobody's using it.
- **Offline, you can only read.** At first, changes were kept in a queue and sent when the signal came back. That caused real bugs, because changes were replayed in the wrong order, so I removed it. Now you can still see the list, and the app tells you clearly that it can't save. The catch is that you can't tick things off in a supermarket with no signal any more.
- **Gemini is called from the backend.** Before, the browser called it, with the **Firebase** SDK. I moved it to have all the AI in one place, and I ran 20 saved receipts through it again to check that it read the same. Only the date on one of them changed, and the server corrects that.
- **My own feature flags.** They're a table in **PostgreSQL** that turns features on user by user, without redeploying. Receipt reading, for example, is off by default, and it also asks for consent.

## Tests and deployment

On every PR, **GitHub Actions** runs the type checks, the lint, and the tests for the frontend and the backend. The backend ones run on in-memory **SQLite**, so there's nothing to start up. The end-to-end ones, with **Playwright**, run on my machine before every push that could affect them: in CI they took six and a half minutes and nobody waited for them, and here they take about 90 seconds.

Whatever goes into `develop` goes to staging, and whatever goes into `main`, to production.

## Trying it

Access is limited for now. You can join the waitlist at [carroquesi.web.app](https://carroquesi.web.app/), or get in if someone invites you to their list (each one has room for five people). The code is on [GitHub](https://github.com/jzfgo/carroquesi), under the AGPL v3 licence.

---
title: "CarroQueSí"
seoTitle: "CarroQueSí: lista de la compra compartida"
description: "Lista de la compra compartida que recuerda lo que costó cada cosa y sugiere cuándo reponerla. PWA con React y FastAPI que lee tickets con Gemini."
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

_Juntos compramos mejor_

**CarroQueSí** es una lista de la compra para compartir. Uno añade cosas desde casa, otro las va marcando en el súper, y los dos ven lo mismo en cuestión de segundos.

Además, la lista tiene memoria. Sabe qué se compra en casa, cada cuánto y a qué precio, y con eso sugiere lo que toca reponer. Los precios salen de los tickets: les haces una foto, **Gemini** los lee y tú revisas el resultado antes de guardarlo.

La vara de medir es que alguien de la familia que no sepa nada de tecnología pueda usarla sin que nadie se la explique. Si una función solo la iba a usar yo, se queda fuera.

## Qué hace

- **Entrada rápida.** Puedes escribir "leche" y ya está, o afinar con `+cantidad`, `#marca`, `@tienda` y `|EAN`. También lee códigos de barras, y saca los datos del producto de **Open Food Facts**.
- **Reconoce las marcas blancas.** Si escribes "Hacendado", ya sabe que es de Mercadona. Conoce 63 marcas propias de 13 cadenas.
- **Avisa de lo que toca reponer.** A partir de la tercera compra de un producto, calcula cada cuánto lo compras (la mediana de los intervalos). Lo sugiere cuando ha pasado entre 0,9 y 1,5 veces ese tiempo. Es una cuenta sencilla, aquí no hay IA.
- **Lee tickets.** El backend empareja cada línea con un producto de la lista. Primero busca los nombres que ya se han confirmado en otros tickets de esa tienda, y si no encuentra ninguno, busca el más parecido (_fuzzy matching_).
- **Notificaciones** cuando alguien añade algo o empieza a comprar, aunque tengas la app cerrada.

## Cómo está hecha

| Capa          | Tecnología                                   |
| ------------- | -------------------------------------------- |
| Frontend      | React 19, TypeScript y Vite 8 (PWA)          |
| Backend       | Python 3.14, FastAPI y SQLModel              |
| Base de datos | PostgreSQL en Neon (SQLite en local y tests) |
| Login         | Firebase Auth, con cuenta de Google          |
| IA            | Gemini en Vertex AI                          |
| Despliegue    | Firebase Hosting y Cloud Run                 |

El frontend y el backend viven en el mismo repo. Dentro de la app, **Firebase** solo se encarga del login y de las notificaciones; todos los datos pasan por la API de **FastAPI** y se guardan en **PostgreSQL**.

## Decisiones, y alguna marcha atrás

Las decisiones importantes las dejo por escrito en [ADR](https://github.com/jzfgo/carroquesi/tree/main/docs/decisions) (_Architecture Decision Records_), con las alternativas que descarté y lo que cuesta cada una. Ya son 27. Estas son las que más han marcado el proyecto:

- **Preguntar cada 5 segundos, en vez de usar WebSockets.** La app pregunta si la lista ha cambiado, y solo la descarga si la respuesta es que sí. Enterarte cinco segundos tarde de que alguien ha cogido la leche no es un problema, y así **Cloud Run** puede apagarse cuando nadie la usa.
- **Sin conexión, solo se puede leer.** Al principio los cambios se guardaban en una cola y se enviaban al recuperar la señal. Aquello provocaba errores reales, porque los cambios se reenviaban en mal orden, así que la quité. Ahora la lista se sigue viendo, y la app te dice claramente que no puede guardar. Eso sí, ya no puedes tachar cosas en un súper sin cobertura.
- **Gemini se llama desde el backend.** Antes lo llamaba el navegador, con el SDK de **Firebase**. Lo moví para tener toda la IA en un mismo sitio, y volví a pasar 20 tickets guardados para comprobar que leía lo mismo. Solo cambió la fecha de uno, y eso lo corrige el servidor.
- **_Feature flags_ propios.** Son una tabla en **PostgreSQL** que activa funciones usuario a usuario, sin volver a desplegar. La lectura de tickets, por ejemplo, viene apagada por defecto, y también pide consentimiento.

## Tests y despliegue

En cada PR, **GitHub Actions** pasa los tipos, el lint y los tests del frontend y del backend. Los del backend corren sobre **SQLite** en memoria, así que no hay que levantar nada. Los _end-to-end_, con **Playwright**, se ejecutan en mi máquina antes de cada push que pueda afectarles: en CI tardaban seis minutos y medio y nadie los esperaba, y aquí tardan unos 90 segundos.

Lo que entra en `develop` va a staging, y lo que entra en `main`, a producción.

## Probarla

De momento el acceso es limitado. Puedes apuntarte a la lista de espera en [carroquesi.web.app](https://carroquesi.web.app/), o entrar si alguien te invita a su lista (caben cinco personas en cada una). El código está en [GitHub](https://github.com/jzfgo/carroquesi), con licencia AGPL v3.

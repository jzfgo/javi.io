---
title: "Google Analytics y Search Console en Claude, con MCP"
description: "Cómo conectar Google Analytics y Google Search Console a Claude, Claude Code y otros agentes con MCP, para qué usarlos y qué trampas tienen los datos."
date: 2026-12-29
tags: ["ai-agents", "claude-code", "tooling", "seo"]
translationKey: "google-analytics-search-console-mcp"
hero: "../../assets/blog/google-analytics-search-console-mcp/hero.jpg"
---

**TL;DR:** **Google** tiene servidores MCP para **Analytics** y **Search Console**, y se pueden conectar a **Claude** con un cliente OAuth propio. Sirven para preguntar por tus datos, para programar un informe semanal y, desde **Claude Code**, para cruzarlos con el código de tu web. Eso sí: el de **Search Console** no es oficial todavía y **Google** ha confirmado que lo retirará, así que aprovéchalo mientras dure.

---

Para saber cómo le va a una web hay que abrir dos paneles, elegir fechas, poner filtros y acordarse de lo que viste la última vez. Todo eso lo puede hacer un agente.

MCP (_Model Context Protocol_) es el estándar que permite a un agente de IA usar herramientas externas. Con estos dos servidores puedo preguntar «¿qué artículos aparecen en **Google** pero no reciben clics?» y es el agente quien hace las consultas.

## Qué hay disponible

| Servidor | Dirección | Qué hace |
| --- | --- | --- |
| **Search Console** | `https://searchconsole.googleapis.com/mcp` | Lista tus sitios y consulta clics, impresiones, CTR y posición |
| **Analytics** (datos) | `https://analyticsdata.googleapis.com/mcp/v1` | Informes normales y en tiempo real |
| **Analytics** (administración) | `https://analyticsadmin.googleapis.com/mcp` | Lista cuentas, propiedades y eventos clave |

Todas las herramientas que ofrecen hoy se declaran de solo lectura: el agente puede consultar tus datos, pero no cambiarlos.

### **Antes de que te encariñes**

John Mueller, de **Google**, ha dicho del de **Search Console** que «no es un servidor MCP oficial todavía» y [ha confirmado que lo retirarán](https://www.seroundtable.com/google-search-console-mcp-going-away-42854.html). Para algo permanente recomienda la API de siempre. Vamos, que tiene los días contados. Pero conectarlo es gratis y solo lee, así que yo lo exprimiría mientras siga en pie.

En **Analytics** la opción documentada es otra: [`analytics-mcp`](https://developers.google.com/analytics/devguides/MCP), un servidor también de **Google** que ejecutas en tu ordenador. Si dependes de estos datos para trabajar, empieza por ahí. Yo estoy usando los alojados: no hay que instalar nada y, si un día dejan de funcionar, esta web sigue igual.

## Cómo conectarlos a Claude

Lo más pesado es la parte de **Google Cloud**, pero solo se hace una vez:

1. Crea un proyecto en [Google Cloud](https://console.cloud.google.com/) y activa la **Google Search Console API** y la **Google Analytics Data API**. Si vas a usar el servidor de administración, también la **Google Analytics Admin API**.
2. Configura la pantalla de consentimiento de OAuth como externa y **publícala**. Si la dejas en pruebas, [el permiso caduca a los 7 días](https://developers.google.com/identity/protocols/oauth2#expiration), que para un informe semanal es una faena.
3. Crea un cliente OAuth de tipo aplicación web, con `https://claude.ai/api/mcp/auth_callback` como URI de redirección.

Después, en **Claude**:

1. Entra en [la página de conectores](https://claude.ai/customize/connectors) y añade un conector personalizado con la dirección del servidor.
2. Elige OAuth, marca que usas tu propio cliente y pega el identificador y el secreto.
3. Inicia sesión con la cuenta de **Google** que tiene acceso a tus datos. Es posible que te avise de que la aplicación no está verificada: es la tuya, la que acabas de crear.

Repite estos tres pasos por cada servidor. Con el plan gratuito [solo puedes tener un conector personalizado](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

Un detalle más: el servidor de datos de **Analytics** no sabe listar tus propiedades. Dale el identificador numérico, que está en la configuración de la propiedad (no es el que empieza por `G-`), o conecta también el de administración.

### **En Claude Code**

Si entras en **Claude Code** con tu cuenta de claude.ai, [los conectores ya están ahí](https://code.claude.com/docs/en/mcp#use-mcp-servers-from-claude-ai). Compruébalo con `/mcp`.

Si no, puedes añadirlos a mano, con un cliente OAuth de tipo aplicación de escritorio:

```bash
claude mcp add-json --scope user search-console \
  '{"type":"http","url":"https://searchconsole.googleapis.com/mcp","oauth":{"clientId":"TU_CLIENT_ID","scopes":"https://www.googleapis.com/auth/webmasters.readonly"}}' \
  --client-secret
```

### **En otros agentes**

MCP es un estándar abierto, así que no dependes de **Claude**. En **Codex**, por ejemplo:

```bash
codex mcp add search-console \
  --url https://searchconsole.googleapis.com/mcp \
  --oauth-client-id TU_CLIENT_ID \
  --oauth-client-secret TU_SECRETO
codex mcp login search-console \
  --scopes https://www.googleapis.com/auth/webmasters.readonly
```

Ten en cuenta que, así, el secreto se queda guardado en el historial de la terminal.

Yo los uso como conectores de **Claude**. Estas dos últimas vías salen de la documentación y de la ayuda de cada herramienta, y no las he probado de principio a fin.

## El informe semanal

Es lo primero que voy a montar. **Claude** tiene [tareas programadas](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork) en todos los planes de pago, se ejecutan en la nube y pueden usar tus conectores. Le describes la tarea en una conversación, le dices cada cuánto y la confirmas. Cuando retiren el servidor de **Search Console**, esa parte del informe dejará de funcionar. Este es mi punto de partida:

```txt
Todos los lunes a las 9:00, prepárame un informe de javi.io.

Search Console (sc-domain:javi.io):
- Compara los últimos 7 días completos con los 7 anteriores, y los últimos
  28 con los 28 anteriores. Termina los periodos hace 3 días, porque los
  datos llegan con retraso.
- Clics, impresiones, CTR y posición: total, por página y por consulta.
- Páginas que suben, que bajan y que aparecen por primera vez.

Analytics (properties/TU_ID), mismos periodos:
- Usuarios, sesiones, canales de entrada y páginas más vistas.

Empieza por lo que ha cambiado, en cinco líneas como mucho. Propón una sola
acción para esta semana. Si hay tan pocos datos que un cambio puede ser
casualidad, dilo y no te inventes una explicación.
```

La última frase es la más importante. En una web pequeña, pasar de dos clics a cuatro es un 100 % más y no significa nada, pero un modelo te encuentra una explicación para lo que le pidas.

Al crear la tarea, quítale los conectores que no necesite. Las consultas y las webs de procedencia son textos que escriben otros, y no conviene que un agente que los lee sin nadie delante pueda, además, mandar correos en tu nombre.

## Otros usos

### **Desde la aplicación de Claude**

- **Buscar lo que está a punto de funcionar**: páginas con muchas impresiones y pocos clics. Si ya sales en la primera página y nadie entra, a lo mejor basta con cambiar el título.
- **Ver si sales en las respuestas de IA de Google**: el servidor permite filtrar solo las funciones de IA generativa. Lo puedes desglosar por página.
- **Decidir sobre qué escribir**: a partir de las consultas por las que ya te encuentran y que ningún artículo tuyo contesta bien.
- **Juntarlo con otros conectores**: que deje el informe en un documento, o que cree una tarea en **Linear** cuando una página se desplome.

### **Desde Claude Code u otro harness**

Aquí es donde le veo más posibilidades, porque el agente tiene los datos y también el código:

- **Mejorar títulos y descripciones**: encuentra las páginas con peor CTR, abre su fichero y te propone el cambio en una PR.
- **Vigilar una migración**: después de cambiar URL, compara las páginas que tenían impresiones antes con las de ahora y revisa las redirecciones que falten.
- **Comprobar la analítica**: añades un evento, lo lanzas en el navegador y el agente mira en el informe en tiempo real si ha llegado.
- **Encontrar páginas invisibles**: cruza el _sitemap_ con **Search Console** y saca las que no tienen ni una impresión.
- **Comparar idiomas**: en una web bilingüe como esta, qué artículos funcionan en uno y no en el otro.

Si alguno te resulta útil, conviértelo en una _skill_ y no tendrás que explicarlo cada vez. Ya conté [cómo pruebo las mías](/blog/evals-para-skills-como-se-que-funcionan-y-en-que-agentes/).

## Las trampas de los datos

El agente hace bien las consultas, pero los datos tienen sus cosas y conviene que se las expliques:

- **Las consultas no suman.** Si pides el total de clics e impresiones y luego lo desglosas por consulta, la suma se queda corta. No es un error: **Google** [oculta las consultas poco frecuentes](https://developers.google.com/search/blog/2022/10/performance-data-deep-dive) por privacidad. Si tu web es pequeña, casi todas lo son.
- **Analytics y Search Console no van a cuadrar.** Miden cosas distintas y, además, en esta web **Analytics** solo se carga si aceptas las _cookies_.
- **Lo que falta.** El servidor de **Search Console** no inspecciona URL ni gestiona _sitemaps_. Para saber por qué una página no está indexada tienes que ir al panel o a la API.

## Por dónde empezar

Antes de programar nada, conecta **Search Console** y hazle una pregunta de la que ya sepas la respuesta. Compárala con el panel. Si coincide, pídele las páginas con más impresiones y menos clics, y arregla una. Para eso no te hace falta un informe semanal.

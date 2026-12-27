---
title: "Next.js y Payload CMS: web estática y panel en una sola app"
description: "Cómo está hecha Betaespera: una sola app de Next.js con Payload CMS que se construye dos veces, los problemas que nos encontramos y lo que cuesta al mes."
date: 2026-12-27
tags: ["nextjs", "payload-cms", "claude-code", "tooling"]
translationKey: "nextjs-payload-static-site"
hero: "../../assets/projects/betaespera/hero.webp"
---

**TL;DR:** [**Betaespera**](https://betaespera.es) es una sola aplicación de **Next.js** con **Payload CMS** dentro, que se construye dos veces: una como web estática y otra como panel de administración. La web va muy rápida y el panel se apaga cuando nadie lo usa, así que mantenerla cuesta muy poco. A cambio, cada vez que se publica algo hay que volver a generar la web.

---

**Betaespera** es un archivo de historias reales de reproducción asistida, contadas por quienes las han vivido. La fundó Elena, mi mujer, porque durante su tratamiento encontró mucha información, pero a casi nadie que contara cómo se vive por dentro. [Lo explica ella](https://betaespera.es/quienes-somos) mucho mejor que yo.

A mí me tocaba la parte técnica. La web tenía que cuidar datos muy delicados, aparecer en los buscadores y costar lo mínimo posible. Se lanzó la primera semana de diciembre y ya hay 12 historias publicadas.

En [la página del proyecto](/projects/betaespera/) está la arquitectura completa. Aquí quiero contar por qué la hicimos así y qué problemas nos dio.

## Por qué Payload y no WordPress

**WordPress** es el CMS más popular del mundo y, por eso mismo, un objetivo muy claro para cualquier atacante. Con relatos de salud de por medio, prefería no empezar por ahí.

Valoré otros, pero con **Payload** tengo mucha experiencia y es lo bastante versátil para todo lo que tenemos en mente, que va más allá de un CMS: moderar comentarios, mandar avisos por correo o borrar los relatos cuando vence su plazo.

## Una app, dos builds

**Payload 3** se instala dentro de **Next.js**, así que la web y el panel comparten código, tipos y componentes. Pero no necesitan lo mismo:

- **La web pública** son ficheros HTML en **Firebase Hosting**. Lee las historias de la base de datos al construirse, y nunca más.
- **El panel** necesita un servidor. Está en **Cloud Run**, que lo apaga cuando nadie lo usa.

El problema es que **Next.js** no te deja excluir rutas de un _build_ (el proceso que genera la aplicación). Lo resolvimos de una forma poco elegante: un script aparta las carpetas que sobran, construye y las devuelve a su sitio.

```js
const parkedRoutes =
  target === "cms" ? ["(frontend)"] : ["(payload)", "(preview)"];

try {
  for (const m of moves) move(m.app, m.parked);
  // next build
} finally {
  for (const m of moves) move(m.parked, m.app);
}
```

Está simplificado, pero la idea es esa. Y falló dentro de **Docker**, porque su sistema de ficheros no deja renombrar una carpeta que viene de una capa anterior (el error es `EXDEV`). En ese caso hay que copiarla y borrar la original.

## Publicar sin tener un servidor

Cuando Elena publica una historia, **Payload** avisa a **GitHub Actions**, que genera la web otra vez y la sube. Los borradores no lanzan nada.

Hay una cola con un despliegue en marcha y otro pendiente, como mucho. Si se publican diez cosas seguidas, salen dos _builds_, y el último lo lleva todo.

Lo que no vimos al principio es que, al subir código, la web y el panel se desplegaban a la vez. La web podía leer la base de datos a mitad de una migración. Ahora espera a que el panel haya terminado, y si el panel falla, la web no se toca.

## El aviso de cookies que frenaba la portada

Una web estática debería ser rápida sin hacer nada, pero en móvil la portada tardaba 4,9 segundos en mostrar su elemento más grande (el LCP). Ese elemento era el aviso de cookies, y 4,2 de esos segundos se iban en esperar a que **React** arrancara para pintarlo.

La solución fue incluir el aviso en el HTML y ocultarlo, antes de pintar nada, a quien ya había elegido. Después recortamos la fuente y pasamos las imágenes a WebP, en varios tamaños. Hoy **Lighthouse** le da un 100 en las cuatro categorías.

## Lo que más guerra me dio

No fue ni **Next.js** ni **Payload**.

### **Los DNS**

Los dominios los tengo en **cdmon**. Su API no trata los registros uno a uno, sino por grupos: si tienes tres registros TXT en el mismo nombre y editas uno, te quedas solo con ese. Y en los TXT es donde se verifica el dominio para poder mandar correo.

Acabé haciendo [una skill para gestionarlos](https://github.com/jzfgo/agents/tree/main/skills/cdmon), que enseña qué va a cambiar y pide confirmación antes de tocar nada.

### **El correo**

No por **Resend** en sí, sino por todo lo que hacemos con él: la newsletter con doble confirmación, los avisos de comentarios, los buzones del dominio que se reenvían a Gmail, el borrado de los mensajes antiguos... Cada cosa por separado es sencilla. Juntas comparten cuota, claves y contactos, también entre staging y producción.

De ahí salió uno de los fallos más tontos. Añadimos una variable con dos direcciones separadas por una coma, y el comando que despliega en **Cloud Run** usa la coma para separar variables. Staging no avisó porque allí esa variable no existía. Por suerte, falló antes de cambiar nada.

## Cómo trabajamos

El diseño es de Elena, con **Claude Design**. Las tareas están en **Linear** y casi todas pasan por **Claude**, de una forma u otra.

Intento que mis proyectos no dependan de un agente ni de un modelo concreto, pero si puedo elegir, uso <a href="https://claude.ai/referral/0Fxl62bNYQ" rel="sponsored"><strong>Claude Code</strong></a> (es mi enlace de referido). **Antigravity** es mi segunda opción: se usa de forma muy parecida y los modelos **Gemini** han mejorado mucho con la versión 4.

Trabajo desde un MacBook Pro conectado por SSH a mi PC de escritorio con Linux (**CachyOS**, _btw_), a través de **Tailscale**. Para eso uso **Rex**, el multiplexador de terminal de Mitchell Hashimoto, y se me olvida que estoy en remoto. Si trabajas así, a lo mejor te interesa también [cómo uso Touch ID para hacer sudo en Linux](/blog/sudo-en-linux-con-touch-id-sin-morir-en-el-intento/).

## Cuánto cuesta

No puedo dar una cifra exacta, porque comparto servicios con otros proyectos, pero es más o menos esto:

| Servicio | Coste |
| --- | --- |
| **Google Cloud** y **Resend** | Casi todo dentro de la capa gratuita |
| **Neon** (base de datos) | 2 $ en todo el mes |
| **GitHub** | 4 $ al mes |
| Dominio | 6 € al año |

Lo de **Neon** es publicando y cambiando código constantemente, así que en un mes tranquilo debería ser menos.

## Qué haría distinto

No pondría los tests _end-to-end_ (los que prueban la web en un navegador) en **GitHub Actions**. En un repositorio privado los minutos tienen un límite, y esos tests se llevaban casi la mitad de los que gastábamos. Si te pasas, puede salir caro.

Ahora se ejecutan en mi ordenador antes de cada _push_, en unos 30 segundos, y otra vez antes de desplegar a producción. Sin esa segunda pasada no se puede fusionar.

## ¿Te sirve a ti?

Si publicas unas cuantas veces al día y quieres que la web sea rápida y barata, creo que compensa. Si necesitas que un cambio se vea al instante, o tienes contenido distinto para cada usuario, no lo hagas así: deja que **Next.js** genere las páginas en el servidor y te ahorras el doble _build_.

Y si estás pasando por un tratamiento, o conoces a alguien que lo esté, en [betaespera.es](https://betaespera.es) tienes las historias de gente que ya ha pasado por ahí. También puedes [compartir tu historia](https://betaespera.es/comparte-tu-historia).

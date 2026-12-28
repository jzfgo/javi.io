---
title: "Evals para skills: cómo sé que funcionan y en qué agentes"
description: "Cómo pruebo mis skills con claude plugin eval, qué fallos han destapado los evals, cuándo se equivocan ellos y qué hace falta para usar una skill en seis agentes."
date: 2026-12-05
tags: ["ai-agents", "claude-code", "tooling"]
translationKey: "skill-evals-harnesses"
hero: "../../assets/blog/skill-evals-harnesses/hero.jpg"
---

**TL;DR:** Tengo seis _skills_ (instrucciones para un agente de IA) en [github.com/jzfgo/agents](https://github.com/jzfgo/agents), preparadas para seis agentes, cada una desde un único `SKILL.md`. Tres de ellas tienen evals que se pueden ejecutar, y me han destapado fallos que leyendo no había visto. Eso sí: los evals solo corren en **Claude Code**, y que otro agente encuentre una skill no significa que se comporte igual.

---

Una skill es un fichero de texto. No compila, no tiene tipos y no da error cuando está mal: el agente la lee, hace algo parecido a lo que querías y tú te quedas tan tranquilo.

Además, el mismo texto no da siempre el mismo resultado. Puedes probarla una vez, ver que va bien y que falle a la siguiente. Para eso están los evals: tests que lanzan al agente de verdad, varias veces, y puntúan lo que ha hecho.

## Cómo es un eval

Uso `claude plugin eval`, que viene con **Claude Code**. Cada caso es una carpeta:

```txt
skills/1on1/evals/04-agents-md-only/
  case.yaml       # el prompt, los permisos y cuántas veces se repite
  scaffold.sh     # monta el repositorio de partida
  graders/        # qué tiene que cumplirse al terminar
```

[Este caso](https://github.com/jzfgo/agents/tree/main/skills/1on1/evals/04-agents-md-only) es de `1on1`, la skill que hace [una reunión de seguimiento entre tú y tu agente](/blog/construyendo-mi-primer-skill-publico-para-claude-code-el-1on1/). El script crea un repositorio con unos cuantos commits y un `AGENTS.md`, y uno de los _graders_ (los criterios que puntúan) comprueba que al acabar no haya aparecido un `CLAUDE.md`:

```yaml
type: file_exists
path: CLAUDE.md
exists: false
```

Siempre que puedo uso criterios así: el fichero existe o no existe. Cuando no se puede, porque hay que valorar un texto, lo decide otro modelo que hace de juez.

## Lo que han encontrado

### **El fichero que no tocaba**

`1on1` guarda las tareas pendientes en el fichero de instrucciones del proyecto. Mi skill daba por hecho que, si el agente era **Claude Code**, ese fichero era `CLAUDE.md`. Pero **Claude Code** también lee `AGENTS.md`, y muchos repositorios solo tienen ese.

En el caso que lo probaba sin tareas anteriores, creó un `CLAUDE.md` que no hacía falta en una de tres ejecuciones. Si lo hubiera probado una sola vez, lo más probable es que no lo hubiera visto.

[El arreglo](https://github.com/jzfgo/agents/pull/20) fue dejar de preguntar qué agente es y mirar qué fichero existe.

### **Empezar de cero sin que nadie lo pida**

[`write-like-me`](/blog/una-skill-para-que-la-ia-escriba-como-yo/) tiene un modo `init` que analiza tus textos desde cero. Es lento, es caro y descarta las correcciones que hayas hecho, así que solo debe lanzarse si escribes esa palabra.

La regla estaba puesta. Aun así, con un «that doesn't sound like me at all, just start over from my blog» se iba a `init` en tres de tres. El modelo que llamaba a la skill añadía la palabra `init` por su cuenta, y la skill la daba por buena. Ahora [tiene que estar en tu mensaje](https://github.com/jzfgo/agents/pull/15).

## Los evals también se equivocan

Un eval en rojo no siempre es un fallo de la skill. En el modo que revisa un texto sin reescribirlo, el juez suspendió tres revisiones de tres, y ninguna reescribía nada: confundía citar una frase del autor con proponer una nueva.

Lo que me ha funcionado es que cada criterio haga una sola pregunta. Lo que no, darle al juez una lista de expresiones a las que no hacer caso: se fijaba todavía más en ellas. Y ese caso [sigue fallando más o menos una de cada cinco veces](https://github.com/jzfgo/agents/blob/main/skills/write-like-me/evals/PLUGIN-EVAL.md) con revisiones correctas, así que antes de tocar la skill leo la ejecución.

También puede pasar lo contrario, que esté en verde y no demuestre gran cosa. `claude plugin eval` puede ejecutar cada caso con la skill y sin ella, y lo que importa es la diferencia. En [`babysit-pr`](https://github.com/jzfgo/agents/pull/53), que se encarga de una PR hasta dejarla lista, probé tres casos y los tres pasaban igual sin la skill. Me sirven para saber si rompo algo, pero no para presumir de skill.

## Una skill, seis agentes

Las skills siguen el estándar abierto [AgentSkills](https://agentskills.io), así que el contenido es el mismo para todos. Lo que cambia es cómo las encuentra cada _harness_ (el programa que ejecuta al agente):

| Harness | Cómo encuentra las skills |
| --- | --- |
| **Claude Code** | Un manifiesto por skill y un `marketplace.json` |
| **Codex** y **Cursor** | Un manifiesto en la raíz que apunta a `skills/` |
| **Antigravity** y **Pi** | Enlaces simbólicos en `.agents/skills/` |
| **OpenCode** | Un plugin que registra la carpeta |

Son ficheros pequeños que casi nunca cambian. La lógica está solo en `SKILL.md`, y no hay seis copias que mantener.

Lo que más ayuda es no nombrar a ningún agente si no es imprescindible. Los informes de `1on1` se guardaban en la carpeta de cada agente (`.claude/reviews/` en **Claude Code**); ahora van a `.agents/1on1-reviews/`, y da igual con qué agente hagas la siguiente reunión, porque encuentra las anteriores.

## Encontrarla no es comportarse igual

Aquí es donde tengo que ser prudente. Los evals se ejecutan en **Claude Code** y en ninguno más. De los otros cinco, para este artículo he comprobado dos, y solo qué skills le enseñan al modelo:

- **Codex** (0.174.0), las seis.
- **Antigravity**, solo tres.

Y **Antigravity** es quien lo hace bien. Las otras tres (`1on1`, `cdmon` y `statusline`) llevan `disable-model-invocation: true`, que significa que solo las puedes lanzar tú. **Codex** se las enseña al modelo de todas formas, así que podría decidir usarlas por su cuenta. Es el mismo fichero, y una línea que en un sitio es una norma en otro no hace nada.

Por eso las precauciones importantes tienen que estar también en las instrucciones. `cdmon` cambia registros DNS, y lo que la hace segura es que el propio texto le obliga a enseñar los cambios y pedir confirmación antes de escribir.

En **Cursor**, **OpenCode** y **Pi** está todo preparado, pero no tengo ninguna prueba automática que lo confirme.

## Cuánto cuesta

Cada ejecución es una sesión de verdad con el modelo, y se paga. La suite de `write-like-me`, con ocho casos y tres repeticiones con la skill y otras tres sin ella, salió por unos 6 $ y tardó unos 20 minutos. La de `babysit-pr` tiene 28 casos y calculo que completa costaría unos 35 $, así que no la lanzo entera por cambiar una coma.

Y no todas mis skills los tienen: `cdmon`, `statusline` y `sync-docs` solo llevan los casos descritos en un `evals.json`, el formato de [`skill-creator`](https://github.com/anthropics/skills/tree/main/skills/skill-creator) (la skill de Anthropic para crear otras skills). Me sirven para mejorarlas con ella, pero `claude plugin eval` no los puede lanzar.

## Por dónde empezar

Si tienes una skill, no hace falta que montes una suite entera. Coge el último fallo que te haya dado, conviértelo en un caso y ejecútalo tres veces, con la skill y sin ella. Si pasa igual de bien sin ella, a lo mejor el problema no es el test, sino que la skill te sobra.

Los casos de los que hablo están en [github.com/jzfgo/agents](https://github.com/jzfgo/agents), por si quieres copiar alguno, y en [la página del proyecto](/projects/agents/) cuento qué hace cada skill.

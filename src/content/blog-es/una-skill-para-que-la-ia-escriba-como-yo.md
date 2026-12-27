---
title: "Una skill para que la IA escriba como yo"
description: "No me gustaba cómo había redactado la IA los textos de mi web, así que hice write-like-me: una skill que aprende cómo escribes a partir de tus propios textos."
date: 2026-12-27
tags: ["ai-agents", "claude-code", "tooling"]
translationKey: "write-like-me"
hero: "../../assets/blog/write-like-me/hero.jpg"
---

**TL;DR:** `write-like-me` es una _skill_ (un conjunto de instrucciones para un agente de IA) que saca un perfil de cómo escribes a partir de tus propios textos, y lo usa para escribir, reescribir o revisar. Funciona en castellano y en inglés, y está en [github.com/jzfgo/agents](https://github.com/jzfgo/agents). Este artículo está escrito con ella.

---

En junio de 2026 rediseñé esta web y dejé que la IA redactara buena parte de los textos: fichas de proyecto, experiencia laboral, algún artículo... Y no me gusta cómo quedaron.

No estaban mal escritos, pero yo no hablo así. Sin ir más lejos, [el artículo sobre mi primera skill](/blog/construyendo-mi-primer-skill-publico-para-claude-code-el-1on1/) termina con esta frase:

> La reflexión periódica es útil; la reflexión persistente es esencial.

En mi vida he dicho algo parecido.

Y sonar raro no era lo peor. En la ficha de uno de mis trabajos, la IA me había puesto de director creativo en dos eventos sin que nadie se lo dijera, y tuve que [corregirlo](https://github.com/jzfgo/javi.io/commit/bdb3903068d25f71f6f00146155736e8252ba317).

## Pedirle que suene natural no sirve

Lo primero que se te ocurre es pedirle que suene más natural, o darle una lista de palabras prohibidas. Algo ayuda, pero el resultado es un texto que no suena a IA y tampoco suena a ti.

Además, las listas se equivocan. "Clave" es una de esas palabras que delatan a un modelo, pero yo la uso desde 2008. Si la prohíbo, el texto se parece menos a mí.

Así que le di la vuelta: en lugar de explicarle cómo no tiene que escribir, que lea cómo escribo yo.

## Cómo funciona

La primera vez ejecutas `/write-like-me init` y le das textos tuyos: artículos, correos, mensajes... Los analiza, te pregunta por lo que ha encontrado y te enseña muestras para que le digas cuáles suenan a ti. De ahí sale un perfil que se guarda en tu ordenador, fuera del repositorio, y que no se publica.

A partir de ahí puedes pedirle que escriba algo desde cero, que reescriba un texto o que lo revise sin tocarlo.

La estructura del análisis no es idea mía: viene de [sam-dumont/claude-skills](https://github.com/sam-dumont/claude-skills). Lo que he añadido sale, sobre todo, de los problemas que me fui encontrando.

### **Corregir sin empezar de cero**

Lo normal es que un modelo escriba soso, pero cuando intenta imitarme falla al revés: se pone literario. Estas son algunas de mis correcciones:

| Escribió | Yo diría |
| --- | --- |
| tardé lo suyo en verlo | tardé demasiado en darme cuenta |
| piezas de software preciosas | piezas de software muy buenas |
| criando polvo | cogiendo polvo |

Cuando algo no te suena, se lo dices y cambia solo esa regla. La corrección se guarda también como caso de prueba, para poder comprobar más adelante que no ha vuelto a las andadas.

### **Sonar como yo no es hablar por mí**

Durante el desarrollo, en una de las pruebas se inventó una cifra y una URL entera, y lo hizo sonando exactamente como yo. Eso es peor que un texto que canta a IA, porque no hay nada que te haga sospechar.

Por eso el perfil incluye un fichero aparte que no habla de estilo, sino de hechos: qué se puede afirmar sobre mí, qué hay que comprobar antes y qué no se puede decir. Si le falta una anécdota, tiene que pedírmela.

## Las rayas que nunca escribí

Mi perfil decía que me gustaba usar rayas (—) para los incisos. Tenía pruebas: salían en mis artículos de 2007 y 2008, mucho antes de **ChatGPT**.

El problema es que yo no las había puesto. Al comparar esos artículos con cuatro de los originales, que siguen en la **Wayback Machine**, no había ni una. Yo escribía los incisos -así-, con guiones. Fue **Claude** quien los cambió por rayas al [importar los artículos](https://github.com/jzfgo/javi.io/commit/b991218) a esta web, y no me di cuenta porque las palabras eran las mismas, erratas incluidas.

O sea, que la skill que hice para quitarme de encima la voz de la IA estaba aprendiendo de textos que la IA había tocado. Ahora comprueba la puntuación contra el original antes de dar por mío algo así.

## ¿Y cómo sabes que funciona?

Es la parte más difícil, porque "suena a mí" no es algo que se pueda medir sin más. Lo que mejor me ha funcionado es apartar algunos textos míos antes de empezar, sin que el análisis los vea, y comparar después. La primera vez me tumbó tres reglas que yo mismo había dado por buenas.

También hay tests automáticos, y también se equivocan. Uno de ellos premiaba a la skill por usar sus propios códigos internos al revisar un texto. En lo importante, que era la crítica, **Claude** sin la skill lo hacía igual de bien. Tuve que cambiar el test.

Y aun así, la última palabra la tengo yo, leyendo el resultado.

## Pruébala

La tienes en [github.com/jzfgo/agents](https://github.com/jzfgo/agents/tree/main/skills/write-like-me), con las instrucciones para instalarla en **Claude Code** y en otros agentes. Mi recomendación es que empieces por textos que escribieras antes de usar IA y, si han pasado por alguna migración, que busques los originales. El resto de mis skills están en [la página del proyecto AI Agent Skills](/projects/agents/).

A mí todavía me queda reescribir buena parte de esta web. Ya sé por qué artículo empezar.

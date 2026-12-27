---
title: "A Skill That Makes AI Write Like Me"
description: "I didn't like how AI had written the copy on my website, so I made write-like-me: a skill that learns how you write from your own texts."
date: 2026-12-27
tags: ["ai-agents", "claude-code", "tooling"]
translationKey: "write-like-me"
hero: "../../assets/blog/write-like-me/hero.jpg"
---

**TL;DR:** `write-like-me` is a skill (a set of instructions for an AI agent) that builds a profile of how you write from your own texts, and uses it to write, rewrite or review. It works in Spanish and English, and you can find it at [github.com/jzfgo/agents](https://github.com/jzfgo/agents). This post was written with it.

---

In June 2026 I redesigned this website and let AI write a good part of the copy: project pages, work experience, the odd blog post... And I don't like how it turned out.

It wasn't badly written, but I don't talk like that. For example, [the post about my first skill](/en/blog/building-my-first-public-claude-code-skill-the-1on1/) ends with this sentence:

> Periodic reflection is useful; persistent reflection is essential.

I have never said anything like that in my life.

And sounding odd wasn't the worst part. On the page for one of my old jobs, AI had made me creative director of two events without anyone telling it so, and I had to [fix it](https://github.com/jzfgo/javi.io/commit/bdb3903068d25f71f6f00146155736e8252ba317).

## Asking it to sound natural doesn't work

The first thing that comes to mind is asking it to sound more natural, or giving it a list of banned words. It helps a bit, but you end up with a text that doesn't sound like AI and doesn't sound like you either.

The lists also get things wrong. "Clave" (the Spanish for "key", as in "a key factor") is one of those words that give a model away, but I've been using it since 2008. If I ban it, the text sounds less like me.

So I turned it around: instead of telling it how not to write, I let it read how I write.

## How it works

The first time, you run `/write-like-me init` and give it things you've written: posts, emails, messages... It analyses them, asks you about what it found and shows you samples so you can say which ones sound like you. The result is a profile that stays on your computer, outside the repository, and is never published.

From then on you can ask it to write something from scratch, rewrite a text, or review it without touching it.

The structure of the analysis isn't my idea: it comes from [sam-dumont/claude-skills](https://github.com/sam-dumont/claude-skills). What I've added comes mostly from the problems I ran into.

### **Fixing it without starting over**

Models usually write bland text, but when it tries to imitate me it fails the other way: it gets literary. These are some of my corrections, in Spanish because that's the language I write in:

| It wrote | I'd say |
| --- | --- |
| tardé lo suyo en verlo ("it took me a fair while to see it") | tardé demasiado en darme cuenta ("it took me too long to notice") |
| piezas de software preciosas ("beautiful pieces of software") | piezas de software muy buenas ("very good pieces of software") |
| criando polvo ("breeding dust") | cogiendo polvo ("gathering dust") |

When something doesn't sound right, you tell it and it changes only that rule. The correction is also saved as a test case, so you can check later that it hasn't gone back to its old ways.

### **Sounding like me isn't speaking for me**

During development, one of the test runs made up a figure and an entire URL, and it did so sounding exactly like me. That's worse than a text that's obviously AI, because nothing in it makes you suspicious.

That's why the profile includes a separate file that isn't about style but about facts: what can be said about me, what has to be checked first and what can't be said at all. If it needs an anecdote it doesn't have, it has to ask me for it.

## The em dashes I never wrote

My profile said I liked using em dashes for asides. It had evidence: they were in my posts from 2007 and 2008, long before **ChatGPT**.

The problem is that I hadn't put them there. When those posts were compared with four of the originals, which are still on the **Wayback Machine**, there wasn't a single one. I wrote my asides -like this-, with hyphens. It was **Claude** that turned them into em dashes when [importing the posts](https://github.com/jzfgo/javi.io/commit/b991218) into this website, and I didn't notice because the words were the same, typos included.

So the skill I'd made to get rid of the AI voice was learning from texts that AI had touched. Now it checks the punctuation against the original before deciding that something like that is mine.

## And how do you know it works?

This is the hardest part, because "it sounds like me" isn't something you can simply measure. What has worked best for me is setting some of my texts aside before starting, without the analysis seeing them, and comparing afterwards. The first time, it knocked down three rules I had already approved myself.

There are automated tests too, and they also get things wrong. One of them rewarded the skill for using its own internal codes when reviewing a text. On what mattered, the critique itself, **Claude** did just as well without the skill. I had to change the test.

Even so, I have the last word, by reading the result.

## Try it

It's at [github.com/jzfgo/agents](https://github.com/jzfgo/agents/tree/main/skills/write-like-me), with instructions for installing it in **Claude Code** and other agents. My advice is to start with texts you wrote before using AI and, if they've been through a migration, to look for the originals. The rest of my skills are on [the AI Agent Skills project page](/en/projects/agents/).

I still have a good part of this website to rewrite. I already know which post I'm starting with.

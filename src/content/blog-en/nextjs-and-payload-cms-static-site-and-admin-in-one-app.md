---
title: "Next.js and Payload CMS: Static Site and Admin in One App"
description: "How Betaespera is built: a single Next.js app with Payload CMS that gets built twice, the problems we ran into and what it costs per month."
date: 2026-12-27
tags: ["nextjs", "payload-cms", "claude-code", "tooling"]
translationKey: "nextjs-payload-static-site"
hero: "../../assets/projects/betaespera/hero.webp"
---

**TL;DR:** [**Betaespera**](https://betaespera.es) is a single **Next.js** app with **Payload CMS** inside, and it gets built twice: once as a static site and once as an admin panel. The site is very fast and the panel shuts down when nobody's using it, so it costs very little to run. In exchange, every time something is published the site has to be generated again.

---

**Betaespera** is an archive of real assisted reproduction stories (in Spanish), told by the people who lived them. It was founded by Elena, my wife, because during her treatment she found plenty of information, but hardly anyone talking about what it's like from the inside. [She explains it](https://betaespera.es/quienes-somos) much better than I do.

The technical side was my job. The site had to take care of very sensitive data, show up in search engines and cost as little as possible. It launched in the first week of December and there are already 12 stories published.

The full architecture is on [the project page](/en/projects/betaespera/). Here I want to explain why we built it this way and what problems it gave us.

## Why Payload and not WordPress

**WordPress** is the most popular CMS in the world and, for that very reason, a very clear target for any attacker. With health stories involved, I preferred not to start there.

I considered others, but I have a lot of experience with **Payload** and it's versatile enough for everything we have in mind, which goes beyond a CMS: moderating comments, sending email notifications or deleting submissions when their time is up.

## One app, two builds

**Payload 3** is installed inside **Next.js**, so the site and the panel share code, types and components. But they don't need the same things:

- **The public site** is HTML files on **Firebase Hosting**. It reads the stories from the database when it's built, and never again.
- **The panel** needs a server. It runs on **Cloud Run**, which shuts it down when nobody's using it.

The problem is that **Next.js** doesn't let you exclude routes from a build. We solved it in a way that isn't very elegant: a script moves the folders that aren't needed out of the way, builds, and puts them back.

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

It's simplified, but that's the idea. And it failed inside **Docker**, because its file system won't let you rename a folder that comes from an earlier layer (the error is `EXDEV`). In that case you have to copy it and delete the original.

## Publishing without a server

When Elena publishes a story, **Payload** notifies **GitHub Actions**, which generates the site again and uploads it. Drafts trigger nothing.

There's a queue with at most one deploy running and one pending. If ten things are published in a row, you get two builds, and the last one has everything.

What we didn't see at first is that, when pushing code, the site and the panel were deployed at the same time. The site could read the database halfway through a migration. Now it waits for the panel to finish, and if the panel fails, the site isn't touched.

## The cookie banner that slowed down the home page

A static site should be fast without doing anything, but on mobile the home page took 4.9 seconds to show its largest element (the LCP). That element was the cookie banner, and 4.2 of those seconds went on waiting for **React** to start before painting it.

The fix was to include the banner in the HTML and hide it, before anything is painted, from anyone who had already chosen. After that we trimmed the font and moved the images to WebP, in several sizes. Today **Lighthouse** gives it 100 in all four categories.

## What gave me the most trouble

It was neither **Next.js** nor **Payload**.

### **DNS**

I have my domains at **cdmon**, a Spanish registrar. Its API doesn't treat records one by one, but in groups: if you have three TXT records on the same name and you edit one, you're left with only that one. And TXT records are where you verify the domain so you can send email.

I ended up making [a skill to manage them](https://github.com/jzfgo/agents/tree/main/skills/cdmon), which shows what's going to change and asks for confirmation before touching anything.

### **Email**

Not because of **Resend** itself, but because of everything we do with it: the newsletter with double opt-in, the comment notifications, the domain's inboxes that get forwarded to Gmail, the deletion of old messages... Each thing is simple on its own. Together they share quota, keys and contacts, also between staging and production.

One of the silliest failures came from there. We added a variable with two addresses separated by a comma, and the command that deploys to **Cloud Run** uses commas to separate variables. Staging didn't warn us because the variable didn't exist there. Luckily, it failed before changing anything.

## How we work

The design is Elena's, made with **Claude Design**. Tasks live in **Linear** and almost all of them go through **Claude**, one way or another.

I try to keep my projects from depending on a specific agent or model, but if I can choose, I use <a href="https://claude.ai/referral/0Fxl62bNYQ" rel="sponsored"><strong>Claude Code</strong></a> (that's my referral link). **Antigravity** is my second choice: it feels very similar to use, and the **Gemini** models have improved a lot with version 4.

I work from a MacBook Pro connected over SSH to my Linux desktop (**CachyOS**, btw), through **Tailscale**. For that I use **Rex**, Mitchell Hashimoto's terminal multiplexer, and I forget I'm working remotely. If you work like this, you may also be interested in [how I use Touch ID for sudo on Linux](/en/blog/sudo-on-linux-with-touch-id/).

## What it costs

I can't give an exact figure, because I share services with other projects, but it's more or less this:

| Service | Cost |
| --- | --- |
| **Google Cloud** and **Resend** | Almost everything within the free tier |
| **Neon** (database) | $2 for the whole month |
| **GitHub** | $4 a month |
| Domain | €6 a year |

The **Neon** figure is with constant publishing and code changes, so in a quiet month it should be less.

## What I'd do differently

I wouldn't put the end-to-end tests (the ones that try the site in a browser) on **GitHub Actions**. In a private repository the minutes are limited, and those tests took almost half of the ones we were using. If you go over, it can get expensive.

Now they run on my computer before every push, in about 30 seconds, and again before deploying to production. Without that second run, the release can't be merged.

## Is it right for you?

If you publish a few times a day and want the site to be fast and cheap, I think it's worth it. If you need a change to show up instantly, or you have different content for each user, don't do it this way: let **Next.js** generate the pages on the server and save yourself the double build.

And if you're going through treatment, or know someone who is, and you read Spanish, at [betaespera.es](https://betaespera.es) you'll find the stories of people who have already been there. You can also [share your story](https://betaespera.es/comparte-tu-historia).

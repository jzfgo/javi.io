---
title: "Google Analytics and Search Console in Claude, with MCP"
description: "How to connect Google Analytics and Google Search Console to Claude, Claude Code and other agents with MCP, what to use them for, and where the data misleads."
date: 2026-12-29
tags: ["ai-agents", "claude-code", "tooling", "seo"]
translationKey: "google-analytics-search-console-mcp"
hero: "../../assets/blog/google-analytics-search-console-mcp/hero.jpg"
---

**TL;DR:** **Google** has MCP servers for **Analytics** and **Search Console**, and you can connect them to **Claude** with your own OAuth client. You can use them to ask about your data, to schedule a weekly report and, from **Claude Code**, to check that data against your website's code. One warning: the **Search Console** one isn't official yet and **Google** has confirmed it will take it down, so enjoy it while it lasts.

---

To find out how a website is doing you have to open two dashboards, pick dates, set filters and remember what you saw last time. An agent can do all of that.

MCP (Model Context Protocol) is the standard that lets an AI agent use external tools. With these two servers I can ask "which posts show up on **Google** but don't get any clicks?" and the agent runs the queries.

## What's available

| Server | Address | What it does |
| --- | --- | --- |
| **Search Console** | `https://searchconsole.googleapis.com/mcp` | Lists your sites and queries clicks, impressions, CTR and position |
| **Analytics** (data) | `https://analyticsdata.googleapis.com/mcp/v1` | Standard and real-time reports |
| **Analytics** (admin) | `https://analyticsadmin.googleapis.com/mcp` | Lists accounts, properties and key events |

Every tool they offer today is declared read-only: the agent can query your data, but not change it.

### **Before you get attached**

John Mueller, from **Google**, said of the **Search Console** one that "it's not an official MCP server yet" and [has confirmed that it will be taken down](https://www.seroundtable.com/google-search-console-mcp-going-away-42854.html). For anything permanent he recommends the normal API. So its days are numbered. But it's free to connect and it only reads, so I'd squeeze everything I can out of it while it's still standing.

For **Analytics**, the documented option is a different one: [`analytics-mcp`](https://developers.google.com/analytics/devguides/MCP), a server also made by **Google** that you run on your own computer. If you depend on this data for work, start there. I'm using the hosted ones: there's nothing to install and, if they stop working one day, this website carries on as usual.

## Connecting them to Claude

The most tedious part is **Google Cloud**, but you only do it once:

1. Create a project in [Google Cloud](https://console.cloud.google.com/) and enable the **Google Search Console API** and the **Google Analytics Data API**. If you're going to use the admin server, enable the **Google Analytics Admin API** too.
2. Set up the OAuth consent screen as external and **publish it**. If you leave it in testing, [the authorization expires after 7 days](https://developers.google.com/identity/protocols/oauth2#expiration), which is a real nuisance for a weekly report.
3. Create an OAuth client of type web application, with `https://claude.ai/api/mcp/auth_callback` as the redirect URI.

Then, in **Claude**:

1. Go to [the connectors page](https://claude.ai/customize/connectors) and add a custom connector with the server's address.
2. Choose OAuth, say that you're using your own client, and paste the ID and the secret.
3. Sign in with the **Google** account that has access to your data. It may warn you that the app isn't verified: it's yours, the one you've just created.

Repeat these three steps for each server. On the free plan [you can only have one custom connector](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

One more detail: the **Analytics** data server can't list your properties. Give it the numeric ID, which is in the property settings (it isn't the one starting with `G-`), or connect the admin server as well.

### **In Claude Code**

If you sign in to **Claude Code** with your claude.ai account, [the connectors are already there](https://code.claude.com/docs/en/mcp#use-mcp-servers-from-claude-ai). Check with `/mcp`.

If not, you can add them by hand, with an OAuth client of type desktop app:

```bash
claude mcp add-json --scope user search-console \
  '{"type":"http","url":"https://searchconsole.googleapis.com/mcp","oauth":{"clientId":"YOUR_CLIENT_ID","scopes":"https://www.googleapis.com/auth/webmasters.readonly"}}' \
  --client-secret
```

### **In other agents**

MCP is an open standard, so you aren't tied to **Claude**. In **Codex**, for example:

```bash
codex mcp add search-console \
  --url https://searchconsole.googleapis.com/mcp \
  --oauth-client-id YOUR_CLIENT_ID \
  --oauth-client-secret YOUR_SECRET
codex mcp login search-console \
  --scopes https://www.googleapis.com/auth/webmasters.readonly
```

Bear in mind that this way the secret stays in your terminal history.

I use them as **Claude** connectors. These last two routes come from each tool's documentation and built-in help, and I haven't tested them end to end.

## The weekly report

This is the first thing I'm going to set up. **Claude** has [scheduled tasks](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork) on every paid plan; they run in the cloud and can use your connectors. You describe the task in a conversation, say how often it should run, and confirm it. When the **Search Console** server is taken down, that part of the report will stop working. This is my starting point:

```txt
Every Monday at 9:00, prepare a report on javi.io for me.

Search Console (sc-domain:javi.io):
- Compare the last 7 full days with the previous 7, and the last 28 with
  the previous 28. End the periods 3 days ago, because the data arrives
  late.
- Clicks, impressions, CTR and position: total, by page and by query.
- Pages going up, going down and showing up for the first time.

Analytics (properties/YOUR_ID), same periods:
- Users, sessions, acquisition channels and most viewed pages.

Start with what has changed, in five lines at most. Suggest a single action
for this week. If there's so little data that a change could be chance, say
so and don't make up an explanation.
```

The last sentence is the most important one. On a small website, going from two clicks to four is a 100% increase and means nothing, but a model will find an explanation for whatever you ask it to explain.

When you create the task, remove the connectors it doesn't need. Search queries and referring sites are text written by other people, and an agent that reads them with nobody watching shouldn't also be able to send emails in your name.

## Other uses

### **From the Claude app**

- **Finding what's about to work**: pages with lots of impressions and few clicks. If you're already on the first page and nobody clicks, changing the title may be enough.
- **Seeing whether you appear in Google's AI answers**: the server can filter for generative AI features only. You can break it down by page.
- **Deciding what to write about**: based on the queries people already find you with and that none of your posts answers well.
- **Combining it with other connectors**: have it leave the report in a document, or create a task in **Linear** when a page plummets.

### **From Claude Code or another harness**

This is where I see the most potential, because the agent has the data and the code too:

- **Improving titles and descriptions**: it finds the pages with the worst CTR, opens their files and proposes the change in a PR.
- **Watching over a migration**: after changing URLs, it compares the pages that used to get impressions with the current ones and checks for missing redirects.
- **Checking your analytics**: you add an event, trigger it in the browser, and the agent looks at the real-time report to see if it arrived.
- **Finding invisible pages**: it compares the sitemap with **Search Console** and lists the ones without a single impression.
- **Comparing languages**: on a bilingual website like this one, which posts work in one language and not in the other.

If one of them turns out to be useful, make it a skill and you won't have to explain it every time. I've already written about [how I test mine](/en/blog/evals-for-agent-skills-how-i-know-they-work-and-where/).

## Where the data misleads

The agent is good at running the queries, but the data has its quirks and it helps to explain them:

- **Queries don't add up.** If you ask for total clicks and impressions and then break them down by query, the sum falls short. It isn't a mistake: **Google** [hides infrequent queries](https://developers.google.com/search/blog/2022/10/performance-data-deep-dive) for privacy reasons. If your website is small, almost all of them are.
- **Analytics and Search Console won't match.** They measure different things and, on this website, **Analytics** only loads if you accept cookies.
- **What's missing.** The **Search Console** server doesn't inspect URLs or manage sitemaps. To find out why a page isn't indexed you have to go to the dashboard or the API.

## Where to start

Before scheduling anything, connect **Search Console** and ask it something you already know the answer to. Compare it with the dashboard. If it matches, ask for the pages with the most impressions and the fewest clicks, and fix one. You don't need a weekly report for that.

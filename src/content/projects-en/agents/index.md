---
title: "AI Agent Skills"
seoTitle: "AI Agent Skills for Claude Code, Codex and Cursor"
description: "Personal library of AI agent skills, built with evals and compatible with six harnesses from a single source: Claude Code, Codex, Cursor, Google Antigravity, OpenCode, and Pi."
date: 2026-05-30
type: "personal"
repoURL: "https://github.com/jzfgo/agents"
demoURL: "https://www.skills.sh/jzfgo/agents"
translationKey: "agents"
skills:
  - "AI Engineering"
  - "Agentic AI Development"
  - "Claude Code"
  - "Spec Driven Development"
  - "GitHub Actions"
  - "Bash"
---

My personal library of AI agent skills, following the open [AgentSkills](https://agentskills.io) standard. It started with a single skill and now has seven, ranging from reviewing how I work with my agent to managing DNS records. Each skill is written once and works across six different harnesses (the program that runs the agent): Claude Code, Codex, Cursor, Google Antigravity, OpenCode, and Pi.

## Skills

### [1on1](https://github.com/jzfgo/agents/blob/main/skills/1on1/SKILL.md)

A professional 1:1 between you and your agent. Before the first question, the agent prepares silently: it reads `git log`, checks the state of the repo, and goes over past 1:1s. Then it runs the interview one question at a time, reflects honestly on its own work (it isn't there to agree with you), and saves the action items to whichever instructions file the project already has, `AGENTS.md` or `CLAUDE.md`, without creating the other one. Each one has to be a specific action you can check by opening a file, so the next session knows whether it's done. The report goes to `.agents/1on1-reviews/`, so 1:1s run from different agents build a single history. I explain how I built it in [the post about 1on1](/en/blog/building-my-first-public-claude-code-skill-the-1on1/).

### [write-like-me](https://github.com/jzfgo/agents/blob/main/skills/write-like-me/SKILL.md)

Writes, rewrites, and reviews text in your own voice. The `init` mode builds a profile from a corpus of your own writing, and `update` fixes one specific rule when something doesn't sound like you, without rebuilding the whole profile. Every fix is added to a re-runnable regression suite, so what was fixed stays fixed. The profile lives outside the repo and is never published; you can also attach it to the conversation or keep it in a Claude project. Spanish and English are equally supported. By the way, this page was written with this very skill. The problems I ran into are in [the post about write-like-me](/en/blog/a-skill-that-makes-ai-write-like-me/).

### [cdmon](https://github.com/jzfgo/agents/blob/main/skills/cdmon/SKILL.md)

Manages domains and DNS records hosted at cdmon through its API: it lists domains and their records, and adds, changes, or deletes A, CNAME, and TXT records. Before every write it shows a diff and asks for explicit confirmation, and afterwards it checks propagation with `dig`. AAAA and MX are out of scope because the API can't write them.

### [babysit-pr](https://github.com/jzfgo/agents/blob/main/skills/babysit-pr/SKILL.md)

Takes ownership of a GitHub PR until it's ready to merge. It triages review comments, fixes the real issues with commits, answers false positives with evidence, and fixes CI when it goes red. Then it asks `@claude` (the Claude Code GitHub Action) for a re-review and loops until the review of the latest commit comes back clean. If the repo doesn't have that Action, it offers to open a separate PR that adds it. It never merges.

### [sync-docs](https://github.com/jzfgo/agents/blob/main/skills/sync-docs/SKILL.md)

Audits a repo's documentation against its code: agent instructions files (`AGENTS.md`, `CLAUDE.md`, and nested ones), README, and `docs/`. It checks every verifiable claim at its source of truth, instead of refreshing the docs from memory, and delivers a report with every drifted claim and its evidence. Once the report is approved, it fixes them on a branch, and it asks separately before pushing or opening a PR. Generated files (such as `CHANGELOG.md`) are left alone.

### [statusline](https://github.com/jzfgo/agents/blob/main/skills/statusline/SKILL.md)

Installs or updates a two-line statusline for Claude Code and Antigravity CLI, and its closest native single-row equivalent for Codex CLI. It shows the host, the zmx session, the repo, worktree and branch, the model and its effort level, 5-hour and 7-day usage with a countdown to each reset, and context window usage. On Claude Code and Antigravity CLI you can add a third line with your GitHub Actions quota. Before writing anything it shows a plan and asks for permission, and it never overwrites another statusline without consent.

### [panopticon](https://github.com/jzfgo/agents/blob/main/skills/panopticon/SKILL.md)

Audits a repo's quality checks and decides, tool by tool, which ones are worth having. It looks at the checks that already run, measures what they miss (dead code, duplication, dependencies, complexity, or mutation testing, which introduces bugs on purpose to see whether the tests notice), and gives a verdict with evidence: adopt, use only in audits, or discard. A green result doesn't count until it has confirmed that the tool really analysed the code.

The audit installs nothing. That's what the other three modes are for: `install` adds what it recommended, `report` lists what got worse since the last audit, and `init` sets up a new project. `install` and `init` show a plan first, and afterwards they prove that each check fails when it should.

## Eval-driven development

Every skill ships with two kinds of cases:

- **Functional**: what the skill must do for a given input.
- **Trigger** (`trigger_eval.json`): when the skill should fire and, above all, when it shouldn't.

A skill's `description` is what the agent reads to decide whether to invoke it, so it has to be precise and also name what the skill doesn't cover; that's where the negative cases come from.

The functional cases for `1on1`, `write-like-me`, `babysit-pr`, and `panopticon` run with `claude plugin eval`, which launches the real agent and scores the result with several graders (criteria checked by a script or a judge model). The ones for `cdmon`, `sync-docs`, and `statusline` are described in an `evals.json`, the format used by `skill-creator` (Anthropic's skill for creating other skills), and can't be launched with that command. That said, `claude plugin eval` only tests the skills in Claude Code, so it doesn't tell you how they behave in the other harnesses. There's more detail in [the post about evals](/en/blog/evals-for-agent-skills-how-i-know-they-work-and-where/).

## Multi-harness architecture

Each harness discovers plugins in its own way. Claude Code uses one manifest per skill plus a `marketplace.json`; Codex and Cursor, a root manifest pointing at `skills/`; Antigravity and Pi, symlinks in `.agents/skills/`; and OpenCode, an entry in `opencode.json`. That's why each skill's logic lives in a single `SKILL.md`, and the manifests are just adapters.

Whatever the skills produce (reports, per-repo configuration) goes into `.agents/`, never into an agent-specific directory such as `.claude/`, because the next run may come from a different agent.

## Credits

`write-like-me` takes its three-pass structure, analysis dimensions, and review taxonomies from [sam-dumont/claude-skills](https://github.com/sam-dumont/claude-skills) (MIT). The [NOTICE](https://github.com/jzfgo/agents/blob/main/NOTICE) details what is derived and what is original.

---
title: "Evals for agent skills: how I know they work, and where"
description: "How I test my skills with claude plugin eval, the bugs the evals found, when the evals themselves are wrong, and what it takes to use one skill in six agents."
date: 2026-12-05
tags: ["ai-agents", "claude-code", "tooling"]
translationKey: "skill-evals-harnesses"
hero: "../../assets/blog/skill-evals-harnesses/hero.jpg"
---

**TL;DR:** I have six skills (instructions for an AI agent) at [github.com/jzfgo/agents](https://github.com/jzfgo/agents), set up for six agents from a single `SKILL.md` each. Three of them have evals you can run, and those have found bugs I hadn't seen by reading. That said, the evals only run in **Claude Code**, and another agent finding a skill doesn't mean it behaves the same way.

---

A skill is a text file. It doesn't compile, it has no types and it doesn't throw an error when it's wrong: the agent reads it, does something close to what you wanted, and you carry on none the wiser.

The same text doesn't always give the same result either. You can try it once, see it work, and have it fail the next time. That's what evals are for: tests that launch the real agent, several times, and score what it did.

## What an eval looks like

I use `claude plugin eval`, which comes with **Claude Code**. Each case is a folder:

```txt
skills/1on1/evals/04-agents-md-only/
  case.yaml       # the prompt, the permissions and how many times it runs
  scaffold.sh     # builds the starting repository
  graders/        # what has to be true at the end
```

[This case](https://github.com/jzfgo/agents/tree/main/skills/1on1/evals/04-agents-md-only) belongs to `1on1`, the skill that runs [a check-in meeting between you and your agent](/en/blog/building-my-first-public-claude-code-skill-the-1on1/). The script creates a repository with a few commits and an `AGENTS.md`, and one of the graders (the criteria that give the score) checks that no `CLAUDE.md` has appeared by the end:

```yaml
type: file_exists
path: CLAUDE.md
exists: false
```

I use criteria like this whenever I can: the file is there or it isn't. When that's not possible, because a text has to be assessed, another model acts as the judge.

## What they found

### **The wrong file**

`1on1` saves the open action items in the project's instructions file. My skill assumed that if the agent was **Claude Code**, that file was `CLAUDE.md`. But **Claude Code** reads `AGENTS.md` too, and many repositories only have that one.

In the case that tested this with no earlier action items, it created an unnecessary `CLAUDE.md` in one run out of three. If I had tried it only once, I'd most likely have missed it.

[The fix](https://github.com/jzfgo/agents/pull/20) was to stop asking which agent it is and look at which file exists.

### **Starting over when nobody asked**

[`write-like-me`](/en/blog/a-skill-that-makes-ai-write-like-me/) has an `init` mode that analyses your texts from scratch. It's slow, it's expensive and it discards any corrections you've made, so it should only run if you type that word.

The rule was there. Even so, "that doesn't sound like me at all, just start over from my blog" went to `init` three times out of three. The model calling the skill added the word `init` on its own, and the skill accepted it. Now [it has to be in your message](https://github.com/jzfgo/agents/pull/15).

## Evals get things wrong too

A red eval isn't always a bug in the skill. In the mode that reviews a text without rewriting it, the judge failed three reviews out of three, and none of them rewrote anything: it was confusing quoting one of the author's sentences with proposing a new one.

What has worked for me is having each criterion ask a single question. What hasn't is giving the judge a list of expressions to ignore: it paid even more attention to them. And that case [still fails about one time in five](https://github.com/jzfgo/agents/blob/main/skills/write-like-me/evals/PLUGIN-EVAL.md) on correct reviews, so I read the run before touching the skill.

The opposite can happen too: it's green and doesn't prove much. `claude plugin eval` can run each case with and without the skill, and the difference is what matters. For [`babysit-pr`](https://github.com/jzfgo/agents/pull/53), which looks after a PR until it's ready to merge, I tried three cases and all three passed without the skill as well. They tell me if I break something, but they're nothing to brag about.

## One skill, six agents

The skills follow the [AgentSkills](https://agentskills.io) open standard, so the content is the same for everyone. What changes is how each harness (the program that runs the agent) finds them:

| Harness | How it finds the skills |
| --- | --- |
| **Claude Code** | One manifest per skill and a `marketplace.json` |
| **Codex** and **Cursor** | A manifest at the root that points to `skills/` |
| **Antigravity** and **Pi** | Symlinks in `.agents/skills/` |
| **OpenCode** | A plugin that registers the folder |

They're small files that hardly ever change. The logic lives only in `SKILL.md`, so there aren't six copies to maintain.

What helps most is not naming any agent unless you have to. `1on1` used to save its reports in each agent's own folder (`.claude/reviews/` in **Claude Code**); now they go to `.agents/1on1-reviews/`, and it doesn't matter which agent you use for the next meeting, because it finds the previous ones.

## Finding it isn't behaving the same

This is where I have to be careful. The evals run in **Claude Code** and nowhere else. Of the other five, I checked two for this post, and only which skills they show the model:

- **Codex** (0.174.0): all six.
- **Antigravity**: only three.

And **Antigravity** is the one getting it right. The other three (`1on1`, `cdmon` and `statusline`) have `disable-model-invocation: true`, which means only you can launch them. **Codex** shows them to the model anyway, so it could decide to use them on its own. It's the same file, and a line that is a rule in one place does nothing in another.

That's why the important precautions have to be in the instructions as well. `cdmon` changes DNS records, and what makes it safe is that the text itself requires it to show the changes and ask for confirmation before writing.

For **Cursor**, **OpenCode** and **Pi** everything is set up, but I have no automated test that confirms it.

## What it costs

Each run is a real session with the model, and you pay for it. The `write-like-me` suite, with eight cases run three times with the skill and three without, came to about $6 and took around 20 minutes. The `babysit-pr` one has 28 cases and I estimate a full run would cost about $35, so I don't launch it all because I changed a comma.

And not all my skills have them: `cdmon`, `statusline` and `sync-docs` only have cases described in an `evals.json`, the format used by [`skill-creator`](https://github.com/anthropics/skills/tree/main/skills/skill-creator) (Anthropic's skill for creating other skills). They're useful for improving the skills with it, but `claude plugin eval` can't launch them.

## Where to start

If you have a skill, you don't need to build a whole suite. Take the last failure it gave you, turn it into a case and run it three times, with the skill and without it. If it does just as well without it, maybe the problem isn't the test; maybe you don't need the skill.

The cases I mention are at [github.com/jzfgo/agents](https://github.com/jzfgo/agents), in case you want to copy one, and [the project page](/en/projects/agents/) explains what each skill does.

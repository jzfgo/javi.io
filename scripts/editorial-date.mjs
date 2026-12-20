// scripts/editorial-date.mjs
// Derives a blog post's `updatedDate` from git history (JAV-394).
//
// Only *editorial* commits count: those whose subject starts with `content:` or
// `content(scope):`, committed on/after EDITORIAL_CUTOFF. Technical or migration
// commits (Astro migration, images, i18n, a11y...) never mark an old post as updated.
// The commit that adds a post and same-day edits never count as updates.
// A frontmatter `updatedDate` always wins as a manual override.
// Needs full git history (`fetch-depth: 0` in CI/deploy). Without git it yields
// `undefined`. A shallow clone is detected and also yields `undefined` (with a
// warning): its boundary commit looks like a root commit that adds every file, so
// a `content:` HEAD would otherwise mark every post as updated.
import { execFileSync } from "node:child_process";

// Day JAV-389 (updatedDate support) shipped. Earlier history is never editorial.
export const EDITORIAL_CUTOFF = "2026-12-20T00:00:00Z";

const EDITORIAL_SUBJECT = /^content(\([^)]*\))?!?:/i;

/** Pure: latest editorial commit date (ISO string) from `git log --format=%cI%x09%s` output. */
export function latestEditorialDate(logOutput, cutoff = EDITORIAL_CUTOFF) {
  const cutoffMs = Date.parse(cutoff);
  let latest;
  for (const line of String(logOutput).split("\n")) {
    const tab = line.indexOf("\t");
    if (tab === -1) continue;
    const ms = Date.parse(line.slice(0, tab));
    const subject = line.slice(tab + 1).trim();
    if (Number.isNaN(ms) || ms < cutoffMs || !EDITORIAL_SUBJECT.test(subject)) continue;
    if (latest === undefined || ms > latest) latest = ms;
  }
  return latest === undefined ? undefined : new Date(latest).toISOString();
}

const cache = new Map();
let shallow;

function isShallowRepo() {
  if (shallow === undefined) {
    try {
      shallow =
        execFileSync("git", ["rev-parse", "--is-shallow-repository"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim() === "true";
    } catch {
      shallow = false; // no git: readGitLog throws and yields undefined anyway
    }
    if (shallow) {
      console.warn("[editorial-date] shallow git clone detected; skipping derived updatedDate (use fetch-depth: 0).");
    }
  }
  return shallow;
}

/** Latest editorial commit date for `file`, or `undefined` (no git, shallow clone, no match). */
export function getGitUpdatedDate(file, { cutoff = EDITORIAL_CUTOFF, readLog = readGitLog } = {}) {
  const compute = () => {
    try {
      return latestEditorialDate(readLog(file), cutoff);
    } catch {
      return undefined;
    }
  };
  // Only real git reads are memoized; injected readers (tests) always recompute.
  if (readLog !== readGitLog) return compute();
  const key = `${file}|${cutoff}`;
  if (!cache.has(key)) cache.set(key, compute());
  return cache.get(key);
}

function readGitLog(file) {
  if (isShallowRepo()) return "";
  // --diff-filter=M: the commit that *adds* a post is its publication, not an update.
  return execFileSync("git", ["log", "--diff-filter=M", "--format=%cI%x09%s", "--", file], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

/**
 * Returns `data` with `updatedDate` filled from git when the frontmatter has none
 * and the editorial date falls on a later calendar day (UTC) than `date`. Never mutates `data`.
 */
export function withGitUpdatedDate(data, file, options) {
  if (!data || data.updatedDate || !file) return data;
  const iso = getGitUpdatedDate(file, options);
  if (!iso) return data;
  const published = data.date instanceof Date ? data.date : new Date(data.date);
  // Compare calendar days (UTC): frontmatter dates are midnight UTC, commits carry a
  // time of day, so a same-day edit must not count as an update.
  if (!Number.isNaN(published.valueOf()) && iso.slice(0, 10) <= published.toISOString().slice(0, 10)) return data;
  return { ...data, updatedDate: new Date(iso) };
}

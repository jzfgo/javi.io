// scripts/sitemap-meta.mjs
import matter from "gray-matter";
import { withGitUpdatedDate } from "./editorial-date.mjs";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

function walkContent(dir, results = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walkContent(full, results);
    } else if (entry.endsWith(".md") || entry.endsWith(".mdx")) {
      results.push(full);
    }
  }
  return results;
}

function parseEditorialDate(raw) {
  if (!raw) return undefined;
  const parsed = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(parsed.valueOf()) ? undefined : parsed.toISOString();
}

export function resolveBlogLastmod(data) {
  return parseEditorialDate(data?.updatedDate) ?? parseEditorialDate(data?.date);
}

export function resolveProjectLastmod(data) {
  return parseEditorialDate(data?.date);
}

// Keep in sync with idToSlug (src/lib/utils.ts) and readPublishedCollection (scripts/test-seo.mjs).
// Assumes filenames are already lowercase kebab-case: pages use post.id, which Astro's loader slugifies.
function fileToSlug(baseDir, file) {
  const rel = relative(baseDir, file).replace(/\\/g, "/");
  return rel.replace(/(?:^|\/)index\.(md|mdx)$/, "").replace(/\.(md|mdx)$/, "") || "index";
}

export function getPublishedSlugs(collectionDir, contentRoot = "src/content") {
  const baseDir = join(contentRoot, collectionDir);
  return walkContent(baseDir)
    .filter((file) => !matter(readFileSync(file, "utf8")).data.draft)
    .map((file) => fileToSlug(baseDir, file));
}

export function getSitemapLastmodMap(siteOrigin = "https://javi.io", contentRoot = "src/content") {
  const base = `${siteOrigin.replace(/\/$/, "")}/`;
  const map = new Map();
  const sources = [
    // gitUpdated: derive updatedDate from editorial commits (JAV-394); keep in sync with readPublishedCollection (scripts/test-seo.mjs).
    ["blog-es", "/blog/", resolveBlogLastmod, true],
    ["blog-en", "/en/blog/", resolveBlogLastmod, true],
    ["projects-es", "/projects/", resolveProjectLastmod, false],
    ["projects-en", "/en/projects/", resolveProjectLastmod, false],
  ];

  for (const [collectionDir, prefix, resolveLastmod, gitUpdated] of sources) {
    const baseDir = join(contentRoot, collectionDir);
    for (const file of walkContent(baseDir)) {
      const { data } = matter(readFileSync(file, "utf8"));
      if (data.draft) continue;
      const slug = fileToSlug(baseDir, file);
      const lastmod = resolveLastmod(gitUpdated ? withGitUpdatedDate(data, file) : data);
      if (lastmod) {
        map.set(new URL(`${prefix}${slug}/`, base).href, lastmod);
      }
    }
  }

  return map;
}

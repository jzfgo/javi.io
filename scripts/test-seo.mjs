// scripts/test-seo.mjs
//
// Regression test for structured data (JSON-LD), Open Graph, Twitter Cards,
// and 404 meta invariants introduced in JAV-384:
// - Non-404 pages emit canonical, hreflang (es/en/x-default), og:site_name, og:locale,
//   og:locale:alternate, og:url === canonical, valid og:image in dist/, and name="twitter:*"
//   with zero property="twitter:*" tags
// - Homepages (/ and /en/) emit Person (sameAs from SOCIALS) and WebSite JSON-LD
// - Homepages highlight the same featured post in both languages, without repeating it
// - Blog posts emit og:type="article", article:published_time, and BlogPosting JSON-LD
// - Projects emit SoftwareSourceCode (when repoURL exists) or CreativeWork JSON-LD
// - 404.html emits noindex and omits canonical/hreflang
// - Legacy /es/blog/* URLs redirect to /blog/* and /es/rss.xml serves the Spanish feed
// - robots.txt allows search bots and selected AI training bots, blocks the rest, and keeps CV files out (JAV-517)
// - sitemap emits editorial lastmod for blog posts and projects only, never on static pages (JAV-388)
//
// Runs against the built site, so run `pnpm build` first.
//   node scripts/test-seo.mjs
import { chromium } from "playwright";
import matter from "gray-matter";
import sharp from "sharp";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import assert from "node:assert/strict";
import { withGitUpdatedDate, latestEditorialDate, getGitUpdatedDate } from "./editorial-date.mjs";
import { resolveBlogLastmod, resolveProjectLastmod } from "./sitemap-meta.mjs";
import { getRelated } from "../src/lib/related.ts";

const DIST_DIR = "dist";
const SITE_ORIGIN = "https://javi.io";
const SITE_NAME = "Javier Zapata";
const SITE_TAGLINE = "Hic sunt dracones";
const AUTHOR_NAME = "Javier Zapata";
const EXPECTED_SOCIALS = [
  "https://www.linkedin.com/in/jzfgo",
  "https://github.com/jzfgo",
  "https://twitter.com/jzfgo",
  "https://instagram.com/jzfgo",
];
const TWITTER_TAGS = [
  "twitter:card",
  "twitter:url",
  "twitter:title",
  "twitter:description",
  "twitter:image",
];

if (!existsSync("dist/index.html")) {
  console.error("Error: dist/ not found. Did you run pnpm build first?");
  process.exit(1);
}

// Minimal robots.txt reader (RFC 9309): a bot obeys only the groups naming it, or else `*`;
// the longest matching path wins, and Allow wins ties. Only the `$` wildcard is supported.
function parseRobots(text) {
  const groups = [];
  let group = null;
  for (const rawLine of text.split("\n")) {
    const line = rawLine.replace(/#.*/, "").trim();
    const separator = line.indexOf(":");
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (key === "user-agent") {
      if (!group || group.closed) {
        group = { agents: [], rules: [], signal: null, closed: false };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if (group && key !== "sitemap") {
      group.closed = true;
      if (key === "content-signal") group.signal = value;
      if ((key === "allow" || key === "disallow") && value) {
        assert.ok(!value.includes("*"), `robots.txt: unsupported wildcard in "${line}"`);
        group.rules.push({ allow: key === "allow", path: value });
      }
    }
  }
  const groupsFor = (bot) => {
    const named = groups.filter(({ agents }) => agents.includes(bot.toLowerCase()));
    return named.length > 0 ? named : groups.filter(({ agents }) => agents.includes("*"));
  };
  return {
    signals: (bot) => groupsFor(bot).map(({ signal }) => signal),
    canFetch(bot, path) {
      const [winner] = groupsFor(bot)
        .flatMap(({ rules }) => rules)
        .filter((rule) => rule.path.endsWith("$") ? path === rule.path.slice(0, -1) : path.startsWith(rule.path))
        .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
      return winner?.allow ?? true;
    },
  };
}

function walkHtml(dir, results = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walkHtml(full, results);
    } else if (entry.endsWith(".html")) {
      results.push(full);
    }
  }
  return results;
}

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

// Keep in sync with idToSlug (src/lib/utils.ts) and scripts/sitemap-meta.mjs.
function readPublishedCollection(collectionDir) {
  const baseDir = join("src/content", collectionDir);
  const entries = new Map();
  for (const file of walkContent(baseDir)) {
    const rel = relative(baseDir, file).replace(/\\/g, "/");
    const slug = rel.replace(/(?:^|\/)index\.(md|mdx)$/, "").replace(/\.(md|mdx)$/, "") || "index";
    const { data } = matter(readFileSync(file, "utf8"));
    if (data.draft) continue;
    entries.set(slug, collectionDir.startsWith("blog-") ? withGitUpdatedDate(data, file) : data);
  }
  return entries;
}

function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed) && new Date(parsed).toISOString() === value;
}

function assertDistAssetExists(imageUrl, label) {
  assert.ok(
    typeof imageUrl === "string" && imageUrl.startsWith(`${SITE_ORIGIN}/`),
    `${label}: expected image URL starting with ${SITE_ORIGIN}/, got ${imageUrl}`
  );
  const pathname = decodeURIComponent(new URL(imageUrl).pathname).replace(/^\/+/, "");
  const assetPath = join(DIST_DIR, pathname);
  assert.ok(existsSync(assetPath), `${label}: image asset missing in dist/: ${assetPath} (from ${imageUrl})`);
}

// Compares the built icon with its source file, not with other pages: they all share getEntryIcon
// (src/lib/icons.ts), so they would agree on a wrong icon. SVGs are copied as is; raster icons are
// re-encoded, so their pixels are compared with a tolerance for lossy compression.
const ICON_MAX_MEAN_DIFF = 12;
const iconPixels = (file) => sharp(file).resize(64, 64, { fit: "cover" }).flatten({ background: "#fff" }).toColourspace("srgb").raw().toBuffer();
const iconDiffs = new Map();

function iconDiff(built, source) {
  const key = `${built}|${source}`;
  if (!iconDiffs.has(key)) {
    iconDiffs.set(key, Promise.all([iconPixels(built), iconPixels(source)]).then(([a, b]) =>
      a.length === b.length ? a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length : Infinity
    ));
  }
  return iconDiffs.get(key);
}

async function isIconFrom(src, iconDir) {
  const built = join(DIST_DIR, src);
  const name = existsSync(iconDir) && readdirSync(iconDir).find((file) => file.startsWith("icon."));
  if (!name || !existsSync(built)) return false;
  const source = join(iconDir, name);
  if (built.endsWith(".svg") || source.endsWith(".svg")) return readFileSync(built).equals(readFileSync(source));
  return (await iconDiff(built, source)) <= ICON_MAX_MEAN_DIFF;
}

function assertTwitterMeta(meta, label, expectedUrl, expectedImage) {
  assert.equal(
    meta.twitterPropertyTags.length,
    0,
    `${label}: unexpected property="twitter:*" tags: ${meta.twitterPropertyTags.join(", ")}`
  );
  for (const name of TWITTER_TAGS) {
    assert.ok(
      meta.twitterByName[name],
      `${label}: missing <meta name="${name}">`
    );
  }
  if (expectedUrl) {
    assert.equal(meta.twitterByName["twitter:url"], expectedUrl, `${label}: twitter:url mismatch`);
  }
  if (expectedImage) {
    assert.equal(meta.twitterByName["twitter:image"], expectedImage, `${label}: twitter:image mismatch`);
  }
}

let failures = 0;
async function step(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures++;
    console.log(`  ✗ ${name}\n    ${err.message.split("\n").join("\n    ")}`);
  }
}

let browser;
try {
  browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || undefined,
    executablePath: process.env.PW_EXECUTABLE_PATH || undefined,
  });

  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  const htmlFiles = walkHtml(DIST_DIR).sort();
  const records = [];

  for (const file of htmlFiles) {
    const rel = relative(DIST_DIR, file).replace(/\\/g, "/");
    if (rel === "cv/index.html" || rel === "en/cv/index.html") {
      continue;
    }
    const html = readFileSync(file, "utf8");
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    const data = await page.evaluate(() => {
      const isRedirect = Boolean(document.querySelector("meta[http-equiv=\"refresh\"]"));
      const canonical = document.querySelector("link[rel=\"canonical\"]")?.getAttribute("href") ?? null;
      const robots = document.querySelector("meta[name=\"robots\"]")?.getAttribute("content") ?? null;
      const hreflangs = Object.fromEntries(
        Array.from(document.querySelectorAll("link[rel=\"alternate\"][hreflang]")).map((el) => [
          el.getAttribute("hreflang"),
          el.getAttribute("href"),
        ])
      );
      const og = Object.fromEntries(
        Array.from(document.querySelectorAll("meta[property^=\"og:\"], meta[property^=\"article:\"]")).map((el) => [
          el.getAttribute("property"),
          el.getAttribute("content"),
        ])
      );
      const twitterByName = Object.fromEntries(
        Array.from(document.querySelectorAll("meta[name^=\"twitter:\"]")).map((el) => [
          el.getAttribute("name"),
          el.getAttribute("content"),
        ])
      );
      const twitterPropertyTags = Array.from(document.querySelectorAll("meta[property^=\"twitter:\"]")).map((el) =>
        el.getAttribute("property")
      );
      const jsonLdRaw = Array.from(document.querySelectorAll("script[type=\"application/ld+json\"]")).map(
        (el) => el.textContent ?? ""
      );
      const title = document.title;
      const h1 = document.querySelector("h1")?.textContent?.trim() ?? "";
      const byline = document.querySelector("main a[rel=\"author\"]");
      const author = byline && { text: byline.textContent?.trim(), href: byline.getAttribute("href") };
      const related = Array.from(document.querySelectorAll("[data-related] a")).map((el) => ({
        href: el.getAttribute("href"),
        icons: Array.from(el.querySelectorAll("img[data-icon-image]")).map((img) => img.getAttribute("src")),
      }));
      return { title, h1, author, related, isRedirect, canonical, robots, hreflangs, og, twitterByName, twitterPropertyTags, jsonLdRaw };
    });

    if (data.isRedirect) continue;

    const jsonLd = data.jsonLdRaw.map((raw, idx) => {
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        throw new Error(`${rel}: invalid JSON-LD in block #${idx}: ${err.message}`, { cause: err });
      }
      assert.equal(parsed["@context"], "https://schema.org", `${rel}: JSON-LD block #${idx} missing @context`);
      assert.ok(typeof parsed["@type"] === "string" && parsed["@type"].length > 0, `${rel}: JSON-LD block #${idx} missing @type`);
      return parsed;
    });

    records.push({ rel, ...data, jsonLd });
  }

  const non404 = records.filter((r) => r.rel !== "404.html");
  const notFound = records.find((r) => r.rel === "404.html");

  await step("all non-404 pages have canonical, hreflang, Open Graph, Twitter name=* tags, and valid JSON-LD", async () => {
    assert.ok(non404.length > 0, "Expected at least one non-404 page in dist/");
    for (const r of non404) {
      const isEn = r.rel.startsWith("en/");
      assert.ok(r.canonical?.startsWith(`${SITE_ORIGIN}/`), `${r.rel}: bad canonical ${r.canonical}`);
      for (const lang of ["es", "en", "x-default"]) {
        assert.ok(
          r.hreflangs[lang]?.startsWith(`${SITE_ORIGIN}/`),
          `${r.rel}: missing or invalid hreflang="${lang}": ${r.hreflangs[lang]}`
        );
      }
      assert.equal(r.og["og:site_name"], SITE_NAME, `${r.rel}: og:site_name mismatch`);
      assert.equal(r.og["og:locale"], isEn ? "en_US" : "es_ES", `${r.rel}: og:locale mismatch`);
      assert.equal(r.og["og:locale:alternate"], isEn ? "es_ES" : "en_US", `${r.rel}: og:locale:alternate mismatch`);
      assert.equal(r.og["og:url"], r.canonical, `${r.rel}: og:url must match canonical`);
      assert.ok(r.og["og:title"]?.trim(), `${r.rel}: empty og:title`);
      assert.ok(r.og["og:description"]?.trim(), `${r.rel}: empty og:description`);
      assertDistAssetExists(r.og["og:image"], `${r.rel} (og:image)`);
      assertTwitterMeta(r, r.rel, r.canonical, r.og["og:image"]);
    }
  });

  await step("homepages (/ and /en/) emit Person and WebSite JSON-LD", async () => {
    for (const [rel, locale] of [["index.html", "es"], ["en/index.html", "en"]]) {
      const r = records.find((rec) => rec.rel === rel);
      assert.ok(r, `Missing ${rel} in dist/`);
      const person = r.jsonLd.find((item) => item["@type"] === "Person");
      const website = r.jsonLd.find((item) => item["@type"] === "WebSite");
      assert.ok(person, `${rel}: missing Person JSON-LD`);
      assert.ok(website, `${rel}: missing WebSite JSON-LD`);
      assert.equal(person.name, AUTHOR_NAME, `${rel}: Person.name mismatch`);
      assert.ok(Array.isArray(person.sameAs), `${rel}: Person.sameAs must be an array`);
      for (const socialUrl of EXPECTED_SOCIALS) {
        assert.ok(person.sameAs.includes(socialUrl), `${rel}: Person.sameAs missing ${socialUrl}`);
      }
      assertDistAssetExists(person.image, `${rel} (Person.image)`);
      assert.equal(person.image, `${SITE_ORIGIN}/avatar.jpg`, `${rel}: Person.image must be the portrait`);
      assert.ok(person.alternateName?.includes("Javi Zapata"), `${rel}: Person.alternateName mismatch`);
      assert.ok(person.worksFor?.name, `${rel}: missing Person.worksFor`);
      assert.ok(person.address?.addressLocality, `${rel}: missing Person.address`);
      assert.ok(person.knowsAbout?.length > 0, `${rel}: missing Person.knowsAbout`);
      assert.ok(website.alternateName?.includes(SITE_TAGLINE), `${rel}: WebSite.alternateName must keep the tagline`);
      assert.ok(r.h1.includes(AUTHOR_NAME), `${rel}: H1 must include the full name, got "${r.h1}"`);
      assert.equal(website.name, SITE_NAME, `${rel}: WebSite.name mismatch`);
      assert.equal(website.inLanguage, locale, `${rel}: WebSite.inLanguage mismatch`);
      assert.equal(website.url, r.canonical, `${rel}: WebSite.url mismatch`);
      assert.equal(website.author?.name, AUTHOR_NAME, `${rel}: WebSite.author.name mismatch`);
    }
  });

  await step("blog posts emit og:type=article, article:published_time, and BlogPosting JSON-LD", async () => {
    for (const [prefix, locale] of [["blog/", "es"], ["en/blog/", "en"]]) {
      const expectedPosts = readPublishedCollection(locale === "es" ? "blog-es" : "blog-en");
      const posts = non404.filter((r) => r.rel.startsWith(prefix) && r.rel !== `${prefix}index.html`);
      assert.ok(posts.length > 0, `Expected at least one ${locale} blog post`);
      assert.equal(
        posts.length,
        expectedPosts.size,
        `${locale} blog post count mismatch: rendered ${posts.length}, content ${expectedPosts.size}`
      );
      let withUpdatedDate = 0;
      for (const r of posts) {
        const slug = r.rel.slice(prefix.length).replace(/\/index\.html$/, "");
        const expected = expectedPosts.get(slug);
        assert.ok(expected, `${r.rel}: missing matching frontmatter entry for slug "${slug}"`);
        assert.equal(r.og["og:type"], "article", `${r.rel}: og:type must be article`);
        assert.ok(isIsoDate(r.og["article:published_time"]), `${r.rel}: invalid article:published_time ${r.og["article:published_time"]}`);
        const posting = r.jsonLd.find((item) => item["@type"] === "BlogPosting");
        assert.ok(posting, `${r.rel}: missing BlogPosting JSON-LD`);
        assert.ok(typeof posting.headline === "string" && posting.headline.trim().length > 0, `${r.rel}: missing headline`);
        assert.ok(typeof posting.description === "string" && posting.description.trim().length > 0, `${r.rel}: missing description`);
        assert.equal(posting.datePublished, r.og["article:published_time"], `${r.rel}: datePublished must match article:published_time`);
        assert.equal(posting.datePublished, new Date(expected.date).toISOString(), `${r.rel}: datePublished mismatch`);
        if (expected.updatedDate) {
          withUpdatedDate++;
          const expectedModified = new Date(expected.updatedDate).toISOString();
          assert.equal(posting.dateModified, expectedModified, `${r.rel}: dateModified mismatch`);
          assert.equal(r.og["article:modified_time"], expectedModified, `${r.rel}: article:modified_time mismatch`);
        } else {
          assert.equal(posting.dateModified, undefined, `${r.rel}: unexpected dateModified without updatedDate`);
          assert.equal(r.og["article:modified_time"], undefined, `${r.rel}: unexpected article:modified_time without updatedDate`);
        }
        assert.equal(posting.inLanguage, locale, `${r.rel}: inLanguage mismatch`);
        assertDistAssetExists(posting.image, `${r.rel} (BlogPosting.image)`);
        assert.equal(posting.author?.["@type"], "Person", `${r.rel}: author.@type mismatch`);
        assert.equal(posting.author?.name, AUTHOR_NAME, `${r.rel}: author.name mismatch`);
        assert.equal(posting.mainEntityOfPage?.["@id"], r.canonical, `${r.rel}: mainEntityOfPage.@id mismatch`);
      }
      assert.ok(withUpdatedDate > 0, `${locale}: no blog post sets updatedDate, so the dateModified/article:modified_time branch is untested`);
    }
  });

  await step("projects emit SoftwareSourceCode or CreativeWork JSON-LD", async () => {
    for (const [prefix, locale] of [["projects/", "es"], ["en/projects/", "en"]]) {
      const expectedProjects = readPublishedCollection(locale === "es" ? "projects-es" : "projects-en");
      const projects = non404.filter((r) => r.rel.startsWith(prefix) && r.rel !== `${prefix}index.html`);
      assert.ok(projects.length > 0, `Expected at least one ${locale} project`);
      assert.equal(
        projects.length,
        expectedProjects.size,
        `${locale} project count mismatch: rendered ${projects.length}, content ${expectedProjects.size}`
      );
      let softwareSourceCodeCount = 0;
      let creativeWorkCount = 0;
      let demoUrlCount = 0;
      let keywordsCount = 0;
      for (const r of projects) {
        const slug = r.rel.slice(prefix.length).replace(/\/index\.html$/, "");
        const expected = expectedProjects.get(slug);
        assert.ok(expected, `${r.rel}: missing matching frontmatter entry for slug "${slug}"`);
        assert.equal(r.og["og:type"], "website", `${r.rel}: og:type must be website`);
        const item = r.jsonLd.find((entry) => entry["@type"] === "SoftwareSourceCode" || entry["@type"] === "CreativeWork");
        assert.ok(item, `${r.rel}: missing SoftwareSourceCode/CreativeWork JSON-LD`);
        if (expected.repoURL) {
          softwareSourceCodeCount++;
          assert.equal(item["@type"], "SoftwareSourceCode", `${r.rel}: expected SoftwareSourceCode when repoURL is set`);
          assert.equal(item.codeRepository, expected.repoURL, `${r.rel}: codeRepository mismatch`);
        } else {
          creativeWorkCount++;
          assert.equal(item["@type"], "CreativeWork", `${r.rel}: expected CreativeWork when repoURL is absent`);
          assert.equal(item.codeRepository, undefined, `${r.rel}: CreativeWork should not include codeRepository`);
        }
        assert.ok(typeof item.name === "string" && item.name.trim().length > 0, `${r.rel}: missing name`);
        assert.ok(typeof item.description === "string" && item.description.trim().length > 0, `${r.rel}: missing description`);
        assert.ok(isIsoDate(item.dateCreated), `${r.rel}: invalid dateCreated ${item.dateCreated}`);
        assert.equal(item.inLanguage, locale, `${r.rel}: inLanguage mismatch`);
        if (expected.demoURL) demoUrlCount++;
        assert.equal(item.url, expected.demoURL ?? r.canonical, `${r.rel}: url mismatch`);
        if (Array.isArray(expected.skills) && expected.skills.length > 0) {
          keywordsCount++;
          assert.deepEqual(item.keywords, expected.skills, `${r.rel}: keywords mismatch`);
        } else {
          assert.equal(item.keywords, undefined, `${r.rel}: unexpected keywords when skills are empty`);
        }
        assert.equal(item.mainEntityOfPage?.["@id"], r.canonical, `${r.rel}: mainEntityOfPage.@id mismatch`);
        assertDistAssetExists(item.image, `${r.rel} (project.image)`);
        assert.equal(item.author?.name, AUTHOR_NAME, `${r.rel}: author.name mismatch`);
      }
      assert.ok(softwareSourceCodeCount > 0, `${locale}: expected at least one SoftwareSourceCode project`);
      assert.ok(creativeWorkCount > 0, `${locale}: expected at least one CreativeWork project`);
      assert.ok(demoUrlCount > 0, `${locale}: expected at least one project with demoURL`);
      assert.ok(keywordsCount > 0, `${locale}: expected at least one project with keywords`);
    }
  });

  await step("posts show a byline, and posts and projects link to related same-language entries", async () => {
    const rendered = new Set(non404.map((r) => `/${r.rel.replace(/index\.html$/, "")}`));
    const published = Object.fromEntries(
      ["blog-es", "blog-en", "projects-es", "projects-en"].map((name) => [name, readPublishedCollection(name)])
    );
    for (const r of non404) {
      const match = r.rel.match(/^(en\/)?(blog|projects)\/.+\/index\.html$/);
      if (!match) continue;
      const [, en = "", section] = match;
      const self = `/${r.rel.replace(/index\.html$/, "")}`;
      if (section === "blog") {
        assert.deepEqual(r.author, { text: AUTHOR_NAME, href: `/${en}` }, `${r.rel}: byline mismatch`);
      }
      assert.ok(r.related.length >= 1 && r.related.length <= 3, `${r.rel}: expected 1-3 related entries, got ${r.related.length}`);
      assert.equal(new Set(r.related.map(({ href }) => href)).size, r.related.length, `${r.rel}: duplicated related entries`);
      const entries = published[`${section}-${en ? "en" : "es"}`];
      for (const { href, icons } of r.related) {
        assert.ok(href.startsWith(`/${en}${section}/`) && href !== self, `${r.rel}: bad related link ${href}`);
        assert.ok(rendered.has(href), `${r.rel}: related link to a missing page ${href}`);
        assert.equal(icons.length, 1, `${r.rel}: expected exactly one icon in related card ${href}, got ${icons.length}`);
        const slug = href.slice(`/${en}${section}/`.length, -1);
        const iconDir = join("src/assets", section, entries.get(slug)?.translationKey ?? slug);
        assert.ok(await isIconFrom(icons[0], iconDir), `${r.rel}: related card ${href} shows ${icons[0]}, which is not the icon in ${iconDir}`);
      }
    }
  });

  await step("related entries rank rare shared terms first and fall back to the closest dates", () => {
    const entry = (id, day, terms) => ({ id, data: { date: new Date(Date.UTC(2026, 0, day)), terms } });
    const current = entry("current", 10, ["common", "rare"]);
    const all = [
      current,
      entry("common-near", 11, ["common"]),
      entry("common-far", 20, ["common"]),
      entry("rare", 30, ["rare"]),
      entry("unrelated", 9, ["other"]),
      entry("untagged", 14, undefined),
    ];
    const ids = (from, limit) => getRelated(from, all, (e) => e.data.terms, limit).map((e) => e.id);
    assert.deepEqual(ids(current), ["rare", "common-near", "common-far"], "rare terms first, then the closest date");
    assert.deepEqual(ids(current, 5), ["rare", "common-near", "common-far"], "must not pad with unrelated entries");
    assert.deepEqual(ids(all[5]), ["common-near", "current", "unrelated"], "no shared terms: closest dates");
  });

  await step("project pages use their seoTitle", async () => {
    for (const [prefix, collection] of [["projects/", "projects-es"], ["en/projects/", "projects-en"]]) {
      for (const [slug, data] of readPublishedCollection(collection)) {
        const r = records.find((rec) => rec.rel === `${prefix}${slug}/index.html`);
        assert.ok(data.seoTitle, `${collection}/${slug}: missing seoTitle`);
        assert.equal(r?.title, `${data.seoTitle} | ${AUTHOR_NAME}`, `${collection}/${slug}: <title> mismatch`);
      }
    }
  });

  await step("legacy /es/ blog URLs redirect and /es/rss.xml serves the Spanish feed", async () => {
    const assertRedirect = (relPath, target) => {
      const file = join(DIST_DIR, relPath);
      assert.ok(existsSync(file), `Missing legacy redirect page: ${relPath}`);
      const html = readFileSync(file, "utf8");
      const match = html.match(/<meta http-equiv="refresh" content="0;url=([^"]+)"/);
      assert.ok(match, `${relPath}: expected a meta-refresh redirect`);
      assert.equal(match[1], target, `${relPath}: meta-refresh must point to ${target}`);
    };

    assertRedirect("es/blog/index.html", "/blog/");
    const posts = readPublishedCollection("blog-es");
    assert.ok(posts.size > 0, "Expected at least one published blog-es post");
    for (const slug of posts.keys()) {
      assertRedirect(`es/blog/${slug}/index.html`, `/blog/${slug}/`);
    }

    const legacyFeed = join(DIST_DIR, "es/rss.xml");
    assert.ok(existsSync(legacyFeed), "Missing dist/es/rss.xml");
    assert.equal(
      readFileSync(legacyFeed, "utf8"),
      readFileSync(join(DIST_DIR, "rss.xml"), "utf8"),
      "dist/es/rss.xml must be identical to dist/rss.xml"
    );
  });

  await step("robots.txt applies the AI crawler policy and keeps CV files out (JAV-517)", async () => {
    const text = readFileSync(join(DIST_DIR, "robots.txt"), "utf8");
    const robots = parseRobots(text);
    const pages = ["/", "/en/", "/blog/", "/cv/", "/en/cv/"];
    const cvFiles = ["/cv/javier-zapata-es-abc123.pdf", "/cv/javier-zapata-en-abc123.docx"];
    const searchBots = ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot"];
    const allowedTraining = ["GPTBot", "ClaudeBot", "Google-Extended"];
    const blockedTraining = ["CCBot", "Bytespider", "Meta-ExternalAgent", "Applebot-Extended", "Amazonbot"];

    for (const bot of [...searchBots, ...allowedTraining]) {
      for (const path of pages) assert.ok(robots.canFetch(bot, path), `robots.txt: ${bot} must be able to fetch ${path}`);
      for (const path of cvFiles) assert.ok(!robots.canFetch(bot, path), `robots.txt: ${bot} must not fetch ${path}`);
    }
    for (const bot of blockedTraining) {
      for (const path of [...pages, ...cvFiles]) assert.ok(!robots.canFetch(bot, path), `robots.txt: ${bot} must not fetch ${path}`);
    }
    for (const bot of allowedTraining) {
      const signals = robots.signals(bot);
      assert.ok(signals.length > 0 && signals.every((signal) => signal?.includes("ai-train=yes")), `robots.txt: ${bot} must get ai-train=yes`);
    }
    assert.ok(robots.signals("*").every((signal) => signal?.includes("ai-train=no")), "robots.txt: the default signal must stay ai-train=no");
    assert.ok(text.includes(`Sitemap: ${SITE_ORIGIN}/sitemap-index.xml`), "robots.txt: missing sitemap");
  });

  await step("404.html has noindex, omits canonical/hreflang, and uses name=twitter:* tags", async () => {
    assert.ok(notFound, "Missing dist/404.html");
    assert.equal(notFound.robots, "noindex", "404.html: expected <meta name=\"robots\" content=\"noindex\">");
    assert.equal(notFound.canonical, null, "404.html: must omit canonical");
    assert.equal(Object.keys(notFound.hreflangs).length, 0, "404.html: must omit hreflang links");
    assertTwitterMeta(notFound, "404.html");
  });

  await step("updatedDate derives from editorial git commits only (JAV-394)", async () => {
    const log = [
      "2026-12-25T10:00:00+01:00\tcontent(blog): fix typo",
      "2026-12-24T10:00:00+01:00\trefactor: restructure headings",
      "2026-12-21T09:00:00Z\tcontent: expand intro",
      "2026-01-05T09:00:00Z\tcontent: pre-cutoff edit",
      "2027-01-10T09:00:00Z\tfix(a11y): contrast",
    ].join("\n");
    assert.equal(latestEditorialDate(log), "2026-12-25T09:00:00.000Z");
    assert.equal(latestEditorialDate("2026-12-24T10:00:00Z\tchore: deps\n2026-12-23T10:00:00Z\tfeat(seo): x"), undefined);
    assert.equal(latestEditorialDate("2026-01-05T09:00:00Z\tcontent: old"), undefined);
    assert.equal(latestEditorialDate(""), undefined);
    assert.equal(latestEditorialDate("2026-12-22T09:00:00Z\tcontent!: rewrite"), "2026-12-22T09:00:00.000Z");
    assert.equal(latestEditorialDate("2026-12-22T09:00:00Z\tContent(blog): fix"), "2026-12-22T09:00:00.000Z");

    const stub = () => log;
    const date = new Date("2020-01-01");
    assert.equal(
      withGitUpdatedDate({ date }, "x.md", { readLog: stub }).updatedDate.toISOString(),
      "2026-12-25T09:00:00.000Z"
    );
    const manual = new Date("2021-01-01");
    assert.equal(withGitUpdatedDate({ date, updatedDate: manual }, "x.md", { readLog: stub }).updatedDate, manual, "frontmatter override must win");
    assert.equal(withGitUpdatedDate({ date: new Date("2027-06-01") }, "x.md", { readLog: stub }).updatedDate, undefined, "never earlier than date");
    assert.equal(withGitUpdatedDate({ date: new Date("2026-12-25") }, "x.md", { readLog: stub }).updatedDate, undefined, "same-day edit is not an update");
    assert.equal(withGitUpdatedDate({ date }, "x.md", { readLog: () => { throw new Error("no git"); } }).updatedDate, undefined);
    // A file whose history (stubbed) has only technical commits gets no updatedDate.
    assert.equal(getGitUpdatedDate("src/content/blog-es/hola-mundo.md", { readLog: () => "2026-12-21T00:00:00Z\tfeat(blog): x" }), undefined);
  });

  await step("sitemap emits editorial lastmod for blog posts and projects and omits it on static pages", async () => {
    assert.equal(
      resolveBlogLastmod({ date: new Date("2026-01-01"), updatedDate: new Date("2026-06-15") }),
      "2026-06-15T00:00:00.000Z"
    );
    assert.equal(
      resolveBlogLastmod({ date: "2026-01-01", updatedDate: "2026-06-15" }),
      "2026-06-15T00:00:00.000Z"
    );
    assert.equal(
      resolveBlogLastmod({ date: new Date("2026-01-01") }),
      "2026-01-01T00:00:00.000Z"
    );
    assert.equal(resolveBlogLastmod({}), undefined);
    assert.equal(
      resolveProjectLastmod({ date: new Date("2026-03-26"), updatedDate: new Date("2026-06-15") }),
      "2026-03-26T00:00:00.000Z"
    );
    assert.equal(resolveProjectLastmod({}), undefined);

    const sitemapPath = join(DIST_DIR, "sitemap-0.xml");
    const sitemapIndexPath = join(DIST_DIR, "sitemap-index.xml");
    assert.ok(existsSync(sitemapPath), "Missing dist/sitemap-0.xml");
    assert.ok(existsSync(sitemapIndexPath), "Missing dist/sitemap-index.xml");

    const sitemapXml = readFileSync(sitemapPath, "utf8");
    const lastmodByUrl = new Map();
    for (const match of sitemapXml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)) {
      lastmodByUrl.set(match[1], match[2]);
    }
    const totalUrlTags = (sitemapXml.match(/<url>/g) ?? []).length;
    assert.ok(lastmodByUrl.size > 0, "Expected at least one URL in dist/sitemap-0.xml");
    assert.equal(
      lastmodByUrl.size,
      totalUrlTags,
      `sitemap-0.xml contains unexpected <url> shapes: parsed ${lastmodByUrl.size}, found ${totalUrlTags}`
    );

    const expectedEditorialLastmod = new Map();
    const sources = [
      ["blog-es", "/blog/", resolveBlogLastmod],
      ["blog-en", "/en/blog/", resolveBlogLastmod],
      ["projects-es", "/projects/", resolveProjectLastmod],
      ["projects-en", "/en/projects/", resolveProjectLastmod],
    ];
    for (const [collectionDir, prefix, resolveLastmod] of sources) {
      const entries = readPublishedCollection(collectionDir);
      for (const [slug, data] of entries.entries()) {
        const expectedLastmod = resolveLastmod(data);
        assert.ok(expectedLastmod, `${collectionDir}/${slug}: missing expected editorial lastmod`);
        expectedEditorialLastmod.set(`${SITE_ORIGIN}${prefix}${slug}/`, expectedLastmod);
      }
    }

    for (const [url, expectedLastmod] of expectedEditorialLastmod.entries()) {
      assert.ok(lastmodByUrl.has(url), `sitemap-0.xml missing editorial URL: ${url}`);
      assert.equal(lastmodByUrl.get(url), expectedLastmod, `sitemap-0.xml lastmod mismatch for ${url}`);
    }

    let staticPageCount = 0;
    for (const [url, actualLastmod] of lastmodByUrl.entries()) {
      if (!expectedEditorialLastmod.has(url)) {
        staticPageCount++;
        assert.equal(actualLastmod, undefined, `sitemap-0.xml must omit lastmod on non-editorial URL: ${url} (got ${actualLastmod})`);
      }
    }
    assert.ok(staticPageCount > 0, "Expected at least one non-editorial page in sitemap-0.xml");

    const latestEditorialLastmod = Array.from(expectedEditorialLastmod.values()).sort().at(-1);
    const sitemapIndexXml = readFileSync(sitemapIndexPath, "utf8");
    const indexLastmodMatch = sitemapIndexXml.match(/<lastmod>([^<]+)<\/lastmod>/);
    assert.ok(indexLastmodMatch, "sitemap-index.xml missing <lastmod>");
    assert.equal(
      indexLastmodMatch[1],
      latestEditorialLastmod,
      "sitemap-index.xml <lastmod> must match latest editorial date"
    );
  });

  await step("homepages highlight the same featured post and do not repeat it", async () => {
    const featuredKeys = [];
    for (const [file, collection, prefix] of [
      ["index.html", "blog-es", "/blog/"],
      ["en/index.html", "blog-en", "/en/blog/"],
    ]) {
      const [expected] = Array.from(readPublishedCollection(collection))
        .filter(([, data]) => data.featured)
        .sort(([, a], [, b]) => new Date(b.date) - new Date(a.date));
      // Without a key the ES/EN comparison below would pass as undefined === undefined.
      assert.ok(!expected || expected[1].translationKey, `${collection}/${expected?.[0]}: featured post needs a translationKey`);
      featuredKeys.push(expected?.[1].translationKey);
      await page.setContent(readFileSync(join(DIST_DIR, file), "utf8"), { waitUntil: "domcontentloaded" });
      const hrefsOf = (selector) =>
        page.locator(selector).evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      const expectedHrefs = expected ? [`${prefix}${expected[0]}/`] : [];
      assert.deepEqual(await hrefsOf("[data-featured-post] a"), expectedHrefs, `${file}: featured post mismatch`);
      // Only catches a repeat while the featured post is recent enough for "latest posts".
      const allHrefs = await hrefsOf("main a");
      for (const href of expectedHrefs) {
        assert.equal(allHrefs.filter((h) => h === href).length, 1, `${file}: ${href} must be linked once`);
      }
    }
    assert.equal(featuredKeys[0], featuredKeys[1], "featured post must be the same in ES and EN");
  });
} finally {
  await browser?.close();
}

if (failures > 0) {
  console.error(`\n${failures} SEO check(s) failed.`);
  process.exit(1);
}
console.log("\nAll SEO checks passed.");

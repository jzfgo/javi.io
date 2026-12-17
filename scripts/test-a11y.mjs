// scripts/test-a11y.mjs
//
// Regression test for accessibility invariants introduced in JAV-367:
// - Every built non-redirect HTML page has a single <h1> first and no skipped heading levels
// - Every Shiki syntax-highlighted code block token meets WCAG AA contrast (>= 4.5:1)
// - <footer> renders immediately at opacity 1 without .animate across main routes
//
// Runs against the built site, so run `pnpm build` first.
//   node scripts/test-a11y.mjs
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import assert from "node:assert/strict";

const PORT = 4396;
const BASE = `http://localhost:${PORT}`;
const DIST_DIR = "dist";
const FOOTER_ROUTES = [
  "/",
  "/en/",
  "/blog/",
  "/en/blog/",
  "/work/",
  "/en/work/",
  "/projects/",
  "/en/projects/",
  "/credits/",
  "/en/credits/",
];

if (!existsSync("dist/index.html")) {
  console.error("Error: dist/ not found. Did you run pnpm build first?");
  process.exit(1);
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

function relativeLuminance(hex) {
  const clean = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map(offset => {
    const channel = Number.parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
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

console.log("a11y regressions");

const htmlFiles = walkHtml(DIST_DIR).sort();
const pages = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  if (!/<meta\s+http-equiv="refresh"/i.test(html)) {
    pages.push({ path: relative(DIST_DIR, file), html });
  }
}

await step("all non-redirect pages have one leading <h1> and no skipped heading levels", async () => {
  assert.ok(pages.length > 0, "expected at least one non-redirect HTML file in dist/");
  for (const { path, html } of pages) {
    const stripped = html
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, "")
      .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, "");

    const headings = [...stripped.matchAll(/<h([1-6])(?:\s|>)/gi)].map(match => Number(match[1]));
    const h1Count = headings.filter(level => level === 1).length;
    assert.equal(h1Count, 1, `${path}: expected 1 <h1>, found ${h1Count} (headings: ${headings.join(", ")})`);
    assert.equal(headings[0], 1, `${path}: expected first heading to be <h1>, got <h${headings[0]}>`);

    for (let i = 1; i < headings.length; i++) {
      assert.ok(
        headings[i] <= headings[i - 1] + 1,
        `${path}: skipped heading level from <h${headings[i - 1]}> to <h${headings[i]}> (headings: ${headings.join(", ")})`,
      );
    }
  }
});

await step("all Shiki code block tokens meet WCAG AA contrast (>= 4.5:1)", async () => {
  let codeBlockCount = 0;
  let tokenCount = 0;
  const checkedPairs = new Map();

  for (const { path, html } of pages) {
    for (const blockMatch of html.matchAll(/<pre[^>]*class="astro-code[^"]*"[^>]*style="[^"]*background-color:\s*(#[0-9a-f]{6})[^"]*"[^>]*>([\s\S]*?)<\/pre>/gi)) {
      codeBlockCount++;
      const bg = blockMatch[1].toLowerCase();
      for (const tokenMatch of blockMatch[2].matchAll(/style="[^"]*?(?<![\w-])color:\s*(#[0-9a-f]{6})/gi)) {
        tokenCount++;
        const fg = tokenMatch[1].toLowerCase();
        const key = `${fg} on ${bg}`;
        if (!checkedPairs.has(key)) {
          checkedPairs.set(key, { ratio: contrastRatio(fg, bg), path });
        }
      }
    }
  }

  assert.ok(codeBlockCount > 0, "expected at least one .astro-code block in dist/");
  assert.ok(tokenCount > 0, "expected at least one colored Shiki token span in dist/");

  for (const [pair, { ratio, path }] of checkedPairs.entries()) {
    assert.ok(
      ratio >= 4.5,
      `${path}: Shiki token ${pair} has contrast ${ratio.toFixed(2)}:1 (< 4.5:1)`,
    );
  }
});

const server = spawn("pnpm", ["exec", "astro", "preview", "--port", String(PORT), "--ignore-lock"], {
  stdio: ["ignore", "pipe", "inherit"],
  detached: true,
});

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error(`astro preview did not start on port ${PORT}`);
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || undefined,
    executablePath: process.env.PW_EXECUTABLE_PATH || undefined,
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);

  await step("footer renders immediately at opacity 1 without .animate across main routes", async () => {
    for (const route of FOOTER_ROUTES) {
      await page.goto(`${BASE}${route}`);
      const footer = await page.evaluate(() => {
        const el = document.querySelector("footer");
        return el
          ? { hasAnimate: el.classList.contains("animate"), opacity: getComputedStyle(el).opacity }
          : null;
      });
      assert.ok(footer, `${route}: expected <footer> element`);
      assert.equal(footer.hasAnimate, false, `${route}: <footer> must not have .animate`);
      assert.equal(footer.opacity, "1", `${route}: <footer> must paint at opacity 1`);
    }
  });
} finally {
  await browser?.close();
  // detached + negative pid kills pnpm and the astro process it spawned.
  try { process.kill(-server.pid); } catch { /* already gone */ }
}

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll a11y checks passed");

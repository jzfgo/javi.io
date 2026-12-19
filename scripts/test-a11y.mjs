// scripts/test-a11y.mjs
//
// Regression test for accessibility invariants introduced in JAV-367, JAV-369, JAV-386, and JAV-387:
// - Every built non-redirect HTML page has a single <h1> first and no skipped heading levels
// - Every Shiki syntax-highlighted code block token meets WCAG AA contrast (>= 4.5:1)
// - <footer> renders immediately at opacity 1 without .animate across main routes
// - /cv/ and /en/cv/ have /favicon.svg (200), localized description, noindex, <main>, no HTTP errors, and AA contrast on .updated
// - prefers-reduced-motion disables .animate translation/stagger and #back-to-top smooth scrolling
// - @axe-core/playwright WCAG 2.1 AA checks pass across ES/EN routes, light/dark themes, desktop/mobile viewports, and interactive states
//
// Runs against the built site, so run `pnpm build` first.
//   node scripts/test-a11y.mjs
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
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
  "/cookies/",
  "/en/cookies/",
];
const AXE_ROUTES = [
  "/",
  "/en/",
  "/blog/",
  "/en/blog/",
  "/blog/sudo-en-linux-con-touch-id-sin-morir-en-el-intento/",
  "/en/blog/sudo-on-linux-with-touch-id/",
  "/work/",
  "/en/work/",
  "/projects/",
  "/en/projects/",
  "/projects/betaespera/",
  "/en/projects/betaespera/",
  "/credits/",
  "/en/credits/",
  "/cookies/",
  "/en/cookies/",
  "/404.html",
];
const AXE_CV_ROUTES = ["/cv/", "/en/cv/"];
const AXE_VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const AXE_THEMES = ["light", "dark"];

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

function rgbToHex(rgb) {
  const match = rgb.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i);
  if (!match) {
    throw new Error(`Unexpected CSS color format: ${rgb}`);
  }
  if (match[4] !== undefined) {
    const alpha = Number(match[4]);
    if (Number.isNaN(alpha) || alpha < 1) {
      throw new Error(`Translucent color not supported for solid contrast check: ${rgb}`);
    }
  }
  return "#" + match.slice(1, 4).map(n => Number(n).toString(16).padStart(2, "0")).join("");
}

async function getAxeViolationReport(page, label) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  if (results.violations.length === 0) return null;

  const summary = results.violations.map(violation => {
    const nodes = violation.nodes.slice(0, 3).map(node => {
      const target = node.target.join(", ");
      const detail = (node.failureSummary ?? "").replace(/\s+/g, " ").trim();
      return `    - ${target}${detail ? `: ${detail}` : ""}`;
    });
    const remaining = violation.nodes.length - nodes.length;
    if (remaining > 0) {
      nodes.push(`    - ...and ${remaining} more node(s)`);
    }
    return `  [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help}\n${nodes.join("\n")}`;
  }).join("\n");

  return `${label}: ${results.violations.length} axe violation(s)\n${summary}`;
}

async function createAxeContext(browser, { viewport, theme, consent = "rejected" }) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme: theme,
    reducedMotion: "reduce",
  });
  await context.addInitScript(({ themeValue, consentValue }) => {
    try {
      localStorage.setItem("theme", themeValue);
      if (consentValue !== null) {
        localStorage.setItem("cookie-consent", consentValue);
      }
    } catch {
      // ignore storage errors
    }
  }, { themeValue: theme, consentValue: consent });
  return context;
}

async function openForAxe(page, route, { theme, expectDarkToggle = true }) {
  const response = await page.goto(`${BASE}${route}`, { waitUntil: "load" });
  assert.ok(response?.ok(), `${route}: expected HTTP 2xx, got ${response?.status() ?? "no response"}`);
  if (expectDarkToggle) {
    const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    assert.equal(isDark, theme === "dark", `${route}: expected dark mode=${theme === "dark"}, got ${isDark}`);
    await page.waitForFunction(() => document.querySelectorAll(".animate:not(.show)").length === 0);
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

  await step("CV pages have favicon, description, noindex, <main>, no 404s, and AA contrast on .updated", async () => {
    // Headless Chromium may not fetch favicons during page.goto(), so this
    // explicit fetch + the iconHref assertion below are the actual favicon guard
    // (while page.on("response") catches any other broken subresources).
    const faviconRes = await fetch(`${BASE}/favicon.svg`);
    assert.ok(faviconRes.ok, `/favicon.svg returned HTTP ${faviconRes.status}`);

    const cvPages = [
      { route: "/cv/", expectedDescription: "Currículum vitae de" },
      { route: "/en/cv/", expectedDescription: "Curriculum vitae of" },
    ];
    for (const { route, expectedDescription } of cvPages) {
      const failedResponses = [];
      const onResponse = (res) => {
        if (res.status() >= 400) {
          failedResponses.push(`${res.status()} ${res.url()}`);
        }
      };
      page.on("response", onResponse);
      try {
        await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
      } finally {
        page.off("response", onResponse);
      }
      assert.deepEqual(failedResponses, [], `${route}: unexpected HTTP error responses`);

      const cv = await page.evaluate(() => {
        const iconHref = document.querySelector("link[rel=\"icon\"]")?.getAttribute("href") ?? null;
        const description = document.querySelector("meta[name=\"description\"]")?.getAttribute("content")?.trim() ?? "";
        const robots = document.querySelector("meta[name=\"robots\"]")?.getAttribute("content") ?? null;
        const mainCount = document.querySelectorAll("main").length;
        const hasMainH1 = Boolean(document.querySelector("main h1"));
        const updatedEl = document.querySelector(".updated");
        const updatedColor = updatedEl ? getComputedStyle(updatedEl).color : null;
        return { iconHref, description, robots, mainCount, hasMainH1, updatedColor };
      });

      assert.equal(cv.iconHref, "/favicon.svg", `${route}: expected <link rel="icon" href="/favicon.svg">`);
      assert.ok(cv.description.length > 0, `${route}: expected non-empty <meta name="description">`);
      assert.ok(
        cv.description.includes(expectedDescription),
        `${route}: expected description to include "${expectedDescription}", got "${cv.description}"`,
      );
      assert.equal(cv.robots, "noindex", `${route}: expected <meta name="robots" content="noindex">`);
      assert.equal(cv.mainCount, 1, `${route}: expected exactly 1 <main>, found ${cv.mainCount}`);
      assert.equal(cv.hasMainH1, true, `${route}: expected <h1> inside <main>`);
      assert.ok(cv.updatedColor, `${route}: expected .updated element`);

      const ratio = contrastRatio(rgbToHex(cv.updatedColor), "#ffffff");
      assert.ok(ratio >= 4.5, `${route}: .updated color ${cv.updatedColor} has contrast ${ratio.toFixed(2)}:1 (< 4.5:1)`);
    }
  });

  await step("prefers-reduced-motion disables .animate translation/stagger and #back-to-top smooth scroll", async () => {
    const createMotionContext = async (reducedMotion) => {
      const context = await browser.newContext({
        reducedMotion,
        viewport: { width: 1280, height: 600 },
      });
      await context.addInitScript(() => {
        try {
          localStorage.setItem("cookie-consent", "rejected");
        } catch {
          // ignore storage errors
        }
        window.__staggerDelays = [];
        const originalSetTimeout = window.setTimeout.bind(window);
        window.setTimeout = (handler, timeout, ...args) => {
          if (typeof timeout === "number" && timeout >= 150) {
            window.__staggerDelays.push(timeout);
          }
          return originalSetTimeout(handler, timeout, ...args);
        };
        window.__scrollToOptions = [];
        const originalScrollTo = window.scrollTo.bind(window);
        window.scrollTo = (...args) => {
          if (args.length === 1 && typeof args[0] === "object" && args[0] !== null) {
            window.__scrollToOptions.push(args[0]);
          }
          return originalScrollTo(...args);
        };
      });
      return context;
    };

    const reduceContext = await createMotionContext("reduce");
    try {
      const reducePage = await reduceContext.newPage();
      reducePage.setDefaultTimeout(5000);
      await reducePage.goto(`${BASE}/`, { waitUntil: "load" });

      const animateCheck = await reducePage.evaluate(() => {
        const items = [...document.querySelectorAll(".animate")];
        const unshown = document.querySelectorAll(".animate:not(.show)").length;
        const staggerDelays = window.__staggerDelays;
        const first = items[0];
        let hiddenState = null;
        if (first) {
          const rectBefore = first.getBoundingClientRect().top;
          first.classList.remove("show");
          const style = getComputedStyle(first);
          hiddenState = {
            opacity: style.opacity,
            transitionProperty: style.transitionProperty,
            topDelta: Math.abs(first.getBoundingClientRect().top - rectBefore),
          };
          first.classList.add("show");
        }
        return { count: items.length, unshown, staggerDelays, hiddenState };
      });

      assert.ok(animateCheck.count >= 3, `expected at least 3 .animate elements, got ${animateCheck.count}`);
      assert.equal(animateCheck.unshown, 0, "all .animate elements should have .show immediately under reduced motion");
      assert.deepEqual(animateCheck.staggerDelays, [], "expected no staggered setTimeout delays (>= 150ms) under reduced motion");
      assert.ok(animateCheck.hiddenState, "expected first .animate element to exist");
      assert.equal(animateCheck.hiddenState.opacity, "1", "expected .animate opacity to be 1 under reduced motion");
      assert.equal(animateCheck.hiddenState.transitionProperty, "none", "expected .animate transitionProperty to be none under reduced motion");
      assert.equal(animateCheck.hiddenState.topDelta, 0, "expected no vertical translation on .animate under reduced motion");

      await reducePage.evaluate(() => {
        window.scrollTo(0, 600);
      });
      await reducePage.waitForFunction(() => document.documentElement.classList.contains("scrolled"));
      await reducePage.evaluate(() => {
        window.__scrollToOptions = [];
      });
      await reducePage.click("#back-to-top");
      const reduceScrollOptions = await reducePage.evaluate(() => window.__scrollToOptions);
      assert.deepEqual(reduceScrollOptions, [{ top: 0, behavior: "auto" }], "expected #back-to-top to use behavior: 'auto' under reduced motion");

      await reducePage.evaluate(() => {
        window.__staggerDelays = [];
        window.__clientNavLoaded = false;
        document.addEventListener("astro:page-load", () => {
          window.__clientNavLoaded = true;
        }, { once: true });
      });
      await reducePage.click("header nav a[href=\"/work/\"]");
      await reducePage.waitForFunction(() => window.__clientNavLoaded && location.pathname === "/work/");
      const navAnimateCheck = await reducePage.evaluate(() => ({
        count: document.querySelectorAll(".animate").length,
        unshown: document.querySelectorAll(".animate:not(.show)").length,
        staggerDelays: window.__staggerDelays,
      }));
      assert.ok(navAnimateCheck.count >= 2, `expected at least 2 .animate elements on /work/, got ${navAnimateCheck.count}`);
      assert.equal(navAnimateCheck.unshown, 0, "all .animate elements should have .show immediately after ClientRouter navigation under reduced motion");
      assert.deepEqual(navAnimateCheck.staggerDelays, [], "expected no staggered setTimeout delays (>= 150ms) after ClientRouter navigation under reduced motion");
    } finally {
      await reduceContext.close();
    }

    const normalContext = await createMotionContext("no-preference");
    try {
      const normalPage = await normalContext.newPage();
      normalPage.setDefaultTimeout(5000);
      await normalPage.goto(`${BASE}/`, { waitUntil: "load" });

      const staggerDelays = await normalPage.evaluate(() => window.__staggerDelays);
      assert.ok(
        staggerDelays.includes(150) && staggerDelays.includes(300),
        `expected 150ms and 300ms stagger delays under no-preference, got ${JSON.stringify(staggerDelays)}`,
      );

      await normalPage.evaluate(() => {
        window.scrollTo(0, 600);
      });
      await normalPage.waitForFunction(() => document.documentElement.classList.contains("scrolled"));
      await normalPage.evaluate(() => {
        window.__scrollToOptions = [];
      });
      await normalPage.click("#back-to-top");
      const normalScrollOptions = await normalPage.evaluate(() => window.__scrollToOptions);
      assert.deepEqual(normalScrollOptions, [{ top: 0, behavior: "smooth" }], "expected #back-to-top to use behavior: 'smooth' under no-preference");
    } finally {
      await normalContext.close();
    }
  });

  for (const viewport of AXE_VIEWPORTS) {
    for (const theme of AXE_THEMES) {
      await step(`axe-core: main routes (${viewport.name}, ${theme})`, async () => {
        const routeErrors = [];
        const context = await createAxeContext(browser, { viewport, theme, consent: "rejected" });
        try {
          const axePage = await context.newPage();
          axePage.setDefaultTimeout(10000);
          for (const route of AXE_ROUTES) {
            await openForAxe(axePage, route, { theme });
            const report = await getAxeViolationReport(axePage, `${route} (${viewport.name}, ${theme})`);
            if (report) routeErrors.push(report);
          }
        } finally {
          await context.close();
        }
        assert.equal(routeErrors.length, 0, routeErrors.join("\n\n"));
      });
    }
  }

  await step("axe-core: CV pages pass WCAG 2.1 AA on desktop and mobile", async () => {
    const routeErrors = [];
    for (const viewport of AXE_VIEWPORTS) {
      const context = await createAxeContext(browser, { viewport, theme: "light", consent: "rejected" });
      try {
        const axePage = await context.newPage();
        axePage.setDefaultTimeout(10000);
        for (const route of AXE_CV_ROUTES) {
          await openForAxe(axePage, route, { theme: "light", expectDarkToggle: false });
          const report = await getAxeViolationReport(axePage, `${route} (${viewport.name}, light)`);
          if (report) routeErrors.push(report);
        }
      } finally {
        await context.close();
      }
    }
    assert.equal(routeErrors.length, 0, routeErrors.join("\n\n"));
  });

  await step("axe-core: open cookie banner passes WCAG 2.1 AA across locales, themes, and viewports", async () => {
    const routeErrors = [];
    for (const viewport of AXE_VIEWPORTS) {
      for (const theme of AXE_THEMES) {
        const pendingContext = await createAxeContext(browser, { viewport, theme, consent: null });
        try {
          const axePage = await pendingContext.newPage();
          axePage.setDefaultTimeout(10000);
          for (const route of ["/", "/en/"]) {
            await openForAxe(axePage, route, { theme });
            const bannerVisible = await axePage.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility() === true);
            assert.equal(bannerVisible, true, `${route} (${viewport.name}, ${theme}): expected #cookie-banner to be visible in pending state`);
            const report = await getAxeViolationReport(axePage, `${route} [cookie banner pending] (${viewport.name}, ${theme})`);
            if (report) routeErrors.push(report);
          }
        } finally {
          await pendingContext.close();
        }

        const reopenedContext = await createAxeContext(browser, { viewport, theme, consent: "rejected" });
        try {
          const axePage = await reopenedContext.newPage();
          axePage.setDefaultTimeout(10000);
          for (const route of ["/cookies/", "/en/cookies/"]) {
            await openForAxe(axePage, route, { theme });
            await axePage.click("[data-cookie-settings-trigger]");
            const reopened = await axePage.evaluate(() => {
              const el = document.querySelector("#cookie-banner");
              return el
                ? { open: el.dataset.open, visible: el.checkVisibility() }
                : null;
            });
            assert.deepEqual(reopened, { open: "true", visible: true }, `${route} (${viewport.name}, ${theme}): expected reopened #cookie-banner to be open and visible`);
            const report = await getAxeViolationReport(axePage, `${route} [cookie banner reopened] (${viewport.name}, ${theme})`);
            if (report) routeErrors.push(report);
          }
        } finally {
          await reopenedContext.close();
        }
      }
    }
    assert.equal(routeErrors.length, 0, routeErrors.join("\n\n"));
  });

  await step("axe-core: filtered states on /work and /projects pass WCAG 2.1 AA across themes and viewports", async () => {
    const routeErrors = [];
    for (const viewport of AXE_VIEWPORTS) {
      for (const theme of AXE_THEMES) {
        const context = await createAxeContext(browser, { viewport, theme, consent: "rejected" });
        try {
          const axePage = await context.newPage();
          axePage.setDefaultTimeout(10000);

          for (const route of ["/work/", "/en/work/"]) {
            await openForAxe(axePage, route, { theme });

            await axePage.click("#tab-work");
            const workState = await axePage.evaluate(() => ({
              selected: document.querySelector("#tab-work")?.getAttribute("aria-selected"),
              workVisible: document.querySelector("#work-content")?.checkVisibility() === true,
              certsVisible: document.querySelector("#certs-content")?.checkVisibility() === true,
            }));
            assert.deepEqual(workState, { selected: "true", workVisible: true, certsVisible: false }, `${route} [tab-work] (${viewport.name}, ${theme})`);
            const workReport = await getAxeViolationReport(axePage, `${route} [tab-work] (${viewport.name}, ${theme})`);
            if (workReport) routeErrors.push(workReport);

            await axePage.click("#tab-certifications");
            const certsState = await axePage.evaluate(() => ({
              selected: document.querySelector("#tab-certifications")?.getAttribute("aria-selected"),
              workVisible: document.querySelector("#work-content")?.checkVisibility() === true,
              certsVisible: document.querySelector("#certs-content")?.checkVisibility() === true,
            }));
            assert.deepEqual(certsState, { selected: "true", workVisible: false, certsVisible: true }, `${route} [tab-certifications] (${viewport.name}, ${theme})`);
            const certsReport = await getAxeViolationReport(axePage, `${route} [tab-certifications] (${viewport.name}, ${theme})`);
            if (certsReport) routeErrors.push(certsReport);
          }

          for (const route of ["/projects/", "/en/projects/"]) {
            await openForAxe(axePage, route, { theme });

            await axePage.click("#tab-professional");
            const proState = await axePage.evaluate(() => ({
              selected: document.querySelector("#tab-professional")?.getAttribute("aria-selected"),
              visibleTypes: Array.from(document.querySelectorAll("#project-list li"))
                .filter(li => li.checkVisibility())
                .map(li => li.dataset.filterShow?.split(" ")[1]),
            }));
            assert.equal(proState.selected, "true", `${route} [tab-professional] (${viewport.name}, ${theme})`);
            assert.ok(
              proState.visibleTypes.length > 0 && proState.visibleTypes.every(t => t === "professional"),
              `${route} [tab-professional] visible items (${viewport.name}, ${theme}): ${JSON.stringify(proState.visibleTypes)}`,
            );
            const proReport = await getAxeViolationReport(axePage, `${route} [tab-professional] (${viewport.name}, ${theme})`);
            if (proReport) routeErrors.push(proReport);

            await axePage.click("#tab-personal");
            const personalState = await axePage.evaluate(() => ({
              selected: document.querySelector("#tab-personal")?.getAttribute("aria-selected"),
              visibleTypes: Array.from(document.querySelectorAll("#project-list li"))
                .filter(li => li.checkVisibility())
                .map(li => li.dataset.filterShow?.split(" ")[1]),
            }));
            assert.equal(personalState.selected, "true", `${route} [tab-personal] (${viewport.name}, ${theme})`);
            assert.ok(
              personalState.visibleTypes.length > 0 && personalState.visibleTypes.every(t => t === "personal"),
              `${route} [tab-personal] visible items (${viewport.name}, ${theme}): ${JSON.stringify(personalState.visibleTypes)}`,
            );
            const personalReport = await getAxeViolationReport(axePage, `${route} [tab-personal] (${viewport.name}, ${theme})`);
            if (personalReport) routeErrors.push(personalReport);
          }
        } finally {
          await context.close();
        }
      }
    }
    assert.equal(routeErrors.length, 0, routeErrors.join("\n\n"));
  });

  await step("axe-core: scrolled state with #back-to-top visible passes WCAG 2.1 AA in light and dark", async () => {
    const routeErrors = [];
    const desktopViewport = AXE_VIEWPORTS[0];
    for (const theme of AXE_THEMES) {
      const context = await createAxeContext(browser, { viewport: desktopViewport, theme, consent: "rejected" });
      try {
        const axePage = await context.newPage();
        axePage.setDefaultTimeout(10000);
        await openForAxe(axePage, "/", { theme });
        await axePage.evaluate(() => {
          window.scrollTo(0, 600);
        });
        await axePage.waitForFunction(() => document.documentElement.classList.contains("scrolled"));
        const backToTopVisible = await axePage.evaluate(() => document.querySelector("#back-to-top")?.checkVisibility({ opacityProperty: true }) === true);
        assert.equal(backToTopVisible, true, `/ [scrolled] (${desktopViewport.name}, ${theme}): expected #back-to-top to be visible`);
        const report = await getAxeViolationReport(axePage, `/ [scrolled, #back-to-top visible] (${desktopViewport.name}, ${theme})`);
        if (report) routeErrors.push(report);
      } finally {
        await context.close();
      }
    }
    assert.equal(routeErrors.length, 0, routeErrors.join("\n\n"));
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

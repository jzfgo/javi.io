// scripts/test-images.mjs
//
// Regression test for optimized icons (64x64, 1x/2x/3x AVIF/WebP + SVG),
// Google Cloud logo size, and responsive LCP hero images across ES/EN routes.
//
// Runs against the built site, so run `pnpm build` first.
//   pnpm test:e2e
//   PW_CHANNEL=chrome pnpm test:e2e   # use the installed Chrome locally
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const PORT = 4397;
const BASE = `http://localhost:${PORT}`;

if (!existsSync("dist/index.html")) {
  console.error("Error: dist/ not found. Did you run pnpm build first?");
  process.exit(1);
}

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
  await waitForServer();
  browser = await chromium.launch({
    channel: process.env.PW_CHANNEL || undefined,
    executablePath: process.env.PW_EXECUTABLE_PATH || undefined,
  });

  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  const imageSizes = new Map();
  page.on("response", async (res) => {
    const type = res.request().resourceType();
    if (type !== "image") return;
    try {
      const buf = await res.body();
      imageSizes.set(res.url(), buf.byteLength);
    } catch {
      // ignore aborted requests
    }
  });

  function getImageBytes(url) {
    const cached = imageSizes.get(url);
    if (cached) return cached;
    try {
      const pathname = decodeURIComponent(new URL(url).pathname).replace(/^\/+/, "");
      return statSync(join("dist", pathname)).size;
    } catch {
      return 0;
    }
  }

  async function inspectImages(path) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    // Scroll through the page so lazy images load too.
    await page.evaluate(async () => {
      for (let y = 0; y <= document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 50));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForLoadState("networkidle");

    return page.evaluate(() =>
      Array.from(document.querySelectorAll("img")).map((img) => {
        const picture = img.closest("picture");
        const avifSource = picture?.querySelector("source[type=\"image/avif\"]");
        const rect = img.getBoundingClientRect();
        return {
          alt: img.alt,
          src: img.getAttribute("src") ?? "",
          currentSrc: img.currentSrc,
          srcset: img.getAttribute("srcset") ?? "",
          avifSrcset: avifSource?.getAttribute("srcset") ?? "",
          sizes: img.getAttribute("sizes") ?? avifSource?.getAttribute("sizes") ?? "",
          widthAttr: img.getAttribute("width"),
          heightAttr: img.getAttribute("height"),
          loading: img.getAttribute("loading") ?? "",
          fetchPriority: img.getAttribute("fetchpriority") ?? "",
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          renderedWidth: Math.round(rect.width),
          renderedHeight: Math.round(rect.height),
          renderedLeft: Math.round(rect.left),
          inAnimate: Boolean(img.closest(".animate")),
          isIcon: img.hasAttribute("data-icon-image"),
        };
      })
    );
  }

  console.log("Listings & icons");

  for (const route of ["/", "/blog/", "/projects/", "/work/", "/en/", "/en/blog/", "/en/projects/", "/en/work/"]) {
    await step(`${route} — all images sized, loaded, HiDPI raster icons (1x/2x/3x), lightweight`, async () => {
      const imgs = await inspectImages(route);
      assert.ok(imgs.length > 0, `expected images on ${route}`);
      const icons = imgs.filter(i => i.isIcon);
      assert.ok(icons.length > 0, `expected icon images on ${route}`);
      for (const img of imgs) {
        assert.ok(img.widthAttr && img.heightAttr, `missing width/height on ${img.src}`);
        assert.ok(img.complete && img.naturalWidth > 0, `failed to load ${img.src}`);
        if (img.isIcon) {
          assert.equal(img.widthAttr, "64", `icon width should be 64 on ${img.src}`);
          assert.equal(img.heightAttr, "64", `icon height should be 64 on ${img.src}`);
          assert.equal(img.renderedWidth, 64, `icon rendered width should be 64 on ${img.src}`);
          assert.equal(img.renderedHeight, 64, `icon rendered height should be 64 on ${img.src}`);
          assert.ok(img.renderedLeft <= 40, `icon shifted right (${img.renderedLeft}px) on ${img.src}`);
          if (img.src.endsWith(".svg")) {
            assert.equal(img.srcset, "", `SVG icon should not have srcset: ${img.src}`);
            assert.equal(img.avifSrcset, "", `SVG icon should not have AVIF srcset: ${img.src}`);
          } else {
            for (const set of [img.srcset, img.avifSrcset]) {
              assert.match(set, /1x/, `raster icon missing 1x: ${img.src}`);
              assert.match(set, /2x/, `raster icon missing 2x: ${img.src}`);
              assert.match(set, /3x/, `raster icon missing 3x: ${img.src}`);
            }
            const bytes = getImageBytes(img.currentSrc);
            assert.ok(bytes > 0 && bytes <= 30 * 1024, `icon ${img.currentSrc} too large: ${bytes} bytes`);
          }
        }
      }
    });
  }

  await step("/work/ — Google Cloud logo is optimized AVIF/WebP (< 10 KiB transferred)", async () => {
    const imgs = await inspectImages("/work/");
    const gc = imgs.find(img => img.alt.toLowerCase().includes("google cloud"));
    assert.ok(gc, "Google Cloud logo not found on /work/");
    assert.match(gc.currentSrc, /\.(avif|webp)$/, `expected AVIF/WebP for Google Cloud, got ${gc.currentSrc}`);
    const bytes = getImageBytes(gc.currentSrc);
    assert.ok(bytes > 0 && bytes <= 10 * 1024, `Google Cloud logo too large: ${bytes} bytes`);
  });

  await step("/blog/ — first 4 icons are eager and remaining icons are lazy", async () => {
    const imgs = (await inspectImages("/blog/")).filter(i => i.isIcon);
    assert.ok(imgs.length > 4, "expected more than 4 blog icons");
    for (let i = 0; i < 4; i++) {
      assert.equal(imgs[i].loading, "eager", `blog icon #${i} should be eager`);
    }
    for (let i = 4; i < imgs.length; i++) {
      assert.equal(imgs[i].loading, "lazy", `blog icon #${i} should be lazy`);
    }
  });

  console.log("Hero images");

  const heroRoutes = [
    { path: "/blog/mi-recapitulacion-del-javascriptmas-de-scrimba/", maxBytes: 250 * 1024, maxCandidateW: 1800 },
    { path: "/blog/construyendo-mi-primer-skill-publico-para-claude-code-el-1on1/", maxBytes: 80 * 1024, maxCandidateW: 988 },
    { path: "/en/blog/my-recap-of-scrimbas-javascriptmas/", maxBytes: 250 * 1024, maxCandidateW: 1800 },
    { path: "/projects/bahiazul-website-v1/", maxBytes: 250 * 1024, maxCandidateW: 1800 },
    { path: "/en/projects/bahiazul-website-v1/", maxBytes: 250 * 1024, maxCandidateW: 1800 },
  ];

  for (const { path, maxBytes, maxCandidateW } of heroRoutes) {
    await step(`${path} — responsive eager LCP hero without .animate`, async () => {
      const imgs = await inspectImages(path);
      const hero = imgs[0];
      assert.ok(hero, `hero image not found on ${path}`);
      assert.ok(hero.complete && hero.naturalWidth > 0, `hero failed to load on ${path}`);
      assert.ok(hero.widthAttr && hero.heightAttr, `hero missing width/height on ${path}`);
      assert.equal(hero.loading, "eager", `hero should be eager on ${path}`);
      assert.equal(hero.fetchPriority, "high", `hero should have fetchpriority="high" on ${path}`);
      assert.equal(hero.inAnimate, false, `hero should not be inside .animate on ${path}`);
      assert.ok(hero.sizes.includes("600px"), `hero missing sizes on ${path}`);
      assert.ok(hero.srcset.includes("400w") && hero.srcset.includes("660w"), `hero missing responsive srcset on ${path}`);
      assert.ok(hero.avifSrcset.includes("400w") && hero.avifSrcset.includes("660w"), `hero missing AVIF srcset on ${path}`);

      const candidateWidths = Array.from(hero.avifSrcset.matchAll(/(\d+)w/g)).map(m => Number(m[1]));
      assert.equal(Math.max(...candidateWidths), maxCandidateW, `unexpected max srcset width on ${path}: ${candidateWidths}`);

      const bytes = getImageBytes(hero.currentSrc);
      assert.ok(bytes > 0 && bytes <= maxBytes, `hero too large on ${path}: ${bytes} bytes (max ${maxBytes})`);
    });
  }
} finally {
  await browser?.close();
  try { process.kill(-server.pid); } catch { /* already gone */ }
}

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll image checks passed");

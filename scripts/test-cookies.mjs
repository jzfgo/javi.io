// scripts/test-cookies.mjs
//
// Regression test for the custom cookie banner, direct GA4 loading,
// ClientRouter transitions, consent revocation, and immediate hero paint.
//
// Runs against the built site, so run `pnpm build` first.
//   node scripts/test-cookies.mjs
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const PORT = 4398;
const LOCAL = `http://localhost:${PORT}`;
// GA4 only loads on the production host, so pages are visited as javi.io while
// createContext() answers every request to it from the local preview server.
const BASE = "https://javi.io";
const GA_ID = "G-XC1PL1R71D";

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
      const res = await fetch(LOCAL);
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

  const createContext = async () => {
    const context = await browser.newContext();
    const requests = [];
    await context.route(/googletagmanager\.com|cookieyes\.com|google-analytics\.com/, async route => {
      requests.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "/* mocked analytics */",
      });
    });
    await context.route(`${BASE}/**`, async route => {
      try {
        const response = await route.fetch({ url: route.request().url().replace(BASE, LOCAL) });
        await route.fulfill({ response });
      } catch (err) {
        // Closing the context with a request in flight is expected. Report anything
        // else, since the step that needs the request would only show a timeout.
        if (!/closed|disposed/i.test(err.message)) {
          console.error(`Proxying ${route.request().url()} failed:`, err);
        }
      }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    return { context, page, requests };
  };

  async function navigateBy(page, action) {
    const from = await page.evaluate(() => {
      window.__pageLoaded = false;
      document.addEventListener("astro:page-load", () => { window.__pageLoaded = true; }, { once: true });
      return location.pathname;
    });
    await action();
    await page.waitForFunction(
      prev => window.__pageLoaded === true && location.pathname !== prev,
      from,
    );
  }

  const getPageViews = page => page.evaluate(() => {
    return (window.dataLayer || [])
      .map(item => Array.from(item))
      .filter(args => args[0] === "event" && args[1] === "page_view")
      .map(args => args[2]);
  });

  console.log("cookie banner & GA4");

  await step("first visit shows bilingual banner without loading GTM, CookieYes, or GA4", async () => {
    const { context, page, requests } = await createContext();
    try {
      await page.goto(`${BASE}/`);
      const esBanner = await page.evaluate(() => {
        const el = document.querySelector("#cookie-banner");
        return {
          visible: el ? el.checkVisibility() : false,
          accept: document.querySelector("#cookie-accept-button")?.textContent?.trim(),
          reject: document.querySelector("#cookie-reject-button")?.textContent?.trim(),
          policyHref: document.querySelector("[data-cookie-policy-link]")?.getAttribute("href"),
          hasGtm: document.documentElement.innerHTML.includes("GTM-N7RN8K79"),
        };
      });
      assert.equal(esBanner.visible, true, "ES banner should be visible on first visit");
      assert.equal(esBanner.accept, "Aceptar");
      assert.equal(esBanner.reject, "Rechazar");
      assert.equal(esBanner.policyHref, "/cookies/");
      assert.equal(esBanner.hasGtm, false, "GTM markup should be removed");
      assert.deepEqual(requests, [], `unexpected third-party requests: ${requests.join(", ")}`);

      await navigateBy(page, () => page.click("a[data-lang-switch]"));
      const enBanner = await page.evaluate(() => {
        const el = document.querySelector("#cookie-banner");
        return {
          visible: el ? el.checkVisibility() : false,
          accept: document.querySelector("#cookie-accept-button")?.textContent?.trim(),
          reject: document.querySelector("#cookie-reject-button")?.textContent?.trim(),
          policyHref: document.querySelector("[data-cookie-policy-link]")?.getAttribute("href"),
        };
      });
      assert.equal(enBanner.visible, true, "EN banner should stay visible after language switch");
      assert.equal(enBanner.accept, "Accept");
      assert.equal(enBanner.reject, "Reject");
      assert.equal(enBanner.policyHref, "/en/cookies/");
      assert.deepEqual(requests, []);
    } finally {
      await context.close();
    }
  });

  await step("banner links to bilingual cookie policy pages with canonical, hreflang, and inline trigger", async () => {
    const { context, page, requests } = await createContext();
    try {
      await page.goto(`${BASE}/`);
      await navigateBy(page, () => page.click("[data-cookie-policy-link]"));

      const esPolicy = await page.evaluate(() => ({
        pathname: location.pathname,
        canonical: document.querySelector("link[rel=\"canonical\"]")?.getAttribute("href"),
        hreflangEs: document.querySelector("link[rel=\"alternate\"][hreflang=\"es\"]")?.getAttribute("href"),
        hreflangEn: document.querySelector("link[rel=\"alternate\"][hreflang=\"en\"]")?.getAttribute("href"),
        hreflangDefault: document.querySelector("link[rel=\"alternate\"][hreflang=\"x-default\"]")?.getAttribute("href"),
        text: document.querySelector("main")?.textContent ?? "",
      }));
      assert.equal(esPolicy.pathname, "/cookies/");
      assert.equal(esPolicy.canonical, "https://javi.io/cookies/");
      assert.equal(esPolicy.hreflangEs, "https://javi.io/cookies/");
      assert.equal(esPolicy.hreflangEn, "https://javi.io/en/cookies/");
      assert.equal(esPolicy.hreflangDefault, "https://javi.io/cookies/");
      for (const expected of ["Javier Zapata", "javierzapata82@gmail.com", "_ga", "_ga_XC1PL1R71D", "Google Analytics 4"]) {
        assert.ok(esPolicy.text.includes(expected), `/cookies/ should mention ${expected}`);
      }

      await navigateBy(page, () => page.click("a[data-lang-switch]"));
      const enPolicy = await page.evaluate(() => ({
        pathname: location.pathname,
        canonical: document.querySelector("link[rel=\"canonical\"]")?.getAttribute("href"),
        hreflangEs: document.querySelector("link[rel=\"alternate\"][hreflang=\"es\"]")?.getAttribute("href"),
        hreflangEn: document.querySelector("link[rel=\"alternate\"][hreflang=\"en\"]")?.getAttribute("href"),
        hreflangDefault: document.querySelector("link[rel=\"alternate\"][hreflang=\"x-default\"]")?.getAttribute("href"),
        text: document.querySelector("main")?.textContent ?? "",
      }));
      assert.equal(enPolicy.pathname, "/en/cookies/");
      assert.equal(enPolicy.canonical, "https://javi.io/en/cookies/");
      assert.equal(enPolicy.hreflangEs, "https://javi.io/cookies/");
      assert.equal(enPolicy.hreflangEn, "https://javi.io/en/cookies/");
      assert.equal(enPolicy.hreflangDefault, "https://javi.io/cookies/");
      for (const expected of ["Cookie Policy", "Javier Zapata", "javierzapata82@gmail.com", "_ga", "_ga_XC1PL1R71D", "Google Analytics 4"]) {
        assert.ok(enPolicy.text.includes(expected), `/en/cookies/ should mention ${expected}`);
      }

      await page.click("#cookie-reject-button");
      await page.click("[data-cookie-settings-trigger]");
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), true);
      await page.keyboard.press("Escape");
      const afterInlineEsc = await page.evaluate(() => ({
        visible: document.querySelector("#cookie-banner")?.checkVisibility(),
        restoredToTrigger: document.activeElement?.hasAttribute("data-cookie-settings-trigger") ?? false,
      }));
      assert.equal(afterInlineEsc.visible, false);
      assert.equal(afterInlineEsc.restoredToTrigger, true, "Escape must return focus to inline cookie trigger");
      assert.deepEqual(requests, []);

      await page.click("[data-cookie-settings-trigger]");
      await page.click("#cookie-accept-button");
      const afterInlineAccept = await page.evaluate(() => ({
        visible: document.querySelector("#cookie-banner")?.checkVisibility(),
        restoredToTrigger: document.activeElement?.hasAttribute("data-cookie-settings-trigger") ?? false,
      }));
      assert.equal(afterInlineAccept.visible, false);
      assert.equal(afterInlineAccept.restoredToTrigger, true, "Accept must return focus to inline cookie trigger");

      await page.click("[data-cookie-settings-trigger]");
      await page.click("#cookie-reject-button");
      const afterInlineReject = await page.evaluate(() => ({
        visible: document.querySelector("#cookie-banner")?.checkVisibility(),
        restoredToTrigger: document.activeElement?.hasAttribute("data-cookie-settings-trigger") ?? false,
      }));
      assert.equal(afterInlineReject.visible, false);
      assert.equal(afterInlineReject.restoredToTrigger, true, "Reject must return focus to inline cookie trigger");

      await page.click("[data-cookie-settings-trigger]");
      await navigateBy(page, () => page.click("header a[href=\"/en/\"]"));
      assert.equal(
        await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()),
        false,
        "Banner must remain closed after navigating away from policy page",
      );
      await page.click("#cookie-settings-button");
      await page.keyboard.press("Escape");
      const afterFooterReopen = await page.evaluate(() => ({
        visible: document.querySelector("#cookie-banner")?.checkVisibility(),
        activeId: document.activeElement?.id,
      }));
      assert.equal(afterFooterReopen.visible, false);
      assert.equal(
        afterFooterReopen.activeId,
        "cookie-settings-button",
        "Reopening from footer after navigating away with an inline-opened banner must restore focus to #cookie-settings-button",
      );
    } finally {
      await context.close();
    }
  });

  await step("banner stays compact on mobile and smaller than hero paragraphs", async () => {
    const { context, page } = await createContext();
    await page.setViewportSize({ width: 412, height: 823 });
    try {
      for (const path of ["/", "/en/"]) {
        await page.goto(`${BASE}${path}`);
        const metrics = await page.evaluate(() => {
          const bannerRect = document.querySelector("#cookie-banner")?.getBoundingClientRect();
          const bannerPRect = document.querySelector("#cookie-banner p")?.getBoundingClientRect();
          const heroPs = Array.from(document.querySelectorAll("main article p"));
          const maxHeroPArea = heroPs.length > 0
            ? Math.max(...heroPs.map(p => {
                const r = p.getBoundingClientRect();
                return r.width * r.height;
              }))
            : 0;
          return {
            bannerHeight: bannerRect?.height ?? 0,
            bannerPArea: bannerPRect ? bannerPRect.width * bannerPRect.height : 0,
            heroPCount: heroPs.length,
            maxHeroPArea,
          };
        });
        assert.ok(metrics.heroPCount > 0, `${path}: expected at least one hero <p> matching "main article p"`);
        assert.ok(metrics.bannerHeight > 0 && metrics.bannerHeight <= 140, `${path}: banner height ${metrics.bannerHeight}px exceeds 140px`);
        assert.ok(
          metrics.bannerPArea > 0 && metrics.bannerPArea < metrics.maxHeroPArea,
          `${path}: banner <p> area (${metrics.bannerPArea}) must stay smaller than hero <p> area (${metrics.maxHeroPArea})`,
        );
      }
    } finally {
      await context.close();
    }
  });

  await step("above-the-fold hero on / and /en/ paints immediately without .animate", async () => {
    const { context, page } = await createContext();
    try {
      for (const path of ["/", "/en/"]) {
        await page.goto(`${BASE}${path}`);
        const hero = await page.evaluate(() => {
          const nodes = Array.from(document.querySelectorAll("main article h1, main article p"));
          return nodes.map(el => ({
            tag: el.tagName,
            hasAnimate: el.classList.contains("animate"),
            opacity: getComputedStyle(el).opacity,
          }));
        });
        assert.ok(hero.length >= 4, `expected hero heading + paragraphs on ${path}`);
        for (const node of hero) {
          assert.equal(node.hasAnimate, false, `${node.tag} on ${path} must not have .animate`);
          assert.equal(node.opacity, "1", `${node.tag} on ${path} must paint at opacity 1`);
        }
      }
    } finally {
      await context.close();
    }
  });

  await step("rejecting hides banner, persists across reload & navigation, and loads no GA4", async () => {
    const { context, page, requests } = await createContext();
    try {
      await page.goto(`${BASE}/`);
      await page.click("#cookie-reject-button");

      const afterReject = await page.evaluate(() => ({
        visible: document.querySelector("#cookie-banner")?.checkVisibility(),
        stored: localStorage.getItem("cookie-consent"),
        attr: document.documentElement.dataset.cookieConsent,
        activeTag: document.activeElement?.tagName,
      }));
      assert.equal(afterReject.visible, false);
      assert.equal(afterReject.stored, "rejected");
      assert.equal(afterReject.attr, "rejected");
      assert.equal(afterReject.activeTag, "MAIN", "first-visit reject must move focus to <main>");

      await page.reload();
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);

      await navigateBy(page, () => page.click("header a[href=\"/blog/\"]"));
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      assert.deepEqual(requests, []);
    } finally {
      await context.close();
    }
  });

  await step("reopening from footer and pressing Escape closes banner without changing stored choice", async () => {
    const { context, page } = await createContext();
    try {
      await page.goto(`${BASE}/`);
      await page.click("#cookie-reject-button");

      await page.click("#cookie-settings-button");
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), true);

      await page.keyboard.press("Escape");
      const afterEsc = await page.evaluate(() => ({
        visible: document.querySelector("#cookie-banner")?.checkVisibility(),
        stored: localStorage.getItem("cookie-consent"),
        activeId: document.activeElement?.id,
      }));
      assert.equal(afterEsc.visible, false);
      assert.equal(afterEsc.stored, "rejected");
      assert.equal(afterEsc.activeId, "cookie-settings-button");

      await page.click("#cookie-settings-button");
      await page.click("#cookie-accept-button");
      assert.equal(
        await page.evaluate(() => document.activeElement?.id),
        "cookie-settings-button",
        "accepting from reopened banner must restore focus to footer trigger",
      );

      await page.click("#cookie-settings-button");
      await page.click("#cookie-reject-button");
      assert.equal(
        await page.evaluate(() => document.activeElement?.id),
        "cookie-settings-button",
        "rejecting from reopened banner must restore focus to footer trigger",
      );
    } finally {
      await context.close();
    }
  });

  await step("accepting loads GA4 once and tracks ClientRouter page_views without duplicates", async () => {
    const { context, page, requests } = await createContext();
    try {
      await page.goto(`${BASE}/`);
      await page.click("#cookie-accept-button");

      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      assert.equal(await page.evaluate(() => localStorage.getItem("cookie-consent")), "accepted");
      assert.equal(await page.evaluate(() => document.activeElement?.tagName), "MAIN", "first-visit accept must move focus to <main>");
      assert.deepEqual(requests, [`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`]);

      let views = await getPageViews(page);
      assert.equal(views.length, 1);
      assert.equal(views[0].page_path, "/");

      await navigateBy(page, () => page.click("header a[href=\"/blog/\"]"));
      assert.equal(requests.length, 1, "gtag.js must only be injected once");
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      views = await getPageViews(page);
      assert.equal(views.length, 2);
      assert.equal(views[1].page_path, "/blog/");

      await navigateBy(page, () => page.click("a[data-lang-switch]"));
      assert.equal(requests.length, 1);
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      views = await getPageViews(page);
      assert.equal(views.length, 3);
      assert.equal(views[2].page_path, "/en/blog/");

      await page.reload();
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.cookieConsent), "accepted");
      assert.equal(requests.length, 2, "reloaded page should load gtag.js once");
      views = await getPageViews(page);
      assert.equal(views.length, 1, "reloaded page should record one page_view");
      assert.equal(views[0].page_path, "/en/blog/");
    } finally {
      await context.close();
    }
  });

  await step("accepting on localhost keeps the banner working but never loads GA4", async () => {
    const { context, page, requests } = await createContext();
    try {
      await page.goto(`${LOCAL}/`);
      await page.click("#cookie-accept-button");
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      assert.equal(await page.evaluate(() => localStorage.getItem("cookie-consent")), "accepted");

      await navigateBy(page, () => page.click("header a[href=\"/blog/\"]"));
      await page.reload({ waitUntil: "networkidle" });

      assert.deepEqual(requests, [], `unexpected analytics requests: ${requests.join(", ")}`);
      assert.equal(await page.evaluate(() => window.gaInitialized), undefined);
      assert.deepEqual(await getPageViews(page), []);
    } finally {
      await context.close();
    }
  });

  await step("revoking consent disables GA4, clears _ga cookies, and stops further page_views", async () => {
    const { context, page } = await createContext();
    try {
      await page.goto(`${BASE}/`);
      await page.click("#cookie-accept-button");

      await page.evaluate(() => {
        document.cookie = "_ga=GA1.1.123456.7890; path=/";
        document.cookie = "_ga_XC1PL1R71D=GS1.1.987654; path=/";
      });

      await page.click("#cookie-settings-button");
      await page.click("#cookie-reject-button");

      const revoked = await page.evaluate(id => ({
        disabled: window[`ga-disable-${id}`],
        cookies: document.cookie,
        stored: localStorage.getItem("cookie-consent"),
      }), GA_ID);
      assert.equal(revoked.disabled, true);
      assert.equal(revoked.stored, "rejected");
      assert.equal(revoked.cookies.includes("_ga="), false, `expected _ga cleared, got: ${revoked.cookies}`);
      assert.equal(revoked.cookies.includes("_ga_XC1PL1R71D="), false, `expected _ga_* cleared, got: ${revoked.cookies}`);

      const countBeforeNav = (await getPageViews(page)).length;
      await navigateBy(page, () => page.click("header a[href=\"/blog/\"]"));
      const countAfterNav = (await getPageViews(page)).length;
      assert.equal(countAfterNav, countBeforeNav, "no page_view should fire after consent is revoked");
    } finally {
      await context.close();
    }
  });

  await step("re-accepting after a reject in the same session resumes tracking without re-injecting gtag.js", async () => {
    const { context, page, requests } = await createContext();
    try {
      await page.goto(`${BASE}/`);
      await page.click("#cookie-accept-button");
      assert.equal(requests.length, 1);
      assert.equal((await getPageViews(page)).length, 1);

      await page.click("#cookie-settings-button");
      await page.click("#cookie-reject-button");
      assert.equal(await page.evaluate(id => window[`ga-disable-${id}`], GA_ID), true);

      await page.click("#cookie-settings-button");
      await page.click("#cookie-accept-button");
      assert.equal(await page.evaluate(id => window[`ga-disable-${id}`], GA_ID), false, "ga-disable must reset on re-accept");
      assert.equal(requests.length, 1, "re-accepting must not inject a second gtag.js script");
      assert.equal((await getPageViews(page)).length, 2, "re-accepting must send a page_view");

      await navigateBy(page, () => page.click("header a[href=\"/blog/\"]"));
      const views = await getPageViews(page);
      assert.equal(views.length, 3, "subsequent navigation must resume page_view tracking");
      assert.equal(views[2].page_path, "/blog/");
    } finally {
      await context.close();
    }
  });

  await step("cross-tab consent changes sync banner visibility and GA4 state", async () => {
    const { context, page: pageA } = await createContext();
    const pageB = await context.newPage();
    pageB.setDefaultTimeout(5000);
    try {
      await pageA.goto(`${BASE}/`);
      await pageB.goto(`${BASE}/`);
      assert.equal(await pageA.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), true);
      assert.equal(await pageB.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), true);

      // Accepting in tab B immediately hides the banner in tab A via the storage event
      await pageB.click("#cookie-accept-button");
      await pageA.waitForFunction(() => document.documentElement.dataset.cookieConsent === "accepted");
      assert.equal(await pageA.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);

      // Simulate stale dataset before ClientRouter navigation to verify astro:before-swap re-reads storage
      await pageA.evaluate(() => {
        document.documentElement.dataset.cookieConsent = "pending";
      });
      await navigateBy(pageA, () => pageA.click("header a[href=\"/blog/\"]"));
      assert.equal(await pageA.evaluate(() => document.documentElement.dataset.cookieConsent), "accepted");
      assert.equal(await pageA.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      assert.equal((await getPageViews(pageA)).length, 1);

      // Rejecting in tab B disables GA4 and stops tracking in tab A
      await pageA.evaluate(() => {
        document.cookie = "_ga=GA1.1.555555.6666; path=/";
      });
      await pageB.click("#cookie-settings-button");
      await pageB.click("#cookie-reject-button");
      await pageA.waitForFunction(id => window[`ga-disable-${id}`] === true, GA_ID);
      const afterCrossTabReject = await pageA.evaluate(() => ({
        attr: document.documentElement.dataset.cookieConsent,
        cookies: document.cookie,
      }));
      assert.equal(afterCrossTabReject.attr, "rejected");
      assert.equal(afterCrossTabReject.cookies.includes("_ga="), false, "cross-tab reject must clear _ga cookies");

      await navigateBy(pageA, () => pageA.click("header a[href=\"/projects/\"]"));
      assert.equal((await getPageViews(pageA)).length, 1, "no page_view after cross-tab reject");
    } finally {
      await context.close();
    }
  });

  await step("banner works gracefully when localStorage throws", async () => {
    const { context, page } = await createContext();
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => { throw new Error("blocked"); };
      Storage.prototype.setItem = () => { throw new Error("blocked"); };
    });
    try {
      await page.goto(`${BASE}/`);
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), true);
      await page.click("#cookie-reject-button");
      assert.equal(await page.evaluate(() => document.querySelector("#cookie-banner")?.checkVisibility()), false);
      assert.deepEqual(errors, [], `unexpected page errors: ${errors.join("; ")}`);
    } finally {
      await context.close();
    }
  });

  await step("accepting still tracks page_views when localStorage.setItem throws QuotaExceededError", async () => {
    const { context, page, requests } = await createContext();
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException("quota exceeded", "QuotaExceededError"); };
    });
    try {
      await page.goto(`${BASE}/`);
      await page.click("#cookie-accept-button");
      assert.deepEqual(requests, [`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`]);
      const views = await getPageViews(page);
      assert.equal(views.length, 1, "initial page_view must still fire when setItem throws");
      assert.equal(views[0].page_path, "/");

      await navigateBy(page, () => page.click("header a[href=\"/blog/\"]"));
      const viewsAfterNav = await getPageViews(page);
      assert.equal(viewsAfterNav.length, 2, "subsequent SPA page_view must still fire when setItem throws");
    } finally {
      await context.close();
    }
  });

  await step("no-JS hides banner and settings triggers while keeping footer policy link visible", async () => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(`${LOCAL}/`);
      const vis = await page.evaluate(() => ({
        banner: document.querySelector("#cookie-banner")?.checkVisibility(),
        footerBtn: document.querySelector("#cookie-settings-button")?.checkVisibility(),
        footerPolicyVisible: document.querySelector("[data-footer-cookie-policy]")?.checkVisibility(),
        footerPolicyHref: document.querySelector("[data-footer-cookie-policy]")?.getAttribute("href"),
      }));
      assert.equal(vis.banner, false);
      assert.equal(vis.footerBtn, false, "footer Cookie settings button must be hidden when JS is disabled");
      assert.equal(vis.footerPolicyVisible, true, "footer cookie policy link must remain visible when JS is disabled");
      assert.equal(vis.footerPolicyHref, "/cookies/");

      await page.goto(`${LOCAL}/en/`);
      const enVis = await page.evaluate(() => ({
        footerPolicyVisible: document.querySelector("[data-footer-cookie-policy]")?.checkVisibility(),
        footerPolicyHref: document.querySelector("[data-footer-cookie-policy]")?.getAttribute("href"),
      }));
      assert.equal(enVis.footerPolicyVisible, true, "EN footer cookie policy link must remain visible when JS is disabled");
      assert.equal(enVis.footerPolicyHref, "/en/cookies/");

      await page.goto(`${LOCAL}/cookies/`);
      assert.equal(
        await page.evaluate(() => document.querySelector("[data-cookie-settings-trigger]")?.checkVisibility()),
        false,
        "inline cookie settings trigger must be hidden when JS is disabled",
      );
    } finally {
      await context.close();
    }
  });
} finally {
  await browser?.close();
  try { process.kill(-server.pid); } catch { /* already gone */ }
}

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll cookie banner checks passed");

import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
import { computeCvMeta } from "./scripts/cv-meta.mjs";
import { getPublishedSlugs, getSitemapLastmodMap } from "./scripts/sitemap-meta.mjs";

const SITE_URL = "https://javi.io";
const { hash: CV_HASH, updated: CV_UPDATED } = computeCvMeta();
let sitemapLastmodMap;

// One redirect per post: Astro requires a dynamic destination to match a route pattern, which
// drops the trailing slash and adds an extra hop on GitHub Pages.
const legacyBlogRedirects = Object.fromEntries(
  getPublishedSlugs("blog-es").map((slug) => [`/es/blog/${slug}`, `/blog/${slug}/`]),
);

export default defineConfig({
  site: SITE_URL,
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !/\/cv\/?$/.test(page),
      serialize(item) {
        sitemapLastmodMap ??= getSitemapLastmodMap(SITE_URL);
        const lastmod = sitemapLastmodMap.get(item.url);
        return lastmod ? { ...item, lastmod } : item;
      },
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: "github-dark",
      transformers: [
        {
          name: "accessible-comment-contrast",
          tokens(lines) {
            for (const line of lines) {
              for (const token of line) {
                if (token.color?.toLowerCase() === "#6a737d") {
                  token.color = "#959da5";
                }
              }
            }
          },
        },
      ],
    },
  },
  redirects: {
    "/diez-cosas-que-he-aprendido-tras-tres-anos-yendo-al-gimnasio":
      "/blog/diez-cosas-que-he-aprendido-tras-tres-anos-yendo-al-gimnasio/",
    "/my-recap-of-scrimba's-javascriptmas":
      "/en/blog/my-recap-of-scrimbas-javascriptmas/",
    "/servicios-de-pago-ofrecidos-gratuitamente-debido-al-coronavirus-covid-19":
      "/blog/servicios-de-pago-ofrecidos-gratuitamente-debido-al-coronavirus-covid-19/",
    "/hola-mundo!": "/blog/hola-mundo/",
    "/authors/javier-zapata": "/",
    "/es": "/",
    "/es/projects": "/projects/",
    "/es/blog": "/blog/",
    ...legacyBlogRedirects,
    "/work/bahiazul": "/work/",
    "/work/fly-fut": "/work/",
    "/work/interacso": "/work/",
    "/work/neolabels": "/work/",
    "/work/piensa-diferente": "/work/",
    "/work/sharemusic": "/work/",
    "/en/work/bahiazul": "/en/work/",
    "/en/work/fly-fut": "/en/work/",
    "/en/work/interacso": "/en/work/",
    "/en/work/neolabels": "/en/work/",
    "/en/work/piensa-diferente": "/en/work/",
    "/en/work/sharemusic": "/en/work/",
  },
  vite: {
    plugins: [tailwindcss()],
    define: {
      "import.meta.env.PUBLIC_CV_HASH": JSON.stringify(CV_HASH),
      "import.meta.env.PUBLIC_CV_UPDATED": JSON.stringify(CV_UPDATED),
    },
    resolve: {
      alias: {
        "@cv": resolve("./src/cv"),
      },
    },
  },
  i18n: {
    defaultLocale: "es",
    locales: ["es", "en"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
});

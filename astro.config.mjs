import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
import { computeCvMeta } from "./scripts/cv-meta.mjs";

const { hash: CV_HASH, updated: CV_UPDATED } = computeCvMeta();

export default defineConfig({
  site: "https://javi.io",
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.endsWith("/cv/"),
    }),
  ],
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

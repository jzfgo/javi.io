import { AUTHOR, HOME_EN, HOME_ES, SITE, SOCIALS } from "@consts";

export type Locale = "es" | "en";
export type JsonLd = Record<string, unknown>;

export function getSiteBase(site?: URL): string {
  return (site?.href ?? "https://javi.io/").replace(/\/$/, "");
}

export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function toAbsoluteUrl(pathOrUrl: string, siteBase: string): string {
  return new URL(pathOrUrl, `${siteBase}/`).href;
}

function buildAuthor(siteBase: string) {
  return {
    "@type": "Person",
    "@id": `${siteBase}/#person`,
    name: AUTHOR.NAME,
    url: `${siteBase}/`,
  };
}

export function buildPersonJsonLd({
  siteBase,
  locale,
}: {
  siteBase: string;
  locale: Locale;
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${siteBase}/#person`,
    name: AUTHOR.NAME,
    alternateName: AUTHOR.ALTERNATE_NAMES,
    url: `${siteBase}/`,
    jobTitle: locale === "es" ? AUTHOR.JOB_TITLE_ES : AUTHOR.JOB_TITLE_EN,
    description: locale === "es" ? HOME_ES.DESCRIPTION : HOME_EN.DESCRIPTION,
    image: toAbsoluteUrl(AUTHOR.AVATAR, siteBase),
    worksFor: {
      "@type": "Organization",
      name: AUTHOR.EMPLOYER.NAME,
      url: AUTHOR.EMPLOYER.URL,
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: AUTHOR.LOCATION.LOCALITY,
      addressCountry: AUTHOR.LOCATION.COUNTRY,
    },
    knowsAbout: AUTHOR.KNOWS_ABOUT,
    knowsLanguage: ["es", "en"],
    sameAs: SOCIALS.map((social) => social.HREF),
  };
}

export function buildWebSiteJsonLd({
  siteBase,
  locale,
}: {
  siteBase: string;
  locale: Locale;
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteBase}/#website`,
    name: SITE.NAME,
    alternateName: ["javi.io", SITE.TAGLINE],
    url: locale === "es" ? `${siteBase}/` : `${siteBase}/en/`,
    description: locale === "es" ? HOME_ES.DESCRIPTION : HOME_EN.DESCRIPTION,
    inLanguage: locale,
    author: buildAuthor(siteBase),
  };
}

export function buildBlogPostingJsonLd({
  siteBase,
  locale,
  url,
  title,
  description,
  datePublished,
  dateModified,
  image,
}: {
  siteBase: string;
  locale: Locale;
  url: string;
  title: string;
  description: string;
  datePublished: Date;
  dateModified?: Date;
  image?: string;
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description,
    datePublished: datePublished.toISOString(),
    ...(dateModified ? { dateModified: dateModified.toISOString() } : {}),
    inLanguage: locale,
    image: toAbsoluteUrl(image ?? "/og-image.jpg", siteBase),
    author: buildAuthor(siteBase),
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
  };
}

export function buildProjectJsonLd({
  siteBase,
  locale,
  url,
  title,
  description,
  date,
  image,
  demoURL,
  repoURL,
  skills,
}: {
  siteBase: string;
  locale: Locale;
  url: string;
  title: string;
  description: string;
  date: Date;
  image?: string;
  demoURL?: string;
  repoURL?: string;
  skills?: string[];
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": repoURL ? "SoftwareSourceCode" : "CreativeWork",
    name: title,
    description,
    url: demoURL ?? url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    dateCreated: date.toISOString(),
    inLanguage: locale,
    image: toAbsoluteUrl(image ?? "/og-image.jpg", siteBase),
    author: buildAuthor(siteBase),
    ...(repoURL ? { codeRepository: repoURL } : {}),
    ...(skills && skills.length > 0 ? { keywords: skills } : {}),
  };
}

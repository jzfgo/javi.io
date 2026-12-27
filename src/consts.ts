import type { Metadata, Site, Socials } from "@types";

export const GA_MEASUREMENT_ID = "G-XC1PL1R71D";

export const SITE: Site = {
  NAME: "Javier Zapata",
  TAGLINE: "Hic sunt dracones",
  EMAIL: "javierzapata82@gmail.com",
  NUM_POSTS_ON_HOMEPAGE: 2,
  NUM_WORKS_ON_HOMEPAGE: 2,
  NUM_PROJECTS_ON_HOMEPAGE: 2,
};

export const AUTHOR = {
  NAME: "Javier Zapata",
  ALTERNATE_NAMES: ["Javi Zapata", "jzfgo"],
  JOB_TITLE_EN: "Software Developer & Tech Lead",
  JOB_TITLE_ES: "Desarrollador & Tech Lead",
  H1_EN: "Hi, I’m Javier Zapata.",
  H1_ES: "Hola, soy Javier Zapata.",
  BIO_EN:
    "I’m a full-stack and AI developer, tech lead at Interacso in Madrid, and recovering designer who has been shipping things for more than 20 years. Still learning, though.",
  BIO_ES:
    "Soy desarrollador full stack y de IA, tech lead en Interacso (Madrid) y diseñador en rehabilitación que lleva más de 20 años lanzando cosas. Aun así, sigo aprendiendo.",
  PRODUCT_EN:
    "I'm passionate about building products people actually want to use, not just software that technically works.",
  PRODUCT_ES:
    "Me apasiona construir productos que la gente quiera usar, no solo software que técnicamente funcione.",
  BRIDGE_EN:
    "Here you’ll find what I’m working on, what I’ve built, and the occasional write-up about code, AI, and tooling.",
  BRIDGE_ES:
    "Aquí encontrarás en qué trabajo, qué he construido y algún que otro artículo sobre código, IA y herramientas.",
  AVATAR: "/avatar.jpg",
  // Keep in sync with the current job in src/content/work-*; BIO_* names it too.
  EMPLOYER: { NAME: "Interacso", URL: "https://interacso.com/" },
  LOCATION: { LOCALITY: "Madrid", COUNTRY: "ES" },
  KNOWS_ABOUT: [
    "Full-stack web development",
    "Software architecture",
    "Technical leadership",
    "AI engineering",
    "AI agent skills",
    "TypeScript",
    "Next.js",
    "Payload CMS",
  ],
};

export const HOME_EN: Metadata = {
  TITLE: `${AUTHOR.NAME} — ${AUTHOR.JOB_TITLE_EN}`,
  DESCRIPTION:
    "Developer, tech lead, recovering designer. 20 years shipping things.",
};

export const HOME_ES: Metadata = {
  TITLE: `${AUTHOR.NAME} — ${AUTHOR.JOB_TITLE_ES}`,
  DESCRIPTION:
    "Desarrollador, tech lead, diseñador en rehabilitación. 20 años construyendo cosas.",
};

export const BLOG_EN: Metadata = {
  TITLE: "Blog on code, AI and tooling",
  DESCRIPTION: "Posts on tech, design, and whatever else.",
  TAGLINE: "Rambling.",
};

export const BLOG_ES: Metadata = {
  TITLE: "Blog sobre código, IA y herramientas",
  DESCRIPTION: "Posts sobre tecnología, diseño y lo que sea.",
  TAGLINE: "Divagando.",
};

export const WORK_EN: Metadata = {
  TITLE: "Work experience as a developer and tech lead",
  DESCRIPTION: "Where I have worked and what I have done.",
};

export const WORK_ES: Metadata = {
  TITLE: "Experiencia como desarrollador y tech lead",
  DESCRIPTION: "Dónde he trabajado y qué he hecho.",
};

export const PROJECTS_EN: Metadata = {
  TITLE: "Web, app and AI projects",
  DESCRIPTION:
    "A collection of my projects, with links to repositories and demos.",
};

export const PROJECTS_ES: Metadata = {
  TITLE: "Proyectos web, apps e IA",
  DESCRIPTION:
    "Una colección de mis proyectos, con enlaces a repositorios y demos.",
};

export const CREDITS_EN: Metadata = {
  TITLE: "Credits",
  DESCRIPTION:
    "Acknowledgements and attribution for third-party work used in this site.",
};

export const CREDITS_ES: Metadata = {
  TITLE: "Créditos",
  DESCRIPTION:
    "Agradecimientos y atribución del trabajo de terceros utilizado en este sitio.",
};

export const COOKIES_EN: Metadata = {
  TITLE: "Cookie Policy",
  DESCRIPTION:
    "Information about the cookies and browser storage used on javi.io and how to manage your consent.",
};

export const COOKIES_ES: Metadata = {
  TITLE: "Política de cookies",
  DESCRIPTION:
    "Información sobre las cookies y el almacenamiento local utilizados en javi.io y cómo gestionar tu consentimiento.",
};

export const COOKIES_LAST_UPDATED = {
  es: "18 de diciembre de 2026",
  en: "December 18, 2026",
} as const;

export const SOCIALS: Socials = [
  { NAME: "linkedin", HREF: "https://www.linkedin.com/in/jzfgo" },
  { NAME: "github", HREF: "https://github.com/jzfgo" },
  { NAME: "twitter", HREF: "https://twitter.com/jzfgo" },
  { NAME: "instagram", HREF: "https://instagram.com/jzfgo" },
];

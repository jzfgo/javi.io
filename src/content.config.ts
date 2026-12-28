import { file, glob } from "astro/loaders";
import type { Loader } from "astro/loaders";
import { resolve } from "node:path";
import { withGitUpdatedDate } from "../scripts/editorial-date.mjs";
import { defineCollection, type SchemaContext } from "astro:content";
import { z } from "zod";

// Fills `updatedDate` from editorial git commits when the frontmatter has none (JAV-394).
function withEditorialUpdatedDate(loader: Loader): Loader {
  return {
    ...loader,
    load: (context) =>
      loader.load({
        ...context,
        parseData: (props) =>
          context.parseData({
            ...props,
            data: withGitUpdatedDate(
              props.data,
              props.filePath ? resolve(props.filePath) : undefined,
            ),
          }),
      }),
  };
}

const blogSchema = ({ image }: SchemaContext) =>
  z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    // Only used to pick related posts; not rendered.
    tags: z.array(z.string()).optional(),
    // Highlighted on the homepage; if several are set, the most recent wins.
    featured: z.boolean().optional(),
    draft: z.boolean().optional(),
    translationKey: z.string().optional(),
    hero: image().optional(),
  }).refine(d => !d.updatedDate || d.updatedDate > d.date, {
    message: "updatedDate must be later than date",
    path: ["updatedDate"],
  });

const blogEs = defineCollection({
  loader: withEditorialUpdatedDate(glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog-es" })),
  schema: blogSchema,
});
const blogEn = defineCollection({
  loader: withEditorialUpdatedDate(glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog-en" })),
  schema: blogSchema,
});

const workSchema = z.object({
  company: z.string(),
  role: z.string(),
  dateStart: z.coerce.date(),
  dateEnd: z.union([
    z.string().refine(s => ["current", "actualidad"].includes(s.trim().toLowerCase())),
    z.coerce.date(),
  ]),
  location: z.string().optional(),
  bullets: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
  include: z
    .object({
      cv: z.boolean().default(true),
      web: z.boolean().default(true),
    })
    .default({ cv: true, web: true }),
});

const workEs = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/work-es" }),
  schema: workSchema,
});
const workEn = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/work-en" }),
  schema: workSchema,
});

const projectsSchema = ({ image }: SchemaContext) =>
  z.object({
    title: z.string(),
    // Descriptive <title>; cards, H1 and JSON-LD keep the short `title`.
    seoTitle: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    type: z.enum(["personal", "professional"]),
    draft: z.boolean().optional(),
    demoURL: z.string().optional(),
    repoURL: z.string().optional(),
    translationKey: z.string().optional(),
    hero: image().optional(),
    skills: z.array(z.string()).optional(),
  });

const projectsEs = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects-es" }),
  schema: projectsSchema,
});
const projectsEn = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects-en" }),
  schema: projectsSchema,
});

const education = defineCollection({
  loader: file("src/content/education/public.json"),
  schema: z.object({
    institution: z.string(),
    degree: z.string(),
    date: z.coerce.date(),
    credentialUrl: z.string().url().optional(),
    skills: z.array(z.string()).optional(),
    include: z
      .object({
        cv: z.boolean().optional(),
        web: z.boolean().optional(),
      })
      .optional(),
  }),
});

export const collections = {
  "blog-es": blogEs,
  "blog-en": blogEn,
  "work-es": workEs,
  "work-en": workEn,
  "projects-es": projectsEs,
  "projects-en": projectsEn,
  education: education,
};

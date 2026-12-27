import type { ImageMetadata } from "astro";
import type { CollectionEntry } from "astro:content";
import { getIconMap, idToSlug } from "@lib/utils";

type IconEntry = CollectionEntry<"blog-es" | "blog-en" | "projects-es" | "projects-en">;

// import.meta.glob only accepts literal patterns, so each section needs its own call.
const blogIcons = getIconMap(import.meta.glob<{ default: ImageMetadata }>("/src/assets/blog/*/icon.*", { eager: true }));
const projectIcons = getIconMap(import.meta.glob<{ default: ImageMetadata }>("/src/assets/projects/*/icon.*", { eager: true }));

// Icon folders are named after the translationKey, shared by both languages.
export function getEntryIcon(entry: IconEntry): ImageMetadata | undefined {
  const icons = entry.collection.startsWith("blog-") ? blogIcons : projectIcons;
  return icons[entry.data.translationKey ?? idToSlug(entry.id)];
}

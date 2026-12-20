// Legacy URL from before the default locale became ES (#14): Spanish lived under /es/.
// Old pages and feed readers still request /es/rss.xml, so serve the same Spanish feed
// here; an Astro redirect would emit an HTML meta-refresh that feed readers don't follow.
export { GET } from "../rss.xml";

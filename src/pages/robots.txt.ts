import type { APIRoute } from "astro";

const sitemapUrl = new URL("sitemap-index.xml", import.meta.env.SITE ?? "https://javi.io").href;

const robotsTxt = `
# Default: allow search engines and live AI retrieval; opt out of model training
# except for the crawlers explicitly allowed below
User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Allow: /cv/$
Disallow: /cv/
Allow: /en/cv/$
Disallow: /en/cv/

# AI search & user-triggered browsing agents (allowed)
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: MistralAI-User
User-agent: DuckAssistBot
User-agent: Meta-ExternalFetcher
Allow: /
Allow: /cv/$
Disallow: /cv/
Allow: /en/cv/$
Disallow: /en/cv/

# AI model training crawlers (allowed: OpenAI, Anthropic and Google)
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /
Allow: /cv/$
Disallow: /cv/
Allow: /en/cv/$
Disallow: /en/cv/

# Other AI model training crawlers (blocked)
User-agent: anthropic-ai
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: Meta-ExternalAgent
User-agent: FacebookBot
User-agent: Bytespider
User-agent: Amazonbot
User-agent: cohere-ai
User-agent: Diffbot
User-agent: AI2Bot
User-agent: ImagesiftBot
User-agent: Omgilibot
User-agent: Omgili
User-agent: Webzio-Extended
User-agent: Timpibot
User-agent: PanguBot
User-agent: PetalBot
Disallow: /

Sitemap: ${sitemapUrl}
`.trim() + "\n";

export const GET: APIRoute = () => {
  return new Response(robotsTxt, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};

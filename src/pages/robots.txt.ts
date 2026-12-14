import type { APIRoute } from "astro";
import { STAGING } from "astro:env/server";

// Staging builds stay crawlable so search engines can see the noindex tag
// in the page. Blocking them here would hide it, and a linked page could
// still be listed without its content.
export const GET: APIRoute = ({ site }) =>
	new Response(
		STAGING
			? "User-agent: *\nAllow: /\n"
			: `User-agent: *\nAllow: /\n\nSitemap: ${new URL("sitemap.xml", site)}\n`,
		{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
	);

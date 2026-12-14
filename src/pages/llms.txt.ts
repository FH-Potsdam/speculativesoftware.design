// A plain text overview of the website for language models and agents
// (https://llmstxt.org), built from the same data as the page.
import type { APIRoute } from "astro";
import { exhibition, studio } from "../data/site";

export const GET: APIRoute = ({ site }) => {
	const { name, street, postalCode, city, country } = exhibition.venue;
	const countryName = new Intl.DisplayNames(["en"], { type: "region" }).of(country);

	const text = `# ${exhibition.title}

> Exhibition by the ${studio.title} (${studio.university}), ${exhibition.startDate} to ${exhibition.endDate} in ${city}.

- Dates: ${exhibition.startDate} to ${exhibition.endDate}
- Venue: ${name}, ${street}, ${postalCode} ${city}, ${countryName}

## The exhibition

${exhibition.description}

## The studio

${studio.description}

## Links

- [Website](${site}): ${exhibition.title}
`;

	return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};

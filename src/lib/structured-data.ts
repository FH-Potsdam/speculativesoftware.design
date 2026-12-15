// Facts about the exhibition in the schema.org vocabulary (JSON-LD), which
// search engines and agents read without having to interpret the layout.
import { exhibition, site, studio } from "../data/site";
import { plainText } from "./rich-text";

export function exhibitionData(siteUrl: URL) {
	const { name, street, postalCode, city, country } = exhibition.venue;

	return {
		"@context": "https://schema.org",
		"@type": "ExhibitionEvent",
		name: exhibition.title,
		description: plainText(exhibition.description),
		url: siteUrl.href,
		image: new URL(site.image.path, siteUrl).href,
		inLanguage: "en",
		startDate: exhibition.startDate,
		endDate: exhibition.endDate,
		eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
		eventStatus: "https://schema.org/EventScheduled",
		location: {
			"@type": "Place",
			name,
			address: {
				"@type": "PostalAddress",
				streetAddress: street,
				postalCode,
				addressLocality: city,
				addressCountry: country,
			},
		},
		organizer: {
			"@type": "Organization",
			name: studio.title,
			description: plainText(studio.description),
			parentOrganization: { "@type": "CollegeOrUniversity", name: studio.university },
		},
	};
}

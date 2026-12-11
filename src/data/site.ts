// All texts and facts of the website. The page, its metadata, /llms.txt and
// /sitemap.xml are built from this file.

const title = "Fork the Future: Software as a Designed Medium";

export const exhibition = {
	title,
	/** As shown in the middle row */
	dates: "23.01. – 31.01.27",
	/** The same days for machines (ISO 8601) */
	startDate: "2027-01-23",
	endDate: "2027-01-31",
	venue: {
		name: "erstererster",
		street: "Pappelallee 69",
		postalCode: "10437",
		city: "Berlin",
		country: "DE",
	},
	description:
		'The exhibition "Fork the Future: Software as a Designed Medium" explores software as the most dominant medium of our time. We continue to harvest software with little acknowledgement of its societal impacts. Every piece of data, every interface, every algorithm and platform carries biased assumptions that determine our digital interactions, worldview and behavior, and yet, these assumptions are rarely challenged. Software is as society-shaping as our very own use of it. No app, no design, no interaction is neutral.',
};

export const studio = {
	title: "M.A. Speculative Software Studio",
	university: "University of Applied Sciences Potsdam",
	description:
		"The Y25 Studio for Speculative Software is a Design Master's program led by Prof. Boris Müller at the University of Applied Sciences Potsdam, GER. The studio's students are exhibiting their projects on design research artifacts.",
};

/** The preview image of a shared link */
export interface ShareImage {
	/** Path of a file in public/, such as "/og-image.png" */
	path: string;
	width: number;
	height: number;
	alt: string;
}

export const site = {
	/** Browser tab and search results */
	title,
	name: "Fork the Future",
	// TODO: provisional, replace with the final meta description
	description:
		"An exhibition by the M.A. Speculative Software Studio on software as a designed medium. 23–31 January 2027 at erstererster, Pappelallee 69, Berlin.",
	image: {
		path: "/og-image.png",
		width: 1200,
		height: 630,
		alt: "Fork the Future, 23.01. – 31.01.27, M.A. Speculative Software Studio, in white on blue and white gradient rows",
	} as ShareImage | undefined,
};

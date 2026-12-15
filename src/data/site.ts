// All texts and facts of the website. The page, its metadata, /llms.txt and
// /sitemap.xml are built from this file.

const title = "Fork the Future: Software as a Designed Medium";

export const exhibition = {
	title,
	/** As shown in the middle row */
	dates: "22.01.–31.01.2027",
	/** The same days for machines (ISO 8601) */
	startDate: "2027-01-22",
	endDate: "2027-01-31",
	venue: {
		name: "erstererster",
		street: "Pappelallee 69",
		postalCode: "10437",
		city: "Berlin",
		country: "DE",
	},
	description:
		"“Fork the Future: Software as a Designed Medium” is an exhibition that explores software as the most dominant medium of our time. We continue to harvest software with little acknowledgement of its societal impacts.\n\nEvery piece of data, every interface, every algorithm and platform carries biased assumptions that determine our digital interactions, worldview and behavior, and yet, these assumptions are rarely challenged. Software is as society-shaping as our very own use of it. No app, no design, no interaction is neutral. The exhibition showcases ongoing research and design projects from students of M.A programme, Speculative Software Design Studio at University of Applied Sciences, Potsdam.",
};

export const studio = {
	title: "M.A. Speculative Software Studio",
	university: "University of Applied Sciences Potsdam",
	description:
		"The [Master Studio Speculative Software](https://interface.fh-potsdam.de/ma-speculative-software/) at the [Design Department](https://www.fh-potsdam.de/en/study-further-education/departments/design-department) of the [Fachhochschule Potsdam](https://www.fh-potsdam.de/en) is dedicated to the design and exploration of creative, experimental software user interfaces. It is part of a full-time two-year Master programme led by Prof. Boris Müller.",
};

/** The button that switches the noise on and off */
export const soundSwitch = {
	on: "Turn Noise On",
	/** While the noise plays */
	off: "Turn Noise Off",
};

/** Links to the university's imprint and privacy policy, in the top row */
export const legalLinks = [
	{ text: "Imprint", href: "https://www.fh-potsdam.de/impressum" },
	{ text: "Privacy", href: "https://www.fh-potsdam.de/datenschutz" },
];

/** The preview image of a shared link */
interface ShareImage {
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
	description:
		"Exhibition “Fork the Future: Software as a Designed Medium” explores software as the dominant medium of our time. Open 22.01.–31.01.2027 at Galerie erstererster, Berlin.",
	image: {
		path: "/og-image.png",
		width: 1200,
		height: 630,
		alt: "Exhibition “Fork the Future: Software as a Designed Medium” explores software as the dominant medium of our time. Open 22.01.–31.01.2027 at Galerie erstererster, Berlin.",
	} as ShareImage | undefined,
};

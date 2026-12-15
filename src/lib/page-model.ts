import { exhibition, legalLinks, site, soundSwitch, studio } from "../data/site";

// The description of the page that the HTML (PageContent.astro) is built from.
// The script (src/scripts/future-gradients) reads the rows from that HTML and
// paints what lies behind them, so what can be seen and what assistive
// technology and agents read always match.

/** A text in a text row, with the lines that its row opens below it */
export interface PageText {
	/** Grid column its lines start in, counted from 1 (desktop format) */
	column: number;
	/** How far to the right its lines may run */
	lastColumn: number;
	text: string;
	/** Lines of the information section, as paragraphs of lines */
	paragraphs: string[][];
}

export interface PageModel {
	/** Main heading of the page, for assistive technology and search engines */
	heading: string;
	/** Text of the studio's row: the first row, on phones a row near the bottom */
	header: PageText;
	/** Texts of the middle row, which run as one line; their lines share one section */
	main: PageText[];
	/** Labels of the sound switch while the sound is off and on; the script swaps them */
	sound: { on: string; off: string };
	/** Links to the imprint and privacy policy, on the sound switch's row */
	legal: { text: string; href: string }[];
}

/** Splits a text into paragraphs at "\n\n" and into lines at "\n" */
const toParagraphs = (text: string) => text.split("\n\n").map((p) => p.split("\n"));

export function homeModel(): PageModel {
	const { name, street, postalCode, city } = exhibition.venue;

	return {
		heading: site.title,
		header: {
			column: 4,
			lastColumn: 9,
			text: studio.title,
			paragraphs: toParagraphs(studio.description),
		},
		main: [
			{
				column: 1,
				lastColumn: 3,
				text: exhibition.dates,
				paragraphs: [[name, street, `${postalCode} ${city}`]],
			},
			{
				column: 4,
				lastColumn: 9,
				text: exhibition.title,
				paragraphs: toParagraphs(exhibition.description),
			},
		],
		sound: soundSwitch,
		legal: legalLinks,
	};
}

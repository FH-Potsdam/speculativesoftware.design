import { exhibition, site, studio } from "../data/site";
import { HEADER_COLUMN } from "../scripts/future-gradients/config";

// The description of the page that the HTML (PageContent.astro) is built from.
// The script (src/scripts/future-gradients) reads the rows from that HTML and
// paints what lies behind them, so what can be seen and what assistive
// technology and agents read always match.

/** A text in a text row, with the lines that its row opens below it */
export interface PageText {
	id: string;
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
}

export function homeModel(): PageModel {
	const { name, street, postalCode, city } = exhibition.venue;

	return {
		heading: site.title,
		header: {
			id: "studio",
			column: HEADER_COLUMN,
			lastColumn: 9,
			text: studio.title,
			paragraphs: [[studio.description]],
		},
		main: [
			{
				id: "dates",
				column: 1,
				lastColumn: 3,
				text: exhibition.dates,
				paragraphs: [[name, street, `${postalCode} ${city}`]],
			},
			{
				id: "exhibition",
				column: 4,
				lastColumn: 9,
				text: exhibition.title,
				paragraphs: [[exhibition.description]],
			},
		],
	};
}

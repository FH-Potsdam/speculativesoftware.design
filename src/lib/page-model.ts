import { getCollection } from "astro:content";
import { exhibition, legal, participants, soundSwitch, studio } from "../data/site";
import type { TextPart } from "./rich-text";

// The description of the page that the HTML (PageContent.astro) is built from.
// The script (src/scripts/future-gradients) reads the rows from that HTML and
// paints what lies behind them, so what can be seen and what assistive
// technology and agents read always match.

/** A text in the top row, with the lines that it opens below it */
export interface PageSection {
	/** Name of the section, also used by the script */
	id: "studio" | "exhibition" | "participants" | "address" | "swipe";
	/** Label of the button that opens it */
	label: string;
	/** Grid column of the label and of the lines (desktop format) */
	column: number;
	/** How far to the right its lines may run */
	lastColumn: number;
	/** Lines of the information section, as paragraphs of lines */
	paragraphs: TextPart[][];
	/** A second copy of a text, without a button: phones open it at the bottom when scrolling or swiping */
	repeat?: boolean;
}

/** A running line: its text is repeated, a dot between the repetitions */
export interface PageTicker {
	id: "date" | "title" | "subtitle";
	text: string;
	/** Shown only to those who see the page; assistive technology reads the heading instead */
	decorative: boolean;
}

export interface PageModel {
	/** Main heading of the page, for assistive technology and search engines */
	heading: string;
	/** The texts of the top row, left to right. Their sections all open together below it. */
	sections: PageSection[];
	/** The running lines of the middle: the dates, the title and the subtitle, top to bottom */
	tickers: PageTicker[];
	/** Labels of the sound switch while the sound is off and on; the script swaps them */
	sound: typeof soundSwitch;
	/** The links in the bottom bar and their starting column */
	legal: { links: typeof legal; column: number };
}

/** Splits a text into paragraphs at "\n\n" and into lines at "\n" */
const toParagraphs = (text: string) => text.split("\n\n").map((p) => p.split("\n"));

export async function homeModel(): Promise<PageModel> {
	const projects = await getCollection("projects");
	const participantLinks = projects
		.sort((a, b) => a.data.participant.localeCompare(b.data.participant, "en"))
		.map(({ id, data }) => ({ text: data.participant, href: `/participants/${id}/` }));
	const { name, street, postalCode, city } = exhibition.venue;
	const address = [name, street, `${postalCode} ${city}`];

	return {
		heading: exhibition.title,
		sections: [
			{
				id: "participants",
				label: participants.label,
				column: 1,
				lastColumn: 2,
				paragraphs: [participantLinks],
			},
			{
				id: "exhibition",
				label: exhibition.label,
				column: 3,
				lastColumn: 7,
				paragraphs: toParagraphs(exhibition.description),
			},
			{
				id: "studio",
				label: studio.title,
				column: 8,
				lastColumn: 12,
				paragraphs: toParagraphs(studio.description),
			},
			{
				id: "address",
				label: exhibition.addressLabel,
				column: 3,
				lastColumn: 7,
				paragraphs: [address],
			},
			{
				id: "swipe",
				label: exhibition.label,
				column: 3,
				lastColumn: 7,
				paragraphs: toParagraphs(exhibition.description),
				repeat: true,
			},
		],
		tickers: [
			{ id: "date", text: exhibition.dateLine, decorative: false },
			{ id: "title", text: exhibition.name, decorative: true },
			{ id: "subtitle", text: exhibition.subtitle, decorative: true },
		],
		sound: soundSwitch,
		legal: { links: legal, column: 8 },
	};
}

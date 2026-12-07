import { exhibition, site, studio } from "../data/site";

// The description of a page that both the HTML (PageContent.astro) and the
// canvas (src/scripts/future-gradients) are built from, so that what can be
// seen and what assistive technology reads always match.

/** A line under a text: plain text, a link, or placeholder text of a fixed number of lines */
export type Line =
	| string
	| { text: string; href: string }
	| { placeholderLines: number };

/** Lines that stand side by side below the lines of a text */
export interface LineList {
	column: number;
	lastColumn: number;
	lines: Line[];
}

/**
 * A text in a text row, starting at the left edge of a grid column (counted
 * from 1). Its lines appear in the information section that the row opens;
 * an empty line leaves a space. lastColumn limits how far to the right the
 * lines may run.
 */
export interface PageText {
	/** Connects the text on the canvas with its element in the HTML */
	id: string;
	column: number;
	lastColumn?: number;
	/** Homepage blocks: the last column the title may reach on the desktop */
	titleLast?: number;
	/** Homepage blocks: where the block starts on a phone, as a share of the width */
	mobileInset?: number;
	/** The exhibition title, set larger than the other blocks */
	isTitle?: boolean;
	text: string;
	href?: string;
	lines?: Line[];
	lists?: LineList[];
}

export interface PageModel {
	kind: "home" | "participant";
	/** Main heading of the page, for assistive technology */
	heading: string;
	/** Texts of the first text row; the homepage has none */
	header: PageText[];
	/**
	 * Texts of the middle text row. On the homepage, each is a block of its own,
	 * stacked from top to bottom in this order.
	 */
	main: PageText[];
	/** Image shown in blue and white on participant pages */
	image?: string;
}

export const PLACEHOLDER_TEXT =
	"Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor " +
	"incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud " +
	"exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure " +
	"dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. " +
	"Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt " +
	"mollit anim id est laborum.";

export interface ParticipantLink {
	name: string;
	href: string;
}

export function homeModel(participants: ParticipantLink[]): PageModel {
	const links = participants.map(({ name, href }) => ({ text: name, href }));
	// The names stand in three lists side by side
	const perList = Math.ceil(links.length / 3);

	// Blocks stacked near the bottom of the screen, each starting at its own place.
	// Their lines start where the letters of their title start.
	return {
		kind: "home",
		heading: site.title,
		header: [],
		main: [
			{
				id: "exhibition",
				column: 1,
				lastColumn: 6,
				titleLast: 9,
				mobileInset: 0,
				isTitle: true,
				text: exhibition.title,
				lines: [exhibition.description],
			},
			{
				id: "dates",
				column: 7,
				lastColumn: 9,
				titleLast: 12,
				mobileInset: 0.28,
				text: exhibition.dates,
				lines: exhibition.venue,
			},
			{
				id: "studio",
				column: 4,
				lastColumn: 9,
				titleLast: 12,
				mobileInset: 0.12,
				text: studio.title,
				lines: [studio.description, ""],
				lists: [
					{ column: 4, lastColumn: 5, lines: links.slice(0, perList) },
					{ column: 6, lastColumn: 7, lines: links.slice(perList, 2 * perList) },
					{ column: 8, lastColumn: 9, lines: links.slice(2 * perList) },
				],
			},
		],
	};
}

export interface ParticipantDetails {
	name: string;
	about?: string;
	artifactTitle: string;
	artifactDescription?: string;
	image: string;
}

export function participantModel(participant: ParticipantDetails): PageModel {
	const { name, about, artifactTitle, artifactDescription, image } = participant;

	return {
		kind: "participant",
		heading: name,
		header: [{ id: "back", column: 1, text: "Back to Homepage", href: "/" }],
		main: [
			{
				id: "about",
				column: 1,
				lastColumn: 5,
				text: name,
				lines: [about ?? { placeholderLines: 4 }],
			},
			{
				id: "artifact",
				column: 7,
				lastColumn: 11,
				text: artifactTitle,
				lines: [artifactDescription ?? { placeholderLines: 9 }],
			},
		],
		image,
	};
}

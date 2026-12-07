import type { PageModel, PageText } from "../../lib/page-model";
import type { Gradient } from "./gradient";

/** A row of texts on blue, found by its row index */
export interface TextRow {
	texts: PageText[];
	row: () => number;
	/** The middle text row, which sits at the center of the screen */
	isMain?: boolean;
	/** The first row of participant pages, whose texts don't shrink the font */
	isHeader?: boolean;
	/** A section near the bottom moves its row and all rows above it up to make room */
	opensUp?: boolean;
	/** A block of the homepage: a box around its title over the gradients */
	split?: boolean;
	/** Holds the sound text: as a block of its own, or at the right end of the row */
	hasSound?: boolean;

	// Set by createLayout and measureTitles once the fonts have loaded
	/** Height in units, to fit its title lines */
	units?: number;
	/** Font size of its titles, in canvas pixels */
	titleSize?: number;
	/** Width each of its titles may take, in canvas pixels */
	titleWidths?: number[];
	/** Blocks: left edge, right edge and the space beside the letters, in canvas pixels */
	box?: { x0: number; x1: number; side: number };
}

/** Measured from the HTML of the section's texts */
export interface SectionContent {
	/** Height in units */
	units: number;
}

/**
 * The information section a text row with lines opens below it. shift is the
 * height of its open part, in units.
 */
export interface Section extends TextRow {
	content: SectionContent | null; // known once the text has been laid out
	shift: number;
	open: boolean;
	openFrom: number; // how far it was open when last toggled...
	toggledAt: number; // ...and when that was
}

/** Heights of the letters, per pixel of font size */
export interface FontMetrics {
	fullHeight: number; // full letter height including descenders, which sets the font size
	ascent: number; // extent above and below the baseline, used for centering
	descent: number;
}

export const view = {} as {
	canvas: HTMLCanvasElement;
	ctx: CanvasRenderingContext2D;
	crossH: HTMLElement;
	crossV: HTMLElement;
};

export const state = {
	model: null as PageModel | null,
	isParticipantPage: false,
	isMobile: false,
	textRows: [] as TextRow[],
	sections: [] as Section[],

	// The screen is divided into equal units. A regular row takes one unit, a text
	// row as many as its titles need.
	unitCount: 0,
	rowCount: 0,
	mainRow: 0, // index of the middle text row

	rows: [] as Gradient[], // the random gradients, by row, then for the stripes behind the blocks
	scrolled: 0, // total distance scrolled, in screen widths, without limit in either direction

	// The lines below the banners are set in the body font, the titles in the title font
	bodyFamily: "sans-serif",
	titleFamily: "sans-serif",
	textMetrics: null as { body: FontMetrics; title: FontMetrics } | null, // empty until the fonts have loaded
	fontSize: 0, // of the lines, in canvas pixels, set once the fonts have loaded
	textShift: 0, // moves HTML lines to where the canvas would center them, in canvas pixels
	titleShift: 0, // the same for titles, per pixel of their font size
	remPixels: 16, // the root font size, which grows with the browser's default font size

	introAt: null as number | null, // when the blocks of the homepage began to build up
	soundOff: false, // whether the visitor has switched the sound off

	// The line bar: its number of lines eases toward the target
	barCount: 0,
	wanderTime: 0, // clock of the rise and fall on a touch screen, in seconds
	fingerX: null as number | null, // where a finger touches the screen, in CSS pixels
	fingerY: null as number | null,

	// Position of a mouse or pen, or null while it is outside the window
	pointerX: null as number | null,
	pointerY: null as number | null,

	invertedAt: -Infinity, // time of the last click on a text row
	animationFrame: 0,
	userScrolledAt: -Infinity, // time of the user's last scrolling
	press: null as { x: number; y: number; lastX: number } | null,
	dragged: false, // whether the current or last press became a drag
	lastFrame: null as number | null,

	photo: null as HTMLImageElement | null,
	duotone: null as HTMLCanvasElement | null,
};

/** CSS to canvas pixels */
export const pixelScale = () => view.canvas.width / view.canvas.clientWidth;

export const secondsSince = (time: number) => (performance.now() - time) / 1000;

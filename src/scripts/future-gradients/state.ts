import type { Gradient } from "./gradient";

/** A text on a text row. Each has its own element in the page. */
export type ItemName =
	| "studio"
	| "exhibition"
	| "participants"
	| "address"
	| "date"
	| "title"
	| "subtitle"
	| "sound"
	| "legal"
	| "privacy"
	| "imprint";

/** The running lines of the middle, which the script measures */
export type TickerName = "date" | "title" | "subtitle";

/** A row of text on blue */
export interface TextRow {
	name: string;
	/** The texts it holds, left to right */
	items: ItemName[];
	/** Where the row starts while all sections are closed, in units */
	top: () => number;
	units: () => number;
	index: number; // its place among all rows, set by setUnitCount
	/** White with blue text, instead of blue with white text */
	inverted?: boolean;
	/** Stays in place on the screen, on top of the rows that sections move: at the top or the bottom */
	fixed?: "top" | "bottom";
}

/** A row of the screen, a text row or a gradient row */
export interface Slot {
	top: number; // in units
	units: number;
	textRow?: TextRow;
}

/**
 * What part of a gradient row shows for the moment of a glitch's flash. from and
 * to are shares of the row's height, so the pieces of one row can belong to
 * several of the glitch's new rows.
 */
export interface GlitchPiece {
	from: number;
	to: number;
	/** Pure white (0) or pure blue (1) */
	solid?: 0 | 1;
	/** Drawn instead of the row's own gradient */
	gradient?: Gradient;
}

export type SectionName = "studio" | "exhibition" | "participants" | "address" | "swipe";

/**
 * An information section. It opens right below a row, or above it, and shift is
 * the height of its open part, in units.
 */
export interface Section {
	/** The texts it holds: on the desktop all three open together, on phones one each */
	panels: SectionName[];
	/** The row, as an index into the slots, that the section opens below or above */
	anchor: () => number;
	/** The text row whose blue also opens it, or -1 */
	trigger: () => number;
	/** Opens upward: the rows above its anchor move up, instead of those below moving down */
	opensUp: boolean;
	units: number; // height when open, measured from the HTML of its texts
	shift: number;
	open: boolean;
	openFrom: number; // how far it was open when last toggled...
	toggledAt: number; // ...and when that was
}

export const view = {} as {
	canvas: HTMLCanvasElement;
	ctx: CanvasRenderingContext2D;
	crossH: HTMLElement;
	crossV: HTMLElement;
};

export const state = {
	isMobile: false,
	textRows: [] as TextRow[],
	sections: [] as Section[],

	// The screen is divided into equal units
	unitCount: 0,
	slots: [] as Slot[], // all rows with their positions while the sections are closed

	rows: [] as Gradient[], // the random gradients, by row
	looks: [] as (GlitchPiece[] | undefined)[], // by row, while a glitch flashes
	scrolled: 0, // total distance scrolled, in screen widths, without limit in either direction

	fontsLoaded: false, // texts are laid out only once the fonts have loaded
	// Heights of the running lines as CSS sets them, in CSS pixels, once the fonts have loaded
	tickerHeights: {} as Partial<Record<TickerName, number>>,

	// Position of a mouse, pen or touching finger, or null while there is none
	pointerX: null as number | null,
	pointerY: null as number | null,

	invertedAt: -Infinity, // time of the last click on a text row
	silent: false, // whether that click was on a running line, which makes no noise
	settling: false, // whether sections moved or colors returned at the last frame
	drawnScrolled: 0, // scroll distance at the last drawing of the gradient rows
	userScrolledAt: -Infinity, // time of the user's last scrolling
	press: null as {
		x: number;
		y: number;
		lastX: number;
		/** Which way the press has moved so far: not yet decided, sideways, or up and down */
		axis: "none" | "x" | "y";
	} | null,
	swipedAt: -Infinity, // time of the last opening or closing of the bottom section by swiping or wheel
	dragged: false, // whether the current or last press became a drag
	lastFrame: null as number | null,
	holdLeft: 0, // seconds for which the rows still stay as they opened
};

/** CSS to canvas pixels */
export const pixelScale = () => view.canvas.width / view.canvas.clientWidth;

/** Height of one unit, in CSS pixels */
export const unitPixels = () => view.canvas.height / state.unitCount / pixelScale();

export const secondsSince = (time: number) => (performance.now() - time) / 1000;

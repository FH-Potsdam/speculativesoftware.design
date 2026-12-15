import type { Gradient } from "./gradient";

export type RowName = "header" | "main" | "sound";

/** A row of text on blue */
export interface TextRow {
	name: RowName;
	/** Where the row starts while all sections are closed, in units */
	top: () => number;
	units: () => number;
	index: number; // its place among all rows, set by setUnitCount
	/** Whether it opens an information section */
	opens?: boolean;
	/** Stays in place on the screen, on top of the rows that sections move */
	fixed?: boolean;
	/** Its section may move it and the rows above up, where the lines would not fit below */
	growsUp?: boolean;
}

/** A row of the screen, a text row or a gradient row */
export interface Slot {
	top: number; // in units
	units: number;
	textRow?: TextRow;
}

/**
 * The information section a text row opens below it. shift is the height of its
 * open part, in units.
 */
export interface Section {
	textRow: TextRow;
	units: number; // height when open, measured from the HTML of its texts
	shift: number;
	/** Share of the shift that moves the rows above up instead of those below down */
	upShare: number;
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
	scrolled: 0, // total distance scrolled, in screen widths, without limit in either direction

	fontsLoaded: false, // texts are laid out only once the fonts have loaded
	tickerHeight: 0, // height of the middle row as CSS sets it, in CSS pixels, once the fonts have loaded

	// Position of a mouse, pen or touching finger, or null while there is none
	pointerX: null as number | null,
	pointerY: null as number | null,

	invertedAt: -Infinity, // time of the last click on a text row
	settling: false, // whether sections moved or colors returned at the last frame
	drawnScrolled: 0, // scroll distance at the last drawing of the gradient rows
	userScrolledAt: -Infinity, // time of the user's last scrolling
	press: null as { x: number; y: number; lastX: number } | null,
	dragged: false, // whether the current or last press became a drag
	lastFrame: null as number | null,
	holdLeft: 0, // seconds for which the rows still stay as they opened
};

/** CSS to canvas pixels */
export const pixelScale = () => view.canvas.width / view.canvas.clientWidth;

/** Height of one unit, in CSS pixels */
export const unitPixels = () => view.canvas.height / state.unitCount / pixelScale();

export const secondsSince = (time: number) => (performance.now() - time) / 1000;

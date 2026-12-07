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
}

export interface ContentLine {
	text: string;
	href?: string;
}

/** The lines of a section, column by column. first is the line at which a column begins. */
export interface SectionContent {
	columns: { left: number; first: number; lines: ContentLine[] }[];
	/** Height in units */
	units: number;
}

/**
 * The information section a text row with lines opens below it. shift is the
 * height of its open part, in units.
 */
export interface Section extends TextRow {
	content: SectionContent | null; // known once the font has loaded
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

	// The screen is divided into equal units. A regular row takes one unit and a text row two.
	unitCount: 0,
	rowCount: 0,
	mainRow: 0, // index of the middle text row

	rows: [] as Gradient[], // the random gradients, by row
	scrolled: 0, // total distance scrolled, in screen widths, without limit in either direction

	fontFamily: "sans-serif",
	textMetrics: null as FontMetrics | null, // empty until the font has loaded
	fontSize: 0, // in canvas pixels, set once the font has loaded

	// Position of a mouse or pen, or null while it is outside the window
	pointerX: null as number | null,
	pointerY: null as number | null,
	hoveredLink: null as string | null, // address of the section link under the pointer

	invertedAt: -Infinity, // time of the last click on a text row
	animationFrame: 0,
	userScrolledAt: -Infinity, // time of the user's last scrolling
	press: null as { x: number; y: number; lastX: number } | null,
	dragged: false, // whether the current or last press became a drag
	lastFrame: null as number | null,
	holdLeft: 0, // seconds for which the rows still stay as they opened

	photo: null as HTMLImageElement | null,
	duotone: null as HTMLCanvasElement | null,
};

/** CSS to canvas pixels */
export const pixelScale = () => view.canvas.width / view.canvas.clientWidth;

export const secondsSince = (time: number) => (performance.now() - time) / 1000;

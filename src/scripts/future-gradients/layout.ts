import { legalLinks, soundSwitch, studio } from "../../data/site";
import {
	BAR_ROWS_BELOW,
	BAR_TRACKING,
	BAR_UNITS,
	BODY_SIZE,
	GRID_MARGIN,
	MAX_ROWS,
	MIN_ROWS,
	MIN_UNIT_REM,
	MIN_UNITS,
	OPEN_DURATION,
	LEGAL_GAP,
	PHONE_BAR_GAP,
	PHONE_BAR_SIZE,
	PHONE_TICKER_SCALE,
	PREFERRED_ROWS,
	TEXT_ROW_UNITS,
	TICKER_PADDING,
	TICKER_SAMPLE,
	TICKER_SCALE,
	TOP_BAR_SCALE,
	TOP_ROW_UNITS,
} from "./config";
import { reducedMotion } from "./media";
import {
	secondsSince,
	state,
	view,
	type FontMetrics,
	type Section,
	type Slot,
	type TextRow,
	unitPixels,
} from "./state";

// --- Page structure ---------------------------------------------------------

// The middle row is as high as its running line needs
const tickerUnits = () => {
	if (!state.typography) return 8;
	return state.typography.tickerHeight / unitPixels();
};

// It sits at the center of the screen
const mainRow = (): TextRow => ({
	name: "main",
	top: () => (state.unitCount - tickerUnits()) / 2,
	units: tickerUnits,
	index: 0,
	opens: true,
	growsUp: true,
});

// The studio's row lies at the top, and also holds the sound switch
const desktopRows = (): TextRow[] => [
	{ name: "header", top: () => 0, units: () => TOP_ROW_UNITS, index: 0, opens: true },
	mainRow(),
];

// On phones the sound switch has a row of its own at the top, which stays in
// place. The studio's row lies below it, with one gradient row in between.
const mobileRows = (): TextRow[] => [
	{ name: "sound", top: () => 0, units: () => TEXT_ROW_UNITS, index: 0, fixed: true },
	{
		name: "header",
		top: () => TEXT_ROW_UNITS + 1,
		units: () => TEXT_ROW_UNITS,
		index: 0,
		opens: true,
	},
	mainRow(),
];

const createSections = (rows: TextRow[]): Section[] =>
	rows
		.filter(({ opens }) => opens)
		.map((textRow) => ({
			textRow,
			units: 0,
			shift: 0,
			upShare: 0,
			open: false,
			openFrom: 0,
			toggledAt: -Infinity,
		}));

export function setFormat(isMobile: boolean) {
	state.isMobile = isMobile;
	document.documentElement.dataset.format = isMobile ? "mobile" : "desktop";
	state.textRows = isMobile ? mobileRows() : desktopRows();
	state.sections = createSections(state.textRows);
}

// --- Rows and units ---------------------------------------------------------

export const isTextRow = (i: number) => Boolean(state.slots[i]?.textRow);
export const textRow = (name: TextRow["name"]) => state.textRows.find((row) => row.name === name);

/** Index of the row that holds the sound switch */
export const soundRow = () => (textRow("sound") ?? textRow("header"))?.index ?? 0;

/** Index of the row that stays in place on the screen, or -1 */
export const fixedRow = () => state.textRows.find(({ fixed }) => fixed)?.index ?? -1;

// Picks a unit count that divides the screen height into equal whole pixels.
// Only even counts are tried, which keeps the choice close to the preferred count.
// If none of them divides the height, the preferred count is used and units
// differ by at most one device pixel. No row is ever cut.
// Units never get smaller than MIN_UNIT_REM: when zooming in or with a larger
// default font size, fewer units fit, so rows and text grow.
export function pickUnitCount(height: number, cssHeight: number, remPixels: number) {
	const fitting = Math.floor(cssHeight / (MIN_UNIT_REM * remPixels));
	if (fitting < MIN_ROWS) return Math.max(MIN_UNITS, fitting - (fitting % 2));

	const most = Math.min(MAX_ROWS, fitting);
	const preferred = Math.min(PREFERRED_ROWS, most - (most % 2));
	for (let d = 0; d <= MAX_ROWS - MIN_ROWS; d += 2) {
		for (const n of [preferred - d, preferred + d]) {
			if (n >= MIN_ROWS && n <= most && height % n === 0) return n;
		}
	}
	return preferred;
}

// Places the text rows and fills the space between them with gradient rows of
// equal height, as close to one unit as the space allows
export function setUnitCount(count: number) {
	state.unitCount = count;
	const slots: Slot[] = [];
	let y = 0;
	const add = (units: number, row?: TextRow) => {
		slots.push({ top: y, units, textRow: row });
		y += units;
	};
	const fill = (end: number) => {
		const space = end - y;
		if (space < 0.001) return;
		const rows = Math.max(1, Math.round(space));
		for (let n = 0; n < rows; n++) add(space / rows);
		y = end;
	};

	for (const row of state.textRows) {
		fill(row.top());
		row.index = slots.length;
		add(row.units(), row);
	}
	fill(count);
	state.slots = slots;
}

// Vertical position of a unit boundary, in canvas pixels
export const unitY = (units: number) => Math.round((units * view.canvas.height) / state.unitCount);

// How far the open sections move a row down, in units; negative = up. A
// section can be left out, to get how far the other sections move the row.
function rowShift(i: number, except?: Section) {
	if (state.slots[i]!.textRow?.fixed) return 0;
	return state.sections.reduce((sum, section) => {
		if (section === except) return sum;
		const { textRow, shift, upShare } = section;
		const up = shift * upShare;
		return i <= textRow.index ? sum - up : sum + shift - up;
	}, 0);
}

// Space that sections can open into, in units: below the fixed row, if there
// is one, and above the bar of lines near the bottom
function topLimit() {
	const fixed = fixedRow();
	if (fixed < 0) return 0;
	const { top, units } = state.slots[fixed]!;
	return top + units;
}

const bottomLimit = () => state.unitCount - BAR_ROWS_BELOW - BAR_UNITS;

// How far a section may move its row up, in units: until the row meets the top
function maxUp({ textRow: row }: Section) {
	return row.growsUp ? Math.max(0, state.slots[row.index]!.top - topLimit()) : 0;
}

// Room below a section's row while it is closed, in units
function roomBelow({ textRow: row }: Section) {
	const { top, units } = state.slots[row.index]!;
	return bottomLimit() - top - units;
}

// Most units a section's lines can take up. A longer text scrolls inside them.
export const sectionRoom = (section: Section) => Math.max(0, roomBelow(section) + maxUp(section));

export const rowTop = (i: number) => unitY(state.slots[i]!.top + rowShift(i));

export const rowBottom = (i: number) =>
	unitY(state.slots[i]!.top + rowShift(i) + state.slots[i]!.units);

// Unit at which a section starts: right below its text row
export function sectionStart({ textRow: { index } }: Section) {
	const { top, units } = state.slots[index]!;
	return top + rowShift(index) + units;
}

// Unit from which the lines of a section are placed. They stay where they are and
// are uncovered while the section opens, downward or upward, but follow their
// row as other sections move it.
export function linesStart(section: Section) {
	const {
		textRow: { index },
		units,
		upShare,
	} = section;
	const slot = state.slots[index]!;
	return slot.top + slot.units + rowShift(index, section) - units * upShare;
}

// Index of the row at a vertical position, or -1 inside an information section
export function rowAt(clientY: number) {
	const y = (clientY / view.canvas.clientHeight) * view.canvas.height;
	// The fixed row lies on top of whatever has moved under it
	const fixed = fixedRow();
	if (fixed >= 0 && y >= rowTop(fixed) && y < rowBottom(fixed)) return fixed;
	let last = 0;
	for (let i = 0; i < state.slots.length; i++) {
		if (i === fixed) continue;
		if (y < rowBottom(i)) return y < rowTop(i) ? -1 : i;
		last = i;
	}
	return last;
}

// --- Sections opening and closing -------------------------------------------

const openDuration = () => (reducedMotion.matches ? 0 : OPEN_DURATION);

// 0 = closed, 1 = fully open
export function openAmount({ open, openFrom, toggledAt }: Section) {
	const target = open ? 1 : 0;
	const duration = openDuration();
	const t = duration === 0 ? 1 : Math.min(1, secondsSince(toggledAt) / duration);
	if (t === 1) return target;
	return openFrom + (target - openFrom) * t * t * (3 - 2 * t); // eased
}

export const isOpening = ({ toggledAt }: Section) => secondsSince(toggledAt) < openDuration();

// How a section shares its height between moving rows up and down. One that
// opens downward also moves up what would not fit above the lines at the bottom,
// but never further than the top of the screen or the fixed row.
function upShare(section: Section) {
	if (section.units === 0) return 0;
	const missing = section.units - roomBelow(section);
	return Math.max(0, Math.min(missing, maxUp(section))) / section.units;
}

export function updateShifts() {
	for (const section of state.sections) {
		section.upShare = upShare(section);
		section.shift = openAmount(section) * section.units;
	}
}

// --- Text -------------------------------------------------------------------

export const bodyFont = (size: number) => `600 ${size}px ${state.fonts.body}`;
export const monoFont = (size: number) => `400 ${size}px ${state.fonts.mono}`;

export function measureFont(font: (size: number) => string, sample: string): FontMetrics {
	const { ctx } = view;
	ctx.font = font(100);
	const box = ctx.measureText(sample);
	return {
		ascent: box.actualBoundingBoxAscent / 100,
		descent: box.actualBoundingBoxDescent / 100,
	};
}

// The distance that moves HTML text to where its letters sit centered in its
// row. HTML centers text by the font's line metrics, not by the letters.
function textShift(font: (size: number) => string, metrics: FontMetrics, size: number) {
	const { ctx } = view;
	ctx.font = font(size);
	const box = ctx.measureText("x");
	const letters = (metrics.ascent - metrics.descent) * size;
	const line = box.fontBoundingBoxAscent - box.fontBoundingBoxDescent;
	return (letters - line) / 2;
}

// Font sizes for the current window size. barRoom is the width that each text of
// the desktop's top row has, in CSS pixels.
export function createTypography(
	remPixels: number,
	barRoom: { sound: number; studio: number; legal: number },
) {
	const { canvas, ctx } = view;
	const { metrics, isMobile } = state;
	if (!metrics) return;
	const width = canvas.clientWidth - 2 * GRID_MARGIN;

	// The running line follows the width of the screen
	ctx.font = monoFont(100);
	const box = ctx.measureText(TICKER_SAMPLE);
	const inkPerPixel = (box.actualBoundingBoxLeft + box.actualBoundingBoxRight) / 100;
	const scale = isMobile ? PHONE_TICKER_SCALE : TICKER_SCALE;
	const tickerSize = (scale * width) / inkPerPixel;
	const tickerHeight =
		(metrics.mono.ascent + metrics.mono.descent + 2 * TICKER_PADDING) * tickerSize;

	// The texts of the top rows shrink where they would not fit. Their width per
	// pixel of font size, with the space after each letter:
	const widthPerPixel = (text: string) =>
		ctx.measureText(text).width / 100 + BAR_TRACKING * text.length;
	// The legal links side by side, with the gap between them
	const legalWidth =
		legalLinks.reduce((sum, { text }) => sum + widthPerPixel(text), 0) +
		LEGAL_GAP * (legalLinks.length - 1);
	const bodySize = BODY_SIZE * remPixels;
	let barSize: number;
	if (isMobile) {
		// Each text has a row of its own and the whole width. The sound switch shares
		// its row with the legal links, a few letters apart.
		const soundRow = widthPerPixel(soundSwitch.off) + PHONE_BAR_GAP + legalWidth;
		const longest = Math.max(widthPerPixel(studio.title), soundRow);
		barSize = Math.min(PHONE_BAR_SIZE * remPixels, width / longest);
	} else {
		barSize = Math.min(
			bodySize * TOP_BAR_SCALE,
			barRoom.sound / widthPerPixel(soundSwitch.off),
			barRoom.studio / widthPerPixel(studio.title),
			barRoom.legal / legalWidth,
		);
	}

	state.typography = {
		bodySize,
		bodyShift: textShift(bodyFont, metrics.body, bodySize),
		barSize,
		barShift: textShift(monoFont, metrics.mono, barSize),
		tickerSize,
		tickerShift: textShift(monoFont, metrics.mono, tickerSize),
		tickerHeight,
	};
}

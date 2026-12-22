import {
	BAR_ROW_GAP,
	BAR_ROWS_BELOW,
	BAR_UNITS,
	BOTTOM_ROW_UNITS,
	MAX_ROWS,
	MIN_ROWS,
	MIN_UNIT_REM,
	MIN_UNITS,
	OPEN_DURATION,
	PREFERRED_ROWS,
	SMALL_TICKER_UNITS,
	TEXT_ROW_UNITS,
	TICKER_GAP,
	TOP_ROW_UNITS,
} from "./config";
import { reducedMotion } from "./media";
import {
	secondsSince,
	state,
	view,
	type ItemName,
	type Section,
	type SectionName,
	type Slot,
	type TextRow,
	type TickerName,
	unitPixels,
} from "./state";

// --- Page structure ---------------------------------------------------------

// A running line is as high as CSS makes it. Until the fonts have loaded, or
// without a running line, these heights in units stand in.
const TICKER_UNITS: Record<TickerName, number> = { date: 2, title: 8, subtitle: 2 };

const tickerUnits = (name: TickerName) => {
	const height = state.tickerHeights[name];
	const units = height ? height / unitPixels() : TICKER_UNITS[name];
	// The small bars of the desktop are as high as its menu bars, so that they can be read
	return name === "title" || state.isMobile ? units : Math.max(units, SMALL_TICKER_UNITS);
};

const row = (name: string, items: ItemName[], top: () => number, units: () => number): TextRow => ({
	name,
	items,
	top,
	units,
	index: 0,
});

// The title sits at the center of the screen, the dates one gradient row above it
// and the subtitle one below
const titleTop = () => (state.unitCount - tickerUnits("title")) / 2;

const centerRows = (): TextRow[] => [
	row(
		"date",
		["date"],
		() => titleTop() - TICKER_GAP - tickerUnits("date"),
		() => tickerUnits("date"),
	),
	row("title", ["title"], titleTop, () => tickerUnits("title")),
	row(
		"subtitle",
		["subtitle"],
		() => titleTop() + tickerUnits("title") + TICKER_GAP,
		() => tickerUnits("subtitle"),
	),
];

// The bottom row lies above the bar of lines, one gradient row apart. It stays in place.
const bottomRow = (name: string, items: ItemName[], units: number): TextRow => ({
	...row(
		name,
		items,
		() => state.unitCount - BAR_ROWS_BELOW - BAR_UNITS - BAR_ROW_GAP - units,
		() => units,
	),
	fixed: "bottom",
});

// On the desktop the top row holds the three texts that open sections. The
// bottom row holds the legal bar and the sound switch.
const desktopRows = (): TextRow[] => [
	row(
		"top",
		["studio", "exhibition", "participants"],
		() => 0,
		() => TOP_ROW_UNITS,
	),
	...centerRows(),
	bottomRow("bottom", ["sound", "address", "legal"], BOTTOM_ROW_UNITS),
];

// On phones every text has a row of its own, one gradient row apart. The three
// texts of the top row come first. Two bars come last: the noise switch, in white,
// and below it the address with the privacy and imprint words, which sits one
// gradient row above the bar of lines.
const mobileRows = (): TextRow[] => {
	const step = TEXT_ROW_UNITS + 1;
	const bottomTop = () => barRows().top - BAR_ROW_GAP - TEXT_ROW_UNITS;
	return [
		row(
			"exhibition",
			["exhibition"],
			() => 0,
			() => TEXT_ROW_UNITS,
		),
		row(
			"studio",
			["studio"],
			() => step,
			() => TEXT_ROW_UNITS,
		),
		row(
			"participants",
			["participants"],
			() => 2 * step,
			() => TEXT_ROW_UNITS,
		),
		...centerRows(),
		{
			...row(
				"sound",
				["sound"],
				() => bottomTop() - step,
				() => TEXT_ROW_UNITS,
			),
			inverted: true,
		},
		row("address", ["address", "privacy", "imprint"], bottomTop, () => TEXT_ROW_UNITS),
	];
};

/** Where the bar of lines lies, in units: near the bottom edge */
export function barRows() {
	const bottom = state.unitCount - BAR_ROWS_BELOW;
	return { top: bottom - BAR_UNITS, bottom };
}

const section = (
	panels: SectionName[],
	anchor: () => number,
	opensUp = false,
	trigger = anchor,
): Section => ({
	panels,
	anchor,
	trigger,
	opensUp,
	units: 0,
	shift: 0,
	open: false,
	openFrom: 0,
	toggledAt: -Infinity,
});

// The sections open below the row of their text. On phones the exhibition's
// section has no text of its own: it opens at the bottom, above the legal bar,
// when the visitor scrolls or swipes.
function createSections(rows: TextRow[], isMobile: boolean): Section[] {
	const index = (name: string) => () => rows.find((r) => r.name === name)!.index;
	// On the desktop one click on the top row opens all three texts at once
	if (!isMobile) {
		return [
			section(["participants", "exhibition", "studio"], index("top")),
			// The address opens upward from the bottom row, which stays in place
			section(["address"], () => index("bottom")() - 1, true, index("bottom")),
		];
	}
	return [
		section(["exhibition"], index("exhibition")),
		section(["studio"], index("studio")),
		section(["participants"], index("participants")),
		// The address opens upward from its row, and moves the rows above it up
		section(["address"], () => index("address")() - 1, true, index("address")),
		// The exhibition's text again: opens below the last bar, on scrolling or swiping.
		// The rows above it, that bar too, move up.
		section(["swipe"], index("address"), true, () => -1),
	];
}

export function setFormat(isMobile: boolean) {
	state.isMobile = isMobile;
	document.documentElement.dataset.format = isMobile ? "mobile" : "desktop";
	state.textRows = isMobile ? mobileRows() : desktopRows();
	state.sections = createSections(state.textRows, isMobile);
}

// --- Rows and units ---------------------------------------------------------

export const isTextRow = (i: number) => Boolean(state.slots[i]?.textRow);

/** Index of the row that holds a text, or -1 where the format has no row for it */
export const rowOfItem = (item: ItemName) =>
	state.textRows.find((r) => r.items.includes(item))?.index ?? -1;

/** Index of the rows that stay in place on the screen */
export const fixedRows = () => state.textRows.flatMap((r) => (r.fixed ? [r.index] : []));

const fixedRowAt = (edge: "top" | "bottom") =>
	state.textRows.find(({ fixed }) => fixed === edge)?.index ?? -1;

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
	state.looks = []; // a flash of a glitch refers to the old rows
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

// How far the open sections move a row down, in units; negative = up. A section
// that opens upward moves the rows above its anchor up instead.
function rowShift(i: number) {
	if (state.slots[i]!.textRow?.fixed) return 0;
	return state.sections.reduce((sum, { anchor, shift, opensUp }) => {
		const up = opensUp ? shift : 0;
		return i <= anchor() ? sum - up : sum + shift - up;
	}, 0);
}

// Space that sections can open into, in units: below the fixed row at the top,
// if there is one, and above the fixed row at the bottom
function topLimit() {
	const fixed = fixedRowAt("top");
	if (fixed < 0) return 0;
	const { top, units } = state.slots[fixed]!;
	return top + units;
}

function bottomLimit() {
	// Sections end at the bottom row if it stays in place, otherwise where the bar of lines starts
	const fixed = fixedRowAt("bottom");
	return fixed < 0 ? barRows().top : state.slots[fixed]!.top;
}

// Most units a section's lines can take up. A longer text scrolls inside them.
export function sectionRoom({ anchor, opensUp }: Section) {
	const { top, units } = state.slots[anchor()]!;
	const end = top + units;
	return Math.max(0, opensUp ? end - topLimit() : bottomLimit() - end);
}

export const rowTop = (i: number) => unitY(state.slots[i]!.top + rowShift(i));

export const rowBottom = (i: number) =>
	unitY(state.slots[i]!.top + rowShift(i) + state.slots[i]!.units);

// The runs of gradient rows that a glitch may divide anew without moving a text
// row. The single rows between the menu bars of phones make
// no run, and from the first bar at the bottom down, around the bar of lines, all
// rows keep their height.
export function resizableRuns() {
	const runs: number[][] = [];
	let run: number[] = [];
	const bottomBar = rowOfItem("sound"); // the first bar at the bottom in both formats
	for (let i = 0; i <= bottomBar; i++) {
		if (!isTextRow(i)) {
			run.push(i);
			continue;
		}
		if (run.length > 1) runs.push(run);
		run = [];
	}
	return runs;
}

// Unit at which a section starts: right below its row, or where it ends if it
// opens upward
export function sectionStart({ anchor }: Section) {
	const i = anchor();
	const { top, units } = state.slots[i]!;
	return top + rowShift(i) + units;
}

// Unit from which the lines of a section are placed. They stay where they are and
// are uncovered while the section opens, downward or upward, but follow their
// row as other sections move it.
export const linesStart = (section: Section) =>
	sectionStart(section) - (section.opensUp ? section.units - section.shift : 0);

// Index of the row at a vertical position, or -1 inside an information section
export function rowAt(clientY: number) {
	const y = (clientY / view.canvas.clientHeight) * view.canvas.height;
	// The fixed rows lie on top of whatever has moved under them
	const fixed = fixedRows();
	for (const i of fixed) {
		if (y >= rowTop(i) && y < rowBottom(i)) return i;
	}
	for (let i = 0; i < state.slots.length; i++) {
		if (fixed.includes(i)) continue;
		if (y < rowBottom(i)) return y < rowTop(i) ? -1 : i;
	}
	return state.slots.length - 1;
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

// Called with every frame in which sections move
export function updateShifts() {
	for (const section of state.sections) section.shift = openAmount(section) * section.units;
}

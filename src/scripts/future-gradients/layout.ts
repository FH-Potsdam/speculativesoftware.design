import type { PageModel, PageText } from "../../lib/page-model";
import {
	GRID_COLUMNS,
	GRID_GUTTER,
	GRID_MARGIN,
	MAX_ROWS,
	MIN_ROWS,
	MIN_UNIT_REM,
	MIN_UNITS,
	MOBILE_SPLIT_DETAIL,
	MOBILE_SPLIT_GAPS,
	MOBILE_SPLIT_TITLE,
	MOBILE_TITLE_SIZE,
	OPEN_DURATION,
	PREFERRED_ROWS,
	SOUND_OFF,
	SOUND_ON,
	SPLIT_BOTTOM,
	SPLIT_DETAIL_LETTERS,
	SPLIT_GAPS,
	SPLIT_SIDE,
	SPLIT_TITLE_LETTERS,
	TEXT_FILL,
	TEXT_GAP,
	TEXT_ROW_UNITS,
	TEXT_SCALE,
	TEXT_WEIGHT,
	TITLE_LETTERS,
	TITLE_WEIGHT,
} from "./config";
import { reducedMotion } from "./media";
import {
	pixelScale,
	secondsSince,
	state,
	view,
	type FontMetrics,
	type Section,
	type TextRow,
} from "./state";

export const TOP_ROW = 0;

// --- Page structure ---------------------------------------------------------

// Lines of a text and the lists below them as one column running from the left
// to the right margin, for the mobile format
const fullWidth = (text: PageText): PageText => ({
	...text,
	column: 1,
	lastColumn: GRID_COLUMNS,
	lines: [...(text.lines ?? []), ...(text.lists ?? []).flatMap(({ lines }) => lines)],
	lists: undefined,
});

// The sound text, a block of its own on the homepage
const SOUND_BLOCK: PageText = {
	id: "sound",
	column: 10,
	titleLast: GRID_COLUMNS,
	mobileInset: 0.55,
	text: SOUND_ON,
};

// The split homepage, top to bottom: title, dates, studio and the sound text. Each
// block is its own text row and opens its lines upward, so that the blocks below
// it stay in place. Counted upward from the bottom, the last block lies
// SPLIT_BOTTOM rows above it.
function splitRows(model: PageModel, isMobile: boolean): TextRow[] {
	const parts = [...model.main.map((text) => (isMobile ? fullWidth(text) : text)), SOUND_BLOCK];
	const shares = isMobile ? MOBILE_SPLIT_GAPS : SPLIT_GAPS;

	const rowOf = (k: number) => {
		let row = state.rowCount - SPLIT_BOTTOM - 1;
		for (let j = parts.length - 1; j > k; j--) {
			row -= Math.max(1, Math.round(shares[j - 1]! * state.rowCount)) + 1;
		}
		// When zooming leaves few rows, the blocks still keep their order and a row between them
		return Math.max(2 * k, row);
	};

	return parts.map((text, k) => ({
		texts: [text],
		row: () => rowOf(k),
		split: true,
		opensUp: true,
		hasSound: text === SOUND_BLOCK,
	}));
}

// In the mobile format each text of a participant page gets a text row of its
// own, which opens what stands below that text on the desktop. The second
// follows right below the middle row. The sound text stands at the right end of
// the first row.
const mobileRows = (model: PageModel): TextRow[] => [
	{ texts: model.header, row: () => TOP_ROW, isHeader: true, hasSound: true },
	...model.main.map((text, k) => ({
		texts: [fullWidth(text)],
		row: () => state.mainRow + k,
		isMain: k === 0,
	})),
];

// On the desktop, the sound text stands at the right end of the middle row
function desktopRows(model: PageModel): TextRow[] {
	const rows: TextRow[] = [
		{ texts: model.main, row: () => state.mainRow, isMain: true, hasSound: true },
	];
	if (model.header.length > 0) {
		rows.unshift({ texts: model.header, row: () => TOP_ROW, isHeader: true });
	}
	return rows;
}

// A text row with lines under its texts opens an information section below it.
// It pushes all rows below down; rows pushed past the bottom edge are off
// screen. A section that opens upward instead moves its text row and all rows
// above it up.
const createSections = (rows: TextRow[]): Section[] =>
	rows
		.filter(({ texts }) => texts.some(({ lines }) => lines))
		.map((row) => ({
			...row,
			content: null,
			shift: 0,
			open: false,
			openFrom: 0,
			toggledAt: -Infinity,
		}));

export function setPage(model: PageModel, isMobile: boolean) {
	state.model = model;
	state.isParticipantPage = model.kind === "participant";
	state.isMobile = isMobile;
	document.documentElement.dataset.format = isMobile ? "mobile" : "desktop";
	if (model.kind === "home") state.textRows = splitRows(model, isMobile);
	else state.textRows = isMobile ? mobileRows(model) : desktopRows(model);
	state.sections = createSections(state.textRows);
}

// --- Rows and units ---------------------------------------------------------

export const isTextRow = (i: number) => state.textRows.some(({ row }) => row() === i);
export const textRowAt = (i: number) => state.textRows.find(({ row }) => row() === i);

// Height of a text row in units, which fits its title lines once they are measured
const unitsOf = (textRow: TextRow | undefined) => textRow?.units ?? TEXT_ROW_UNITS;
export const textRowUnits = (i: number) => unitsOf(textRowAt(i));
// What the given text rows take beyond one unit each
const extraUnits = (rows: TextRow[]) => rows.reduce((sum, row) => sum + unitsOf(row) - 1, 0);

// Picks a unit count that divides the screen height into equal whole pixels.
// Only even counts are used, so that the text row sits exactly in the middle.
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

export function setUnitCount(count: number) {
	const { textRows } = state;
	const mainIndex = textRows.findIndex(({ isMain }) => isMain);
	state.unitCount = count;
	state.rowCount = count - extraUnits(textRows);
	// The middle row sits at the center of the screen; the homepage has none
	state.mainRow =
		mainIndex < 0
			? Math.floor(state.rowCount / 2)
			: Math.floor((count - unitsOf(textRows[mainIndex])) / 2) -
				extraUnits(textRows.slice(0, mainIndex));
	// Participant pages end with a single gradient row below their last text row
	if (state.isParticipantPage) {
		state.rowCount = Math.max(...textRows.map(({ row }) => row())) + 2;
	}
}

// Vertical position of a unit boundary, in canvas pixels
export const unitY = (units: number) =>
	Math.round((units * view.canvas.height) / state.unitCount);

// Unit at which a row starts while all sections are closed
export const rowUnit = (i: number) =>
	i + extraUnits(state.textRows.filter(({ row }) => row() < i));

// How far the open sections move a row down, in units; negative = up
const rowShift = (i: number) =>
	state.sections.reduce((sum, { row, shift, opensUp }) => {
		if (opensUp) return i <= row() ? sum - shift : sum;
		return row() < i ? sum + shift : sum;
	}, 0);

// Unit at which a row starts now, with the sections as they are
export const rowStart = (i: number) => rowUnit(i) + rowShift(i);

export const rowTop = (i: number) => unitY(rowStart(i));

// Unit at which a section starts: right below its text row
export const sectionStart = (section: Section) =>
	rowStart(section.row()) + textRowUnits(section.row());

// Unit from which the lines of a section are placed. They stay where they are and
// are uncovered while the section opens, downward or upward.
export const linesStart = (section: Section) =>
	sectionStart(section) + (section.opensUp ? section.shift - (section.content?.units ?? 0) : 0);

// The last row of a participant page is a single gradient row reaching down to
// the bottom edge of the screen
export const isTallRow = (i: number) => state.isParticipantPage && i === state.rowCount - 1;

// The image fills the participant pages between the first and the middle row
export const isImageRow = (i: number) =>
	state.isParticipantPage && i > TOP_ROW && i < state.mainRow;

// Which of the random gradients a row shows. The last row of a participant
// page keeps its gradient when the window, and with it the row number, changes.
export const gradientIndex = (i: number) => (isTallRow(i) ? 0 : i);

// The gradient of the stripe in the given unit of a block. These come after the
// ones of the rows.
export const stripeIndex = (i: number, j: number) => MAX_ROWS + ((rowUnit(i) + j) % MAX_ROWS);

export function rowBottom(i: number) {
	if (isTallRow(i)) return view.canvas.height;
	return isTextRow(i) ? unitY(rowStart(i) + textRowUnits(i)) : rowTop(i + 1);
}

// Index of the row at a vertical position, or -1 inside an information section
export function rowAt(clientY: number) {
	const y = (clientY / view.canvas.clientHeight) * view.canvas.height;
	for (let i = 0; i < state.rowCount; i++) {
		if (y < rowBottom(i)) return y < rowTop(i) ? -1 : i;
	}
	return state.rowCount - 1;
}

// Whether a position (CSS pixels) lies on the block of a text row. Every other
// text row counts as a block across the whole screen.
export function onBlock(i: number, clientX: number | null) {
	const textRow = textRowAt(i);
	if (!textRow?.split) return true;
	if (!textRow.box || clientX === null) return false;
	const x = clientX * pixelScale();
	return x >= textRow.box.x0 && x <= textRow.box.x1;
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

export function updateShifts() {
	for (const section of state.sections) {
		section.shift = section.content ? openAmount(section) * section.content.units : 0;
	}
}

// --- Text -------------------------------------------------------------------

export const bodyFont = (size: number) => `${TEXT_WEIGHT} ${size}px ${state.bodyFamily}`;
export const titleFont = (size: number) => `${TITLE_WEIGHT} ${size}px ${state.titleFamily}`;

export function measureFont(font: (size: number) => string, sample: string): FontMetrics {
	const { ctx } = view;
	ctx.font = font(100);
	const box = ctx.measureText(sample);

	return {
		fullHeight: (box.actualBoundingBoxAscent + box.actualBoundingBoxDescent) / 100,
		ascent: box.actualBoundingBoxAscent / 100,
		descent: box.actualBoundingBoxDescent / 100,
	};
}

// The canvas centers texts by the height of their letters, HTML centers them by
// the font's line metrics. The difference moves the HTML text, per pixel of size.
function centeringShift(font: (size: number) => string, metrics: FontMetrics) {
	const { ctx } = view;
	ctx.font = font(100);
	const box = ctx.measureText("x");
	const letters = (metrics.ascent - metrics.descent) * 100;
	const line = box.fontBoundingBoxAscent - box.fontBoundingBoxDescent;
	return (letters - line) / 2 / 100;
}

// Left edge of a grid column (counted from 1), in CSS pixels
export function columnLeft(column: number) {
	const gutters = (GRID_COLUMNS - 1) * GRID_GUTTER;
	const width = (view.canvas.clientWidth - 2 * GRID_MARGIN - gutters) / GRID_COLUMNS;
	return GRID_MARGIN + (column - 1) * (width + GRID_GUTTER);
}

// Horizontal position of each text, and the width up to a gutter before the next
// one or up to the right margin, in canvas pixels
function textSpans(texts: PageText[]) {
	const scale = pixelScale();
	const lefts = texts.map(({ column }) => columnLeft(column) * scale);
	const widths = [
		...lefts.slice(1).map((left) => left - GRID_GUTTER * scale),
		view.canvas.width - GRID_MARGIN * scale,
	].map((right, k) => right - lefts[k]!);
	return { lefts, widths };
}

// Left edge of a block, in canvas pixels. A block in the first column, or with no
// inset on a phone, starts right at the left edge of the screen.
export function blockLeft(text: PageText) {
	const scale = pixelScale();
	if (state.isMobile) {
		const inset = text.mobileInset ?? 0;
		if (inset === 0) return 0;
		return (GRID_MARGIN + inset * (view.canvas.clientWidth - 2 * GRID_MARGIN)) * scale;
	}
	return text.column === 1 ? 0 : columnLeft(text.column) * scale;
}

const soundWidth = () =>
	Math.max(view.ctx.measureText(SOUND_ON).width, view.ctx.measureText(SOUND_OFF).width);

// Width each title of a row may take, in canvas pixels, for the title font
// already set. A title may reach into the gutter after it, up to TEXT_GAP
// before the next one; the last one of a row with the sound text leaves room
// for it and a gutter before it. A block reaches up to its last title column,
// less the space beside its letters.
function titleWidths(textRow: TextRow, side: number) {
	const scale = pixelScale();
	const { texts } = textRow;
	if (textRow.split) {
		return texts.map((text) => {
			const last = state.isMobile ? GRID_COLUMNS : (text.titleLast ?? text.lastColumn ?? GRID_COLUMNS);
			const right =
				last >= GRID_COLUMNS
					? view.canvas.width - GRID_MARGIN * scale
					: (columnLeft(last + 1) - GRID_GUTTER) * scale;
			return right - blockLeft(text) - 2 * side;
		});
	}
	const { widths } = textSpans(texts);
	return texts.map((_, k) => {
		if (k < texts.length - 1) return widths[k]! + (GRID_GUTTER - TEXT_GAP) * scale;
		return textRow.hasSound ? widths[k]! - GRID_GUTTER * scale - soundWidth() : widths[k]!;
	});
}

// Sizes the titles of every text row. The size only shrinks when a single word
// is wider than its place; longer titles run on over several lines, which
// measureTitles counts. The blocks of the homepage each have their own size,
// the other rows share one.
function sizeTitles(unitHeight: number, title: FontMetrics) {
	const { ctx } = view;
	const scale = pixelScale();
	const rem = state.remPixels * scale;
	const fromLetters = (letters: number) => (unitHeight * letters) / title.fullHeight;
	const baseOf = ({ texts, split }: TextRow) => {
		const isTitle = texts[0]?.isTitle ?? false;
		if (state.isMobile) {
			if (!split) return MOBILE_TITLE_SIZE * rem;
			return (isTitle ? MOBILE_SPLIT_TITLE : MOBILE_SPLIT_DETAIL) * rem;
		}
		if (!split) return fromLetters(TITLE_LETTERS);
		return fromLetters(isTitle ? SPLIT_TITLE_LETTERS : SPLIT_DETAIL_LETTERS);
	};
	const sideOf = (textRow: TextRow, size: number) =>
		textRow.split ? size * title.fullHeight * SPLIT_SIDE : 0;
	const words = (textRow: TextRow, text: PageText) =>
		(textRow.hasSound && textRow.split ? SOUND_OFF : text.text).split(" ");
	// The share of a size at which the widest word of each title has room
	const shareOf = (textRow: TextRow, size: number) => {
		ctx.font = titleFont(size);
		const widths = titleWidths(textRow, sideOf(textRow, size));
		return Math.min(
			1,
			...textRow.texts.map((text, k) => {
				const widest = Math.max(...words(textRow, text).map((word) => ctx.measureText(word).width));
				return widths[k]! / widest;
			}),
		);
	};

	const shared = state.textRows.filter(({ split }) => !split);
	const common =
		shared.length > 0
			? baseOf(shared[0]!) * Math.min(...shared.map((row) => shareOf(row, baseOf(row))))
			: 0;

	for (const textRow of state.textRows) {
		const size = textRow.split ? baseOf(textRow) * shareOf(textRow, baseOf(textRow)) : common;
		const side = sideOf(textRow, size);
		ctx.font = titleFont(size);
		textRow.titleSize = size;
		textRow.titleWidths = titleWidths(textRow, side);
		textRow.box = textRow.split ? { x0: blockLeft(textRow.texts[0]!), x1: 0, side } : undefined;
	}
}

// Font sizes for the current window size, and the shifts that place HTML text
// where the canvas would center it
export function createLayout(metrics: { body: FontMetrics; title: FontMetrics }) {
	const unitHeight = Math.floor(view.canvas.height / state.unitCount);
	// The lines below the banners: as high as a regular row allows
	state.fontSize = (unitHeight * TEXT_FILL * TEXT_SCALE) / metrics.body.fullHeight;
	state.textShift = centeringShift(bodyFont, metrics.body) * state.fontSize;
	state.titleShift = centeringShift(titleFont, metrics.title);
	sizeTitles(unitHeight, metrics.title);
}

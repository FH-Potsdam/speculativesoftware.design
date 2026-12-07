import { PLACEHOLDER_TEXT, type Line, type PageModel, type PageText } from "../../lib/page-model";
import {
	GRID_COLUMNS,
	GRID_GUTTER,
	GRID_MARGIN,
	LINE_UNITS,
	MAX_ROWS,
	MIN_ROWS,
	OPEN_DURATION,
	PREFERRED_ROWS,
	SECTION_PADDING,
	SOUND_OFF,
	STUDIO_ROW_FROM_BELOW,
	TEXT_FILL,
	TEXT_GAP,
	TEXT_ROW_UNITS,
	TEXT_SCALE,
	TEXT_WEIGHT,
} from "./config";
import { reducedMotion } from "./media";
import {
	pixelScale,
	secondsSince,
	state,
	view,
	type ContentLine,
	type FontMetrics,
	type Section,
	type SectionContent,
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

// In the mobile format each text gets a text row of its own, which opens what
// stands below that text on the desktop. On the homepage, the first lies above
// the middle row and the last near the bottom. On participant pages, the
// second follows right below the middle row.
function mobileRows(model: PageModel): TextRow[] {
	if (model.kind === "home") {
		const [dates, exhibition, studio] = model.main.map(fullWidth);
		return [
			{ texts: [dates!], row: () => state.mainRow - 2 },
			{ texts: [exhibition!], row: () => state.mainRow, isMain: true },
			{
				texts: [studio!],
				row: () => state.rowCount - STUDIO_ROW_FROM_BELOW,
				opensUp: true, // it lies near the bottom, so it moves up to make room
			},
		];
	}

	return [
		{ texts: model.header, row: () => TOP_ROW, isHeader: true },
		...model.main.map((text, k) => ({
			texts: [fullWidth(text)],
			row: () => state.mainRow + k,
			isMain: k === 0,
		})),
	];
}

function desktopRows(model: PageModel): TextRow[] {
	const rows: TextRow[] = [{ texts: model.main, row: () => state.mainRow, isMain: true }];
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
	state.textRows = isMobile ? mobileRows(model) : desktopRows(model);
	state.sections = createSections(state.textRows);
}

// --- Rows and units ---------------------------------------------------------

export const isTextRow = (i: number) => state.textRows.some(({ row }) => row() === i);
export const textRowAt = (i: number) => state.textRows.find(({ row }) => row() === i);

// Picks a unit count that divides the screen height into equal whole pixels.
// Only even counts are used, so that the text row sits exactly in the middle.
// If none of them divides the height, the preferred count is used and units
// differ by at most one device pixel. No row is ever cut.
export function pickUnitCount(height: number) {
	for (let d = 0; d <= MAX_ROWS - MIN_ROWS; d += 2) {
		for (const n of [PREFERRED_ROWS - d, PREFERRED_ROWS + d]) {
			if (n >= MIN_ROWS && n <= MAX_ROWS && height % n === 0) return n;
		}
	}
	return PREFERRED_ROWS;
}

export function setUnitCount(count: number) {
	const extraUnits = TEXT_ROW_UNITS - 1; // what a text row takes beyond one unit
	const textRowsAboveMain = state.textRows.findIndex(({ isMain }) => isMain);
	state.unitCount = count;
	state.rowCount = count - state.textRows.length * extraUnits;
	// The middle row sits at the center of the screen
	state.mainRow = (count - TEXT_ROW_UNITS) / 2 - textRowsAboveMain * extraUnits;
	// Participant pages end with a single gradient row below their last text row
	if (state.isParticipantPage) {
		state.rowCount = Math.max(...state.textRows.map(({ row }) => row())) + 2;
	}
}

// Vertical position of a unit boundary, in canvas pixels
export const unitY = (units: number) =>
	Math.round((units * view.canvas.height) / state.unitCount);

// Unit at which a row starts while all sections are closed
export function rowUnit(i: number) {
	const textRowsAbove = state.textRows.filter(({ row }) => row() < i).length;
	return i + textRowsAbove * (TEXT_ROW_UNITS - 1);
}

// How far the open sections move a row down, in units; negative = up
const rowShift = (i: number) =>
	state.sections.reduce((sum, { row, shift, opensUp }) => {
		if (opensUp) return i <= row() ? sum - shift : sum;
		return row() < i ? sum + shift : sum;
	}, 0);

export const rowTop = (i: number) => unitY(rowUnit(i) + rowShift(i));

// Unit at which a section starts: right below its text row
export const sectionStart = (section: Section) =>
	rowUnit(section.row()) + rowShift(section.row()) + TEXT_ROW_UNITS;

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

export function rowBottom(i: number) {
	if (isTallRow(i)) return view.canvas.height;
	return isTextRow(i) ? unitY(rowUnit(i) + rowShift(i) + TEXT_ROW_UNITS) : rowTop(i + 1);
}

// Index of the row at a vertical position, or -1 inside an information section
export function rowAt(clientY: number) {
	const y = (clientY / view.canvas.clientHeight) * view.canvas.height;
	for (let i = 0; i < state.rowCount; i++) {
		if (y < rowBottom(i)) return y < rowTop(i) ? -1 : i;
	}
	return state.rowCount - 1;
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

export const font = (size: number) => `${TEXT_WEIGHT} ${size}px ${state.fontFamily}`;

export function measureFont(sample: string): FontMetrics {
	const { ctx } = view;
	ctx.font = font(100);
	const box = ctx.measureText(sample);

	return {
		fullHeight: (box.actualBoundingBoxAscent + box.actualBoundingBoxDescent) / 100,
		ascent: box.actualBoundingBoxAscent / 100,
		descent: box.actualBoundingBoxDescent / 100,
	};
}

// Left edge of a grid column (counted from 1), in CSS pixels
export function columnLeft(column: number) {
	const gutters = (GRID_COLUMNS - 1) * GRID_GUTTER;
	const width = (view.canvas.clientWidth - 2 * GRID_MARGIN - gutters) / GRID_COLUMNS;
	return GRID_MARGIN + (column - 1) * (width + GRID_GUTTER);
}

// Breaks a text into lines no wider than the given width, in the current font
function wrapText(text: string, width: number) {
	const lines: string[] = [];
	let line = "";
	for (const word of text.split(" ")) {
		const longer = line ? `${line} ${word}` : word;
		if (line && view.ctx.measureText(longer).width > width) {
			lines.push(line);
			line = word;
		} else {
			line = longer;
		}
	}
	return [...lines, line];
}

const PLACEHOLDER_WORDS = PLACEHOLDER_TEXT.split(" ");

// Placeholder text with exactly the given number of lines at any window size.
// All lines run the full width; the last one ends after about three quarters.
function placeholderText(count: number, width: number) {
	const lines: string[] = [];
	let line = "";
	for (let n = 0; lines.length < count; n++) {
		const word = PLACEHOLDER_WORDS[n % PLACEHOLDER_WORDS.length]!;
		const longer = line ? `${line} ${word}` : word;
		const isLast = lines.length === count - 1;
		if (line && view.ctx.measureText(longer).width > width * (isLast ? 0.75 : 1)) {
			lines.push(isLast ? `${line.replace(/[,.]$/, "")}.` : line);
			line = word;
		} else {
			line = longer;
		}
	}
	return lines;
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

// The lines of a section, column by column, and its height in units
function createContent(texts: PageText[]): SectionContent {
	const scale = pixelScale();
	const { lefts, widths } = textSpans(texts);
	const widthUpTo = (lastColumn: number, left: number) =>
		(columnLeft(lastColumn + 1) - GRID_GUTTER) * scale - left;

	const wrapLines = (lines: Line[], width: number): ContentLine[] =>
		lines.flatMap((line) => {
			if (typeof line === "object" && "placeholderLines" in line) {
				return placeholderText(line.placeholderLines, width).map((text) => ({ text }));
			}
			const { text, href } = typeof line === "string" ? { text: line, href: undefined } : line;
			return wrapText(text, width).map((part) => ({ text: part, href }));
		});

	const columns = texts.flatMap(({ lines = [], lastColumn, lists = [] }, k) => {
		const left = lefts[k]!;
		const width = lastColumn ? widthUpTo(lastColumn, left) : widths[k]!;
		const own = { left, first: 0, lines: wrapLines(lines, width) };
		const below = lists.map((list) => {
			const listLeft = columnLeft(list.column) * scale;
			return {
				left: listLeft,
				first: own.lines.length,
				lines: wrapLines(list.lines, widthUpTo(list.lastColumn, listLeft)),
			};
		});
		return [own, ...below];
	});
	const lineCount = Math.max(...columns.map(({ first, lines }) => first + lines.length));

	return { columns, units: 2 * SECTION_PADDING + lineCount * LINE_UNITS };
}

// Font size and section lines for the current window size
export function createLayout(metrics: FontMetrics) {
	const { canvas, ctx } = view;
	const unitHeight = Math.floor(canvas.height / state.unitCount);
	let size = (unitHeight * TEXT_FILL * TEXT_SCALE) / metrics.fullHeight;
	const gutter = GRID_GUTTER * pixelScale();
	const gap = TEXT_GAP * pixelScale();

	ctx.font = font(size);
	// The share of its size at which each text of a row has room. A text may reach
	// into the gutter after it, up to TEXT_GAP before the next one. On the desktop,
	// the last text of the middle row also leaves room for the sound text and a
	// gutter before it.
	const fits = ({ texts, isMain }: TextRow) => {
		const { widths } = textSpans(texts);
		return texts.map(({ text }, k) => {
			const isLast = k === texts.length - 1;
			const beforeSound = isLast && isMain && !state.isMobile;
			const needed =
				ctx.measureText(text).width + (beforeSound ? ctx.measureText(SOUND_OFF).width : 0);
			const after = isLast ? 0 : gutter - gap;
			return (widths[k]! + (beforeSound ? -gutter : after)) / needed;
		});
	};
	// In a narrow window, shrink all texts together so that they never overlap
	const shares = state.textRows.filter(({ isHeader }) => !isHeader).flatMap(fits);
	size *= Math.min(1, ...shares);
	ctx.font = font(size);

	for (const section of state.sections) section.content = createContent(section.texts);
	state.fontSize = size;
}

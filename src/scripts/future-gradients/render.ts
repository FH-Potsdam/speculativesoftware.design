import {
	BAR_LINE_WIDTH,
	BAR_LINES,
	BAR_ROWS_BELOW,
	BAR_UNITS,
	GRID_MARGIN,
	IMAGE_BLACK,
	IMAGE_FOCUS,
	IMAGE_WHITE,
	INVERT_FADE,
	SOUND_OFF,
	SOUND_ON,
	TEXT_ROW_UNITS,
} from "./config";
import { visibleCenters } from "./gradient";
import {
	TOP_ROW,
	gradientIndex,
	isImageRow,
	isTextRow,
	rowAt,
	rowBottom,
	rowTop,
	rowUnit,
	sectionStart,
	unitY,
} from "./layout";
import { Sound } from "./sound";
import { pixelScale, secondsSince, state, view, type Section } from "./state";
import { focusedRow, highlightRow, placeText } from "./text-layer";

// Blue at the given opacity over white: only the red and green channels change
export function blueAt(opacity: number, alpha = 1) {
	const v = Math.round(255 * (1 - opacity));
	return `rgba(${v}, ${v}, 255, ${alpha})`;
}

// A finger does not hover, so no row is hovered in the mobile format
export const hoveredRow = () =>
	state.isMobile || state.pointerY === null ? -1 : rowAt(state.pointerY);

// 1 = colors fully inverted (at the moment of the click), 0 = original colors
export function inversionLevel() {
	return Math.max(0, Math.min(1, 1 - secondsSince(state.invertedAt) / INVERT_FADE));
}

// How far the colors of a row are inverted, 1 = fully. On the homepage, the row
// under the pointer stays inverted while it is hovered.
export const rowInversion = (i: number) =>
	!state.isParticipantPage && i === hoveredRow() ? 1 : inversionLevel();

export const soundLabel = () => (Sound.playing ? SOUND_OFF : SOUND_ON);

function drawTextRow(i: number, top: number, bottom: number) {
	// Blue behind white text; the colors swap while the row is hovered or a text
	// in it has the keyboard focus
	const highlighted = hoveredRow() === i || focusedRow() === i;
	view.ctx.fillStyle = blueAt(highlighted ? 0 : 1);
	view.ctx.fillRect(0, top, view.canvas.width, bottom - top);
	highlightRow(i, highlighted);
}

// The white space below a text row, behind the section's text
function drawSection(section: Section) {
	if (section.shift === 0) return;
	const start = sectionStart(section);
	const top = unitY(start);
	view.ctx.fillStyle = blueAt(0);
	view.ctx.fillRect(0, top, view.canvas.width, unitY(start + section.shift) - top);
}

// --- Participant image ------------------------------------------------------

// A copy of the photo in white and blue, cropped to fill the given size
function createDuotone(photo: HTMLImageElement, width: number, height: number) {
	const copy = document.createElement("canvas");
	copy.width = width;
	copy.height = height;
	const context = copy.getContext("2d")!;

	const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
	const cropWidth = width / scale;
	const cropHeight = height / scale;
	context.drawImage(
		photo,
		(photo.naturalWidth - cropWidth) / 2,
		(photo.naturalHeight - cropHeight) * IMAGE_FOCUS,
		cropWidth,
		cropHeight,
		0,
		0,
		width,
		height,
	);

	const blend = (mode: GlobalCompositeOperation, color: string) => {
		context.globalCompositeOperation = mode;
		context.fillStyle = color;
		context.fillRect(0, 0, width, height);
	};
	const gray = (value: number) => `rgb(${value}, ${value}, ${value})`;
	const range = 255 - IMAGE_BLACK;
	blend("saturation", gray(128)); // black and white
	blend("color-burn", gray(range)); // deepens the shadows
	blend("color-dodge", gray(Math.round(255 - ((IMAGE_WHITE - IMAGE_BLACK) * 255) / range)));
	blend("screen", blueAt(1)); // black turns blue, white stays

	return copy;
}

export function drawImageArea() {
	const { canvas, ctx } = view;
	const { photo } = state;
	const top = rowBottom(TOP_ROW);
	const height = rowTop(state.mainRow) - top;
	if (height <= 0) return;

	if (!photo?.complete || !photo.naturalWidth) {
		ctx.fillStyle = blueAt(0);
		ctx.fillRect(0, top, canvas.width, height);
		return;
	}
	if (!state.duotone || state.duotone.width !== canvas.width || state.duotone.height !== height) {
		state.duotone = createDuotone(photo, canvas.width, height);
	}
	const { duotone } = state;
	ctx.drawImage(duotone, 0, top);

	if (!isImageRow(hoveredRow()) || state.pointerX === null) return;

	// Single column marquee stretch: left of the cursor, the image turns into lines
	// as high as a regular row. Each one pulls the pixel under the cursor, taken
	// from the middle of the line, out to the left screen edge.
	const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(state.pointerX * pixelScale())));

	ctx.save();
	ctx.imageSmoothingEnabled = false; // keeps the colors of the lines pure
	for (let unit = rowUnit(TOP_ROW) + TEXT_ROW_UNITS; unit < rowUnit(state.mainRow); unit++) {
		const from = unitY(unit);
		const to = unitY(unit + 1);
		const sample = Math.floor((from + to) / 2) - top;
		ctx.drawImage(duotone, x, sample, 1, 1, 0, from, x, to - from);
	}
	ctx.restore();
}

// --- Rows -------------------------------------------------------------------

export function drawRow(i: number) {
	const { canvas, ctx } = view;
	const row = state.rows[gradientIndex(i)];
	const top = rowTop(i);
	const bottom = rowBottom(i);
	const height = bottom - top;

	if (!row || top >= canvas.height) return; // pushed off screen by a section
	if (isImageRow(i)) return; // drawn as one area by drawImageArea

	if (isTextRow(i)) {
		drawTextRow(i, top, bottom);
		return;
	}

	// Inverting turns a blue strength of x into 1 - x
	const level = rowInversion(i);
	const shade = (strength: number, alpha?: number) =>
		blueAt(strength + level * (1 - 2 * strength), alpha);

	ctx.fillStyle = shade(row.background.value);
	ctx.fillRect(0, top, canvas.width, height);

	for (const band of row.bands) {
		const presence = band.presence.value;
		if (presence === 0) continue;

		const halfWidth = band.halfWidth.value;
		const solidShare = band.solidShare.value;
		const edge = shade(band.strength.value, 0);
		const middle = shade(band.strength.value, presence);

		for (const center of visibleCenters(row, band.center.value, halfWidth, state.scrolled)) {
			const left = (center - halfWidth) * canvas.width;
			const width = 2 * halfWidth * canvas.width;
			const gradient = ctx.createLinearGradient(left, 0, left + width, 0);
			gradient.addColorStop(0, edge);
			gradient.addColorStop((1 - solidShare) / 2, middle);
			gradient.addColorStop((1 + solidShare) / 2, middle);
			gradient.addColorStop(1, edge);

			ctx.fillStyle = gradient;
			ctx.fillRect(left, top, width, height);
		}
	}
}

// The line bar is fixed to the screen: it lies on top of the rows and does not
// change with them. The outer lines keep the side margin to the screen edges.
// All lines stand on the same base.
export function drawLineBar() {
	if (state.isParticipantPage) return;
	const { canvas, ctx } = view;
	const scale = pixelScale();
	const width = Math.round(BAR_LINE_WIDTH * scale);
	const margin = Math.round(GRID_MARGIN * scale);
	const step = (canvas.width - 2 * margin - width) / (BAR_LINES - 1);
	const base = state.unitCount - BAR_ROWS_BELOW;
	const bottom = unitY(base);
	const top = unitY(base - BAR_UNITS);

	ctx.fillStyle = blueAt(1);
	for (let n = 0; n < BAR_LINES; n++) {
		ctx.fillRect(Math.round(margin + n * step), top, width, bottom - top);
	}
}

export function drawGradientRows() {
	for (let i = 0; i < state.rowCount; i++) {
		if (!isTextRow(i)) drawRow(i);
	}
	drawLineBar(); // the redrawn rows may lie under it
}

// The horizontal line is hidden over the text rows, where it would cross the texts
export function showHorizontalLine(y: number) {
	view.crossH.style.visibility = isTextRow(rowAt(y)) ? "hidden" : "visible";
}

export function drawAll() {
	if (!state.model) return;
	for (let i = 0; i < state.rowCount; i++) drawRow(i);
	if (state.isParticipantPage) drawImageArea();
	state.sections.forEach(drawSection);
	drawLineBar();
	placeText();
	// Rows can move under a resting pointer
	if (state.pointerY !== null) showHorizontalLine(state.pointerY);
}

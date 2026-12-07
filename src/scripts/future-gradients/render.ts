import {
	BAR_EASE,
	BAR_LINE_WIDTH,
	BAR_LINES,
	BAR_MAX,
	BAR_MIN,
	BAR_UNITS,
	BAR_WANDER,
	FRAY_LENGTH,
	FRAY_MAX,
	FRAY_SHORTEST,
	FRAY_SOLID,
	FRAY_SPEED,
	GRID_MARGIN,
	IMAGE_BLACK,
	IMAGE_FOCUS,
	IMAGE_WHITE,
	INTRO_BLOCKS,
	INTRO_DELAY,
	INTRO_SLICE,
	INTRO_STAGGER,
	INVERT_FADE,
	MOBILE_BAR_MAX,
} from "./config";
import { visibleCenters, type Gradient } from "./gradient";
import {
	TOP_ROW,
	gradientIndex,
	isImageRow,
	isTextRow,
	onBlock,
	rowAt,
	rowBottom,
	rowStart,
	rowTop,
	rowUnit,
	sectionStart,
	stripeIndex,
	textRowAt,
	textRowUnits,
	unitY,
} from "./layout";
import { finePointer, reducedMotion } from "./media";
import { pixelScale, secondsSince, state, view, type Section, type TextRow } from "./state";
import { clipBlock, focusedRow, highlightRow, placeText } from "./text-layer";

// Blue at the given opacity over white: only the red and green channels change
export function blueAt(opacity: number, alpha = 1) {
	const v = Math.round(255 * (1 - opacity));
	return `rgba(${v}, ${v}, 255, ${alpha})`;
}

// A finger does not hover, so no row is hovered in the mobile format. Beside a
// block of the homepage, its row is not hovered either.
export function hoveredRow() {
	if (state.isMobile || state.pointerY === null) return -1;
	const i = rowAt(state.pointerY);
	return isTextRow(i) && !onBlock(i, state.pointerX) ? -1 : i;
}

// 1 = colors fully inverted (at the moment of the click), 0 = original colors
export function inversionLevel() {
	return Math.max(0, Math.min(1, 1 - secondsSince(state.invertedAt) / INVERT_FADE));
}

// How far the colors of a row are inverted, 1 = fully. On the homepage, the row
// under the pointer stays inverted while it is hovered.
export const rowInversion = (i: number) =>
	!state.isParticipantPage && i === hoveredRow() ? 1 : inversionLevel();

// Draws one gradient across the screen between two heights. Inverting by a level
// of 1 turns a blue strength of x into 1 - x.
function drawGradient(row: Gradient, top: number, height: number, level: number) {
	const { canvas, ctx } = view;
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

// --- Text rows ----------------------------------------------------------------

function drawTextRow(i: number, top: number, bottom: number) {
	// Blue behind white text; the colors swap while the row is hovered or a text
	// in it has the keyboard focus
	const highlighted = hoveredRow() === i || focusedRow() === i;
	view.ctx.fillStyle = blueAt(highlighted ? 0 : 1);
	view.ctx.fillRect(0, top, view.canvas.width, bottom - top);
	highlightRow(i, highlighted);
}

// --- Blocks of the homepage ---------------------------------------------------

const easeOut = (t: number) => 1 - (1 - t) ** 3;

// How far the fray of a block reaches past its ends at most, in canvas pixels
const frayReach = (x0: number, x1: number) =>
	Math.min((x1 - x0) * FRAY_LENGTH, view.canvas.width * FRAY_MAX);

// While a block builds up, the share of each of its slices swept so far, from the
// left end of its fray to its right end, a little after the slice above. null
// once it is complete, false while nothing of it shows yet.
function introProgress(textRow: TextRow, i: number): number[] | null | false {
	if (reducedMotion.matches) return null;
	if (state.introAt === null) return false;
	const order = state.textRows.indexOf(textRow);
	const units = textRowUnits(i);
	const since = secondsSince(state.introAt) - INTRO_DELAY - order * INTRO_BLOCKS;
	if (since >= INTRO_SLICE + units * INTRO_STAGGER) return null;
	if (since <= 0) return false;
	return Array.from({ length: units }, (_, j) =>
		easeOut(Math.max(0, Math.min(1, (since - j * INTRO_STAGGER) / INTRO_SLICE))),
	);
}

// A number from 0 to 1 that stays the same for the same seed
const hash = (seed: number) => {
	const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

// The frayed ends of a block: one slice per unit, each running on past the block by
// its own length, solid at first and then tapering to nothing. An end at a screen
// edge has no room to fray and stays straight. With reduced motion the lengths
// only change with scrolling.
function drawFray(i: number, x0: number, x1: number, color: number) {
	const { canvas, ctx } = view;
	const longest = frayReach(x0, x1);
	const start = rowStart(i);
	const now = reducedMotion.matches ? 0 : performance.now() / 1000;

	for (let j = 0; j < textRowUnits(i); j++) {
		const top = unitY(start + j);
		const bottom = unitY(start + j + 1);
		const stripe = state.rows[stripeIndex(i, j)];
		if (!stripe) continue;

		for (const side of [-1, 1]) {
			const edge = side > 0 ? x1 : x0;
			if (edge <= 0 || edge >= canvas.width) continue;
			// Each slice and side drifts at its own pace, carried along by scrolling too
			const seed = rowUnit(i) * 7.3 + j * 1.7 + side;
			const turn = hash(seed) + now * FRAY_SPEED * (0.5 + hash(seed + 9)) + state.scrolled * stripe.pace;
			const wave = 0.5 + 0.5 * Math.sin(2 * Math.PI * turn);
			const length = longest * (FRAY_SHORTEST + (1 - FRAY_SHORTEST) * wave);
			const solidEnd = edge + side * length * FRAY_SOLID;
			const end = edge + side * length;

			// The solid part reaches one pixel into the block, so that no seam shows
			const inner = edge - side;
			ctx.fillStyle = blueAt(color);
			ctx.fillRect(Math.min(inner, solidEnd), top, Math.abs(solidEnd - inner), bottom - top);
			const taper = ctx.createLinearGradient(solidEnd, 0, end, 0);
			taper.addColorStop(0, blueAt(color));
			taper.addColorStop(1, blueAt(color, 0));
			ctx.fillStyle = taper;
			ctx.fillRect(Math.min(solidEnd, end), top, Math.abs(end - solidEnd), bottom - top);
		}
	}
}

// A block of the homepage: white text on a blue block over the gradients, which
// go on behind it, one stripe per unit like the other rows. While hovered,
// focused or open, the block turns white with blue text.
function drawBlockRow(textRow: TextRow, i: number, top: number, bottom: number) {
	const { canvas, ctx } = view;
	const start = rowStart(i);
	for (let j = 0; j < textRowUnits(i); j++) {
		const stripe = state.rows[stripeIndex(i, j)];
		const stripeTop = unitY(start + j);
		if (stripe) drawGradient(stripe, stripeTop, unitY(start + j + 1) - stripeTop, inversionLevel());
	}
	const { box } = textRow;
	if (!box) return;

	const highlighted =
		hoveredRow() === i ||
		focusedRow() === i ||
		state.sections.some((section) => section.open && section.row() === i);
	const color = highlighted ? 0 : 1;
	highlightRow(i, highlighted);

	// While it builds up, the block shows only the part its slices have swept
	const progress = introProgress(textRow, i);
	if (progress === false) {
		clipBlock(textRow, false);
		return;
	}
	ctx.save();
	if (progress) {
		const reach = frayReach(box.x0, box.x1);
		const from = Math.max(0, box.x0 - reach);
		const span = Math.min(canvas.width, box.x1 + reach) - from;
		const scale = pixelScale();
		ctx.beginPath();
		const edges = progress.map((share, j) => {
			const sliceTop = unitY(start + j);
			ctx.rect(from, sliceTop, span * share, unitY(start + j + 1) - sliceTop);
			return { top: (sliceTop - top) / scale, right: (from + span * share - box.x0) / scale };
		});
		ctx.clip();
		clipBlock(textRow, edges);
	} else {
		clipBlock(textRow, null);
	}
	ctx.fillStyle = blueAt(color);
	ctx.fillRect(box.x0, top, box.x1 - box.x0, bottom - top);
	drawFray(i, box.x0, box.x1, color);
	ctx.restore();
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
	for (let unit = rowUnit(TOP_ROW) + textRowUnits(TOP_ROW); unit < rowUnit(state.mainRow); unit++) {
		const from = unitY(unit);
		const to = unitY(unit + 1);
		const sample = Math.floor((from + to) / 2) - top;
		ctx.drawImage(duotone, x, sample, 1, 1, 0, from, x, to - from);
	}
	ctx.restore();
}

// --- Rows -------------------------------------------------------------------

export function drawRow(i: number) {
	const { canvas } = view;
	const row = state.rows[gradientIndex(i)];
	const top = rowTop(i);
	const bottom = rowBottom(i);

	if (!row || top >= canvas.height) return; // pushed off screen by a section
	if (isImageRow(i)) return; // drawn as one area by drawImageArea

	const textRow = textRowAt(i);
	if (textRow?.split) drawBlockRow(textRow, i, top, bottom);
	else if (textRow) drawTextRow(i, top, bottom);
	else drawGradient(row, top, bottom - top, rowInversion(i));
}

// --- Line bar -----------------------------------------------------------------

// How many lines the bar should have now: set by the cursor or a finger, from
// few at the left edge to many at the right. Without either, the number rests,
// or on a touch screen slowly rises and falls by itself.
export function barTarget() {
	const most = state.isMobile ? MOBILE_BAR_MAX : BAR_MAX;
	const fromShare = (x: number) => BAR_MIN + (most - BAR_MIN) * Math.max(0, Math.min(1, x));
	const width = view.canvas.clientWidth;
	if (state.fingerX !== null) return fromShare(state.fingerX / width);
	if (state.isMobile || !finePointer.matches) {
		const turn = (state.wanderTime * BAR_WANDER) / 10;
		return fromShare(
			0.5 + 0.45 * Math.sin(2 * Math.PI * turn) * Math.cos(2 * Math.PI * turn * 0.37),
		);
	}
	if (state.pointerX === null) return BAR_LINES;
	return fromShare(state.pointerX / width);
}

/** Moves the number of lines toward its target. With reduced motion, it does not wander. */
export function updateBar(seconds: number) {
	if (state.isParticipantPage) return;
	if (!reducedMotion.matches) state.wanderTime += seconds;
	state.barCount += (barTarget() - state.barCount) * Math.min(1, seconds * BAR_EASE);
}

// The line bar is fixed to the screen: the last row, a white band with lines
// from its top to its bottom. It lies on top of the rows and does not change
// with them. The outer lines keep the side margin to the screen edges.
export function drawLineBar() {
	if (state.isParticipantPage) return;
	const { canvas, ctx } = view;
	const scale = pixelScale();
	const width = Math.round(BAR_LINE_WIDTH * scale);
	const margin = Math.round(GRID_MARGIN * scale);
	const count = Math.max(BAR_MIN, Math.round(state.barCount)); // the bar is never empty
	const step = (canvas.width - 2 * margin - width) / (count - 1);
	const bottom = unitY(state.unitCount);
	const top = unitY(state.unitCount - BAR_UNITS);

	ctx.fillStyle = blueAt(0);
	ctx.fillRect(0, top, canvas.width, bottom - top);
	ctx.fillStyle = blueAt(1);
	for (let n = 0; n < count; n++) {
		ctx.fillRect(Math.round(margin + n * step), top, width, bottom - top);
	}
}

// Everything that changes by itself: the gradient rows and the blocks over them
export function drawGradientRows() {
	for (let i = 0; i < state.rowCount; i++) {
		if (!isTextRow(i) || textRowAt(i)?.split) drawRow(i);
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

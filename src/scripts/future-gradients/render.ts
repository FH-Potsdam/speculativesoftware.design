import { soundSwitch } from "../../data/site";
import {
	BAR_LINE_WIDTH,
	BAR_LINES,
	BAR_ROWS_BELOW,
	BAR_UNITS,
	GRID_MARGIN,
	INVERT_FADE,
	PHONE_BAR_LINE_WIDTH,
	PHONE_BAR_LINES,
} from "./config";
import { strengthAt, visibleCenters } from "./gradient";
import { fixedRow, isTextRow, rowAt, rowBottom, rowTop, sectionStart, unitY } from "./layout";
import { Sound } from "./sound";
import { pixelScale, secondsSince, state, view, type Section } from "./state";
import { focusedRow, highlightRow, placeText } from "./text-layer";

// Blue at the given opacity over white: only the red and green channels change
function blueAt(opacity: number, alpha = 1) {
	const v = Math.round(255 * (1 - opacity));
	return `rgba(${v}, ${v}, 255, ${alpha})`;
}

// The row under the mouse or pen, or under a touching finger
export const hoveredRow = () => (state.pointerY === null ? -1 : rowAt(state.pointerY));

// A text row swaps its colors while hovered or while a text in it has the keyboard
// focus. The hovered row is passed in, as it takes a search through all rows.
const isHighlighted = (i: number, hovered: number) => hovered === i || focusedRow() === i;

// 1 = colors fully inverted (at the moment of the click), 0 = original colors
export function inversionLevel() {
	return Math.max(0, Math.min(1, 1 - secondsSince(state.invertedAt) / INVERT_FADE));
}

// How far the colors of a row are inverted, 1 = fully. The row under the
// pointer stays inverted while it is hovered.
const rowInversion = (i: number, hovered: number) => (i === hovered ? 1 : inversionLevel());

// Inverting turns a blue strength of x into 1 - x
const invert = (strength: number, level: number) => strength + level * (1 - 2 * strength);

export const soundLabel = () => (Sound.playing ? soundSwitch.off : soundSwitch.on);

/** Strength of the blue a gradient row shows at a horizontal position (share of the screen width) */
export function shownStrength(i: number, x: number, hovered = hoveredRow()) {
	return invert(strengthAt(state.rows[i]!, x, state.scrolled), rowInversion(i, hovered));
}

function drawTextRow(i: number, top: number, bottom: number, hovered: number) {
	const highlighted = isHighlighted(i, hovered);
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

// --- Rows -------------------------------------------------------------------

function drawRow(i: number, hovered: number) {
	const { canvas, ctx } = view;
	const row = state.rows[i];
	const top = rowTop(i);
	const bottom = rowBottom(i);
	const height = bottom - top;

	if (!row || top >= canvas.height) return; // pushed off screen by a section

	if (isTextRow(i)) {
		drawTextRow(i, top, bottom, hovered);
		return;
	}

	const level = rowInversion(i, hovered);
	const shade = (strength: number, alpha?: number) => blueAt(invert(strength, level), alpha);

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

// The line bar is fixed to the screen and lies on top of the rows. Each line
// takes the opposite of what is behind it: white on blue and blue on white. The
// outer lines keep the side margin to the screen edges.
function drawLineBar(hovered: number) {
	const { canvas, ctx } = view;
	const scale = pixelScale();
	const lines = state.isMobile ? PHONE_BAR_LINES : BAR_LINES;
	// Not rounded on phones, where a pixel more or less would show in the thickness
	const width = state.isMobile ? PHONE_BAR_LINE_WIDTH * scale : Math.round(BAR_LINE_WIDTH * scale);
	const margin = Math.round(GRID_MARGIN * scale);
	const step = (canvas.width - 2 * margin - width) / (lines - 1);
	const base = state.unitCount - BAR_ROWS_BELOW;
	const bottom = unitY(base);
	const top = unitY(base - BAR_UNITS);

	// The rows behind the bar, which open sections may have moved
	const behind: { i: number; from: number; to: number }[] = [];
	for (let i = 0; i < state.slots.length; i++) {
		const from = Math.max(top, rowTop(i));
		const to = Math.min(bottom, rowBottom(i));
		if (to > from) behind.push({ i, from, to });
	}

	for (let n = 0; n < lines; n++) {
		const left = Math.round(margin + n * step);
		// Where no row is, an information section lies behind
		ctx.fillStyle = blueAt(1);
		ctx.fillRect(left, top, width, bottom - top);

		for (const { i, from, to } of behind) {
			const strength = isTextRow(i)
				? isHighlighted(i, hovered)
					? 0
					: 1
				: shownStrength(i, (left + width / 2) / canvas.width, hovered);
			ctx.fillStyle = blueAt(strength > 0.5 ? 0 : 1);
			ctx.fillRect(left, from, width, to - from);
		}
	}
}

// What lies on top of the rows: the fixed row of the phone format and the line bar
function drawOnTop(hovered: number) {
	const fixed = fixedRow();
	if (fixed >= 0) drawRow(fixed, hovered);
	drawLineBar(hovered);
}

export function drawGradientRows() {
	const hovered = hoveredRow();
	for (let i = 0; i < state.slots.length; i++) {
		if (!isTextRow(i)) drawRow(i, hovered);
	}
	drawOnTop(hovered); // the redrawn rows may lie under it
}

/** Redraws a row whose hover has changed */
export function redrawRow(i: number) {
	const hovered = hoveredRow();
	drawRow(i, hovered);
	drawOnTop(hovered);
}

// The horizontal line is hidden over the text rows, where it would cross the texts
export function showHorizontalLine(y: number) {
	view.crossH.style.visibility = isTextRow(rowAt(y)) ? "hidden" : "visible";
}

export function drawAll() {
	if (state.slots.length === 0) return;
	const fixed = fixedRow();
	const hovered = hoveredRow();
	for (let i = 0; i < state.slots.length; i++) {
		if (i !== fixed) drawRow(i, hovered);
	}
	state.sections.forEach(drawSection);
	drawOnTop(hovered);
	placeText();
	// Rows can move under a resting mouse
	if (view.crossV.style.visibility === "visible" && state.pointerY !== null) {
		showHorizontalLine(state.pointerY);
	}
}

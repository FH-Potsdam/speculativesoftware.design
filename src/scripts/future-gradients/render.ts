import {
	BAR_LINE_WIDTH,
	BAR_LINES,
	GLITCH_CONTRAST,
	GLITCH_LEVELS,
	GLITCH_OPACITY,
	GLITCH_TRANSLUCENT_RATIO,
	GRID_MARGIN,
	INVERT_FADE,
	PHONE_BAR_LINE_WIDTH,
	PHONE_BAR_LINES,
} from "./config";
import { firstCenter, strengthAt, type Gradient } from "./gradient";
import {
	barRows,
	fixedRows,
	isTextRow,
	rowAt,
	rowBottom,
	rowTop,
	sectionStart,
	unitY,
} from "./layout";
import { between } from "./random";
import { pixelScale, secondsSince, state, view, type GlitchStrip, type Section } from "./state";
import { focusedRow, highlightRow, placeText } from "./text-layer";

// Blue at the given opacity over white: only the red and green channels change
function blueAt(opacity: number, alpha = 1) {
	const v = Math.round(255 * (1 - opacity));
	return `rgba(${v}, ${v}, 255, ${alpha})`;
}

// The row under the mouse or pen, or under a touching finger
export const hoveredRow = () => (state.pointerY === null ? -1 : rowAt(state.pointerY));

// Desktop menu labels highlight individually in CSS; the bar behind them stays blue.
function isHighlighted(i: number, hovered: number) {
	const name = state.slots[i]?.textRow?.name;
	if (!state.isMobile && (name === "top" || name === "bottom")) return false;
	return hovered === i || focusedRow() === i;
}

// 1 = colors fully inverted (at the moment of the click), 0 = original colors
export function inversionLevel() {
	return Math.max(0, Math.min(1, 1 - secondsSince(state.invertedAt) / INVERT_FADE));
}

// How far the colors of a row are inverted, 1 = fully. The row under the
// pointer stays inverted while it is hovered.
const rowInversion = (i: number, hovered: number) => (i === hovered ? 1 : inversionLevel());

// Inverting turns a blue strength of x into 1 - x
const invert = (strength: number, level: number) => strength + level * (1 - 2 * strength);

/** Strength of the blue a gradient row shows at a horizontal position (share of the screen width) */
export function shownStrength(i: number, x: number, hovered: number) {
	return invert(strengthAt(state.rows[i]!, x, state.scrolled), rowInversion(i, hovered));
}

// Blue behind a text row, white while it is highlighted; an inverted row the other way round
function textRowStrength(i: number, highlighted: boolean) {
	return highlighted === Boolean(state.slots[i]?.textRow?.inverted) ? 1 : 0;
}

function drawTextRow(i: number, top: number, bottom: number, hovered: number) {
	const highlighted = isHighlighted(i, hovered);
	view.ctx.fillStyle = blueAt(textRowStrength(i, highlighted));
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

// Draws a gradient across the screen, from top over the given height
function paintGradient(row: Gradient, top: number, height: number, level: number) {
	const { canvas, ctx } = view;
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

		const first = firstCenter(row, band.center.value, halfWidth, state.scrolled);
		for (let center = first; center - halfWidth < 1; center += row.period) {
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

// Wrap the displaced scanline at the canvas edge and quantize its blue levels.
function paintStrip(strip: GlitchStrip, top: number, height: number, level: number) {
	const { canvas, ctx } = view;
	const steps = GLITCH_LEVELS - 1;
	const start = Math.round(strip.left * canvas.width);
	const end = Math.round((strip.left + strip.width) * canvas.width);
	const block = Math.max(1, Math.round(strip.block * canvas.width));
	for (let left = start, i = 0; left < end; left += block, i++) {
		const right = Math.min(end, left + block);
		const x = (left + right) / (2 * canvas.width) - strip.shift;
		const sample = strengthAt(strip.source, x - Math.floor(x), state.scrolled);
		const shade = Math.max(0, Math.min(1, (sample - 0.5) * GLITCH_CONTRAST + 0.5));
		const opacity = (strip.opacities[i] ??=
			Math.random() < GLITCH_TRANSLUCENT_RATIO ? between(GLITCH_OPACITY) : 1);
		ctx.fillStyle = blueAt(invert(Math.round(shade * steps) / steps, level), opacity);
		ctx.fillRect(left, top, right - left, height);
	}
}

function drawRow(i: number, hovered: number) {
	const { canvas } = view;
	const row = state.rows[i];
	const top = rowTop(i);
	const bottom = rowBottom(i);
	const height = bottom - top;

	if (!row || top >= canvas.height) return; // pushed off screen by a section

	const strip = state.strips.get(i);
	if (isTextRow(i)) drawTextRow(i, top, bottom, hovered);
	else paintGradient(row, top, height, rowInversion(i, hovered));
	if (strip) paintStrip(strip, top, height, inversionLevel());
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
	const bar = barRows();
	const bottom = unitY(bar.bottom);
	const top = unitY(bar.top);

	const lineLeft = (n: number) => Math.round(margin + n * step);

	// Where no row is, an information section lies behind
	ctx.fillStyle = blueAt(1);
	for (let n = 0; n < lines; n++) ctx.fillRect(lineLeft(n), top, width, bottom - top);

	// The rows behind the bar, which open sections may have moved
	for (let i = 0; i < state.slots.length; i++) {
		const from = Math.max(top, rowTop(i));
		const to = Math.min(bottom, rowBottom(i));
		if (to <= from) continue;
		// A text row is the same behind every line
		const text = isTextRow(i) ? textRowStrength(i, isHighlighted(i, hovered)) : null;
		for (let n = 0; n < lines; n++) {
			const left = lineLeft(n);
			const strength = text ?? shownStrength(i, (left + width / 2) / canvas.width, hovered);
			ctx.fillStyle = blueAt(strength > 0.5 ? 0 : 1);
			ctx.fillRect(left, from, width, to - from);
		}
	}
}

// What lies on top of the rows: the fixed rows and the line bar
function drawOnTop(hovered: number) {
	for (const i of fixedRows()) drawRow(i, hovered);
	drawLineBar(hovered);
}

export function drawGradientRows() {
	const hovered = hoveredRow();
	for (let i = 0; i < state.slots.length; i++) {
		if (!isTextRow(i) || state.strips.has(i)) drawRow(i, hovered);
	}
	drawOnTop(hovered); // the redrawn rows may lie under it
}

/** Redraws a row whose hover has changed */
export function redrawRow(i: number) {
	const hovered = hoveredRow();
	drawRow(i, hovered);
	drawOnTop(hovered);
}

// The horizontal line follows the cross cursor.
export function showHorizontalLine() {
	view.crossH.toggleAttribute("data-visible", true);
}

export function drawAll() {
	if (state.slots.length === 0) return;
	const fixed = fixedRows();
	const hovered = hoveredRow();
	for (let i = 0; i < state.slots.length; i++) {
		if (!fixed.includes(i)) drawRow(i, hovered);
	}
	state.sections.forEach(drawSection);
	drawOnTop(hovered);
	placeText();
	// Rows can move under a resting mouse
	if (view.crossV.hasAttribute("data-visible") && state.pointerY !== null) {
		showHorizontalLine();
	}
}

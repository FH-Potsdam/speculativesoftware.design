// ABOUTME: Schedules bursts of displaced gradient strips and distorted display text.
// ABOUTME: Increases the intensity near the pointer and settles after a click or tap.

import {
	GLITCH_BAND_ROWS,
	GLITCH_BLOCK_WIDTH,
	GLITCH_CALM,
	GLITCH_CENTER_RATE,
	GLITCH_CENTER_STRENGTH,
	GLITCH_DRIFT,
	GLITCH_DURATION,
	GLITCH_GROUP_ROWS,
	GLITCH_INTERVAL,
	GLITCH_OPENING_DELAY,
	GLITCH_ROW_BOOST,
	GLITCH_ROW_FIELD,
	GLITCH_ROW_STRETCH,
	GLITCH_ROW_SWAP_RATIO,
	GLITCH_ROWS,
	GLITCH_SHIFT_RETENTION,
	GLITCH_STRIP_SHIFT,
	GLITCH_STRIP_WIDTH,
	GLITCH_TEAR_BLOCK,
	GLITCH_TEAR_ROWS,
	GLITCH_TEAR_WIDTH,
	GLITCH_TICKER_JUMP,
	GLITCH_TICKER_LETTERS,
	GLITCH_TITLE_SHIFT,
	GLITCH_TUBE_BREAK,
	GLITCH_TUBE_FLICKER,
	GLITCH_TUBE_GAP,
	GLITCH_TUBE_LENGTH,
	GLITCH_TUBE_SPACING,
	GLITCH_TUBE_WEIGHT,
} from "./config";
import { isTextRow, rowOfItem } from "./layout";
import { reducedMotion } from "./media";
import { between, pick } from "./random";
import { state, view } from "./state";
import { moveTickers } from "./text-layer";

let root: HTMLElement;
let onFlicker: (loss: number) => void;
let remaining = 0;
let cutDuration = 0;
let cutsLeft = 0;
let wait = between(GLITCH_INTERVAL);
let calm = GLITCH_OPENING_DELAY;

const direction = () => (Math.random() < 0.5 ? -1 : 1);
const amplify = (limit: number, proximity: number) => 1 + (limit - 1) * proximity;

// Distance from the center, normalized independently on each axis.
function proximity() {
	const { pointerX, pointerY } = state;
	if (pointerX === null || pointerY === null) return 0;
	const { width, height } = view.canvas;
	const x = (pointerX * devicePixelRatio) / width - 0.5;
	const y = (pointerY * devicePixelRatio) / height - 0.5;
	return Math.max(0, 1 - 2 * Math.hypot(x, y));
}

function tearRows(near: number) {
	state.strips.clear();
	const strength = amplify(GLITCH_CENTER_STRENGTH, near);
	const rows = state.slots.flatMap(({ top, units, textRow }, index) => {
		const center = (top + units / 2) / state.unitCount;
		return !textRow && Math.abs(center - 0.5) <= GLITCH_ROW_FIELD ? [index] : [];
	});
	const count = Math.round(between(GLITCH_ROWS) * amplify(GLITCH_ROW_BOOST, near));
	while (state.strips.size < count && rows.length) {
		const start = Math.floor(Math.random() * rows.length);
		const bandRows = Math.max(1, Math.round(between(GLITCH_BAND_ROWS)));
		const length = Math.min(count - state.strips.size, bandRows);
		const width = between(GLITCH_STRIP_WIDTH);
		const left = between([0, 1 - width]);
		const shift = direction() * between(GLITCH_STRIP_SHIFT) * strength;
		const drift = between(GLITCH_DRIFT);
		const block = between(GLITCH_BLOCK_WIDTH) * strength;
		const source = state.rows[pick(rows)]!;
		// Drag a single scanline down the band, stopping at text or another tear.
		const first = rows[start]!;
		for (let offset = 0; offset < length && rows[start] === first + offset; offset++) {
			rows.splice(start, 1);
			state.strips.set(first + offset, {
				source,
				left,
				width,
				shift: shift + offset * drift,
				block,
				opacities: [],
			});
		}
	}
}

// Anchor the masks at the start of each cut so they travel with the letters.
function measureLetters() {
	const lines = [...root.querySelectorAll(".ticker__track")].map((track) => {
		const origin = track.getBoundingClientRect().left;
		return [...track.querySelectorAll<HTMLElement>(".ticker__letter")].flatMap((letter) => {
			const { left, right } = letter.getBoundingClientRect();
			return right > 0 && left < window.innerWidth ? [{ letter, left, right, origin }] : [];
		});
	});
	for (const line of lines) {
		for (const { letter, left, origin } of line) {
			letter.style.setProperty("--tear-x", `${-left}px`);
			letter.style.setProperty("--tube-x", `${origin - left}px`);
		}
	}
	return lines;
}

let lines: ReturnType<typeof measureLetters> = [];
const shifted: HTMLElement[] = [];

function resetLetters() {
	for (const letter of shifted) letter.style.removeProperty("top");
	shifted.length = 0;
	for (const { letter } of lines.flat()) {
		letter.style.removeProperty("--tear-x");
		letter.style.removeProperty("--tube-x");
	}
	lines = [];
}

function shiftLetters(left: number, right: number) {
	resetLetters();
	lines = measureLetters();
	const title = root.querySelector<HTMLElement>('[data-item="title"]')!;
	const titleSize = parseFloat(getComputedStyle(title).fontSize);
	for (const line of lines) {
		const letters = line.filter((bounds) => bounds.left >= left && bounds.right <= right);
		for (let i = 0; i < GLITCH_TICKER_LETTERS && letters.length; i++) {
			const index = Math.floor(Math.random() * letters.length);
			shifted.push(letters.splice(index, 1)[0]!.letter);
		}
	}
	for (const letter of shifted) {
		letter.style.top = `${(direction() * pick(GLITCH_TITLE_SHIFT)) / titleSize}em`;
	}
}

// Align the text flicker with the surrounding gradient strips, leaving the bars solid.
function tearCenter(near: number) {
	const width = between(GLITCH_TEAR_WIDTH);
	const left = between([0, 1 - width]);
	shiftLetters(left * window.innerWidth, (left + width) * window.innerWidth);
	root.style.setProperty("--tear-left", `${left * 100}%`);
	root.style.setProperty("--tear-right", `${(left + width) * 100}%`);

	const strength = amplify(GLITCH_CENTER_STRENGTH, near);
	const margin = Math.round(between(GLITCH_TEAR_ROWS));
	const first = Math.max(0, rowOfItem("date") - margin);
	const last = Math.min(rowOfItem("subtitle") + margin, rowOfItem("sound") - 1);
	for (let i = first; i <= last;) {
		const length = Math.max(1, Math.round(between(GLITCH_BAND_ROWS)));
		const end = Math.min(i + length, last + 1);
		const source = state.rows[i]!;
		const block = between(GLITCH_TEAR_BLOCK) * strength;
		const shift = direction() * between(GLITCH_STRIP_SHIFT) * strength;
		for (; i < end; i++) {
			if (isTextRow(i)) continue;
			state.strips.set(i, { source, left, width, shift, block, opacities: [] });
		}
	}
}

// Each group gives most of its height to one row. Text bars and group edges stay fixed.
function stretchRows() {
	state.edgeOffsets.length = 0;
	for (let first = 0; first < state.slots.length;) {
		if (isTextRow(first)) {
			first++;
			continue;
		}
		const size = Math.round(between(GLITCH_GROUP_ROWS));
		let end = first + 1;
		while (end < state.slots.length && end - first < size && !isTextRow(end)) end++;
		if (end - first >= GLITCH_GROUP_ROWS[0]) {
			const tall = first + Math.floor(Math.random() * (end - first));
			const shift = state.slots[first]!.units * between(GLITCH_ROW_STRETCH);
			for (let edge = first + 1; edge < end; edge++) {
				const anchor = edge <= tall ? first : end;
				state.edgeOffsets[edge] = (anchor - edge) * shift;
			}
		}
		first = end;
	}
}

// The same segments lose power, catch, then falter again.
function cut(near: number) {
	moveTickers(0, direction() * between(GLITCH_TICKER_JUMP));
	tearRows(near);
	tearCenter(near);
	stretchRows();
	const light = GLITCH_TUBE_FLICKER[GLITCH_TUBE_FLICKER.length - cutsLeft]!;
	const [dim, bright] = GLITCH_TUBE_WEIGHT;
	root.style.setProperty("--tube-light", String(light));
	root.style.setProperty("--tube-weight", String(dim + light * (bright - dim)));
	onFlicker(1 - light);
}

// Keep the last visible cut's displacement on the gradients themselves, not the sampled strips.
function retainDisplacement() {
	const { rows, strips } = state;
	for (const [i, strip] of strips) {
		const row = rows[i]!;
		row.offset = (row.offset + strip.shift * GLITCH_SHIFT_RETENTION) % row.period;
	}

	// Pair only adjacent torn rows, so no gradient moves twice or crosses a text bar.
	for (let i = 0; i + 1 < state.slots.length; i++) {
		if (!strips.has(i) || !strips.has(i + 1)) continue;
		if (Math.random() < GLITCH_ROW_SWAP_RATIO) {
			[rows[i], rows[i + 1]] = [rows[i + 1]!, rows[i]!];
		}
		i++;
	}
}

function clear() {
	if (!root.hasAttribute("data-glitch")) return false;
	retainDisplacement();
	root.removeAttribute("data-glitch");
	resetLetters();
	root.style.removeProperty("--tear-left");
	root.style.removeProperty("--tear-right");
	for (const name of ["light", "weight", "break", "gap", "length", "spacing"]) {
		root.style.removeProperty(`--tube-${name}`);
	}
	remaining = 0;
	onFlicker(0);
	state.strips.clear();
	state.edgeOffsets.length = 0;
	return true;
}

export const Glitch = {
	get active() {
		return remaining > 0;
	},

	attach(element: HTMLElement, flicker: (loss: number) => void) {
		root = element;
		onFlicker = flicker;
	},

	/** Advances the burst clock and reports whether the canvas needs a redraw. */
	advance(seconds: number) {
		if (reducedMotion.matches || document.hidden || !state.fontsLoaded) return clear();
		if (calm > 0) {
			calm -= seconds;
			return false;
		}
		if (remaining > 0) {
			remaining -= seconds;
			if (remaining <= 0) return clear();
			const cuts = Math.ceil(remaining / cutDuration);
			if (cuts >= cutsLeft) return false;
			cutsLeft = cuts;
			cut(proximity());
			return true;
		}
		const near = proximity();
		wait -= seconds * amplify(GLITCH_CENTER_RATE, near);
		if (wait > 0) return false;

		wait = between(GLITCH_INTERVAL);
		remaining = between(GLITCH_DURATION);
		cutsLeft = GLITCH_TUBE_FLICKER.length;
		cutDuration = remaining / cutsLeft;
		root.style.setProperty("--tube-break", `${between(GLITCH_TUBE_BREAK)}%`);
		root.style.setProperty("--tube-gap", `${GLITCH_TUBE_GAP}em`);
		root.style.setProperty("--tube-length", `${between(GLITCH_TUBE_LENGTH)}ch`);
		root.style.setProperty("--tube-spacing", `${between(GLITCH_TUBE_SPACING)}ch`);
		cut(near);
		root.setAttribute("data-glitch", "");
		return true;
	},

	settle() {
		calm = Math.max(calm, GLITCH_CALM);
		wait = between(GLITCH_INTERVAL);
		return clear();
	},

	clear,
};

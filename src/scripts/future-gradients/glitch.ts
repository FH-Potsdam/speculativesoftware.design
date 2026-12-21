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
	GLITCH_INTERVAL,
	GLITCH_ROW_BOOST,
	GLITCH_ROW_FIELD,
	GLITCH_ROWS,
	GLITCH_STRIP_SHIFT,
	GLITCH_STRIP_WIDTH,
	GLITCH_TUBE_BREAK,
	GLITCH_TUBE_FLICKER,
	GLITCH_TUBE_GAP,
	GLITCH_TUBE_LENGTH,
	GLITCH_TUBE_SPACING,
	GLITCH_TUBE_WEIGHT,
} from "./config";
import { reducedMotion } from "./media";
import { between, pick } from "./random";
import { state, view } from "./state";

let tickers: HTMLElement[] = [];
let active: HTMLElement | null = null;
let remaining = 0;
let cutDuration = 0;
let cutsLeft = 0;
let wait = between(GLITCH_INTERVAL);
let calm = 0;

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
			});
		}
	}
}

// The same segments lose power, catch, then falter again without moving the letters.
function cut(ticker: HTMLElement, near: number) {
	tearRows(near);
	const light = GLITCH_TUBE_FLICKER[GLITCH_TUBE_FLICKER.length - cutsLeft]!;
	const [dim, bright] = GLITCH_TUBE_WEIGHT;
	ticker.style.setProperty("--tube-light", String(light));
	ticker.style.setProperty("--tube-weight", String(dim + light * (bright - dim)));
}

function clear() {
	if (!active) return false;
	active.removeAttribute("data-glitch");
	for (const name of ["light", "weight", "break", "gap", "length", "spacing"]) {
		active.style.removeProperty(`--tube-${name}`);
	}
	active = null;
	state.strips.clear();
	return true;
}

export const Glitch = {
	attach(root: HTMLElement) {
		tickers = [...root.querySelectorAll<HTMLElement>(".ticker[data-item]")];
	},

	/** Advances the burst clock and reports whether the canvas needs a redraw. */
	advance(seconds: number) {
		if (reducedMotion.matches || document.hidden || !state.fontsLoaded) return clear();
		if (calm > 0) {
			calm -= seconds;
			return false;
		}
		if (active) {
			remaining -= seconds;
			if (remaining <= 0) return clear();
			const cuts = Math.ceil(remaining / cutDuration);
			if (cuts >= cutsLeft) return false;
			cutsLeft = cuts;
			cut(active, proximity());
			return true;
		}
		const near = proximity();
		wait -= seconds * amplify(GLITCH_CENTER_RATE, near);
		if (wait > 0) return false;

		wait = between(GLITCH_INTERVAL);
		remaining = between(GLITCH_DURATION);
		cutsLeft = GLITCH_TUBE_FLICKER.length;
		cutDuration = remaining / cutsLeft;
		active = pick(tickers);
		active.style.setProperty("--tube-break", `${between(GLITCH_TUBE_BREAK)}%`);
		active.style.setProperty("--tube-gap", `${GLITCH_TUBE_GAP}em`);
		active.style.setProperty("--tube-length", `${between(GLITCH_TUBE_LENGTH)}ch`);
		active.style.setProperty("--tube-spacing", `${between(GLITCH_TUBE_SPACING)}ch`);
		cut(active, near);
		active.setAttribute("data-glitch", "");
		return true;
	},

	settle() {
		calm = GLITCH_CALM;
		wait = between(GLITCH_INTERVAL);
		return clear();
	},

	clear,
};

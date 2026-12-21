// ABOUTME: Schedules bursts of displaced gradient strips and distorted display text.
// ABOUTME: Increases the intensity near the pointer and settles after a click or tap.

import {
	GLITCH_BLOCK_WIDTH,
	GLITCH_CALM,
	GLITCH_CENTER_RATE,
	GLITCH_CENTER_STRENGTH,
	GLITCH_DURATION,
	GLITCH_INTERVAL,
	GLITCH_ROW_BOOST,
	GLITCH_ROW_FIELD,
	GLITCH_ROWS,
	GLITCH_STRIP_HEIGHT,
	GLITCH_STRIP_SHIFT,
	GLITCH_STRIP_WIDTH,
	GLITCH_TYPE_FEATURES,
	GLITCH_TYPE_HEIGHT,
	GLITCH_TYPE_SKEW,
} from "./config";
import { reducedMotion } from "./media";
import { between, pick } from "./random";
import { state, view, type TickerName } from "./state";

let tickers: HTMLElement[] = [];
let active: HTMLElement | null = null;
let remaining = 0;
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

function tearRows(near: number, strength: number) {
	const rows = state.slots.flatMap(({ top, units, textRow }, index) => {
		const center = (top + units / 2) / state.unitCount;
		return !textRow && Math.abs(center - 0.5) <= GLITCH_ROW_FIELD ? [index] : [];
	});
	const count = Math.round(between(GLITCH_ROWS) * amplify(GLITCH_ROW_BOOST, near));
	for (let n = 0; n < count && rows.length; n++) {
		const [row] = rows.splice(Math.floor(Math.random() * rows.length), 1);
		const width = between(GLITCH_STRIP_WIDTH);
		const height = between(GLITCH_STRIP_HEIGHT);
		state.strips.set(row!, {
			left: between([0, 1 - width]),
			width,
			top: between([0, 1 - height]),
			height,
			shift: direction() * between(GLITCH_STRIP_SHIFT) * strength,
			block: between(GLITCH_BLOCK_WIDTH) * strength,
		});
	}
}

function clear() {
	if (!active) return false;
	active.removeAttribute("data-glitch");
	active.style.removeProperty("--glitch-feature");
	active.style.removeProperty("--glitch-skew");
	active.style.removeProperty("--glitch-height");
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
			return remaining <= 0 && clear();
		}
		const near = proximity();
		wait -= seconds * amplify(GLITCH_CENTER_RATE, near);
		if (wait > 0) return false;

		wait = between(GLITCH_INTERVAL);
		remaining = between(GLITCH_DURATION);
		const strength = amplify(GLITCH_CENTER_STRENGTH, near);
		tearRows(near, strength);
		active = pick(tickers);
		const feature = pick(GLITCH_TYPE_FEATURES[active.dataset.item as TickerName]);
		active.style.setProperty("--glitch-feature", `"${feature}"`);
		active.style.setProperty(
			"--glitch-skew",
			`${direction() * between(GLITCH_TYPE_SKEW) * strength}deg`,
		);
		active.style.setProperty("--glitch-height", String(between(GLITCH_TYPE_HEIGHT)));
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

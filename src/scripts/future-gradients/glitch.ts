// ABOUTME: Makes gradient rows flicker after a click on a gradient row.
// ABOUTME: Combines visual flashes with bursts of distorted noise.
// The glitch: a moment after a click on a gradient row, some of the gradient rows
// flicker like a failing light bulb. They flash pure white, or pure blue, or
// change in number and height and tear their gradients, or mix these three, each
// flash with a crackle of distorted noise. Text rows are never touched.

import {
	GLITCH_DELAY,
	GLITCH_DURATION,
	GLITCH_FEWER,
	GLITCH_FLASH,
	GLITCH_GAP,
	GLITCH_MAX_FLASHES,
	GLITCH_MIN_PART,
	GLITCH_MIN_SHARE,
	GLITCH_MISS,
	GLITCH_MORE,
	GLITCH_PAUSE,
	GLITCH_PAUSE_CHANCE,
} from "./config";
import { createGradient, type Gradient } from "./gradient";
import { isTextRow, resizableRuns } from "./layout";
import { reducedMotion } from "./media";
import { between, pick, someOf } from "./random";
import { Sound } from "./sound";
import { state, type GlitchPiece } from "./state";

type Effect = "white" | "blue" | "shape";
const EFFECTS: readonly Effect[] = ["white", "blue", "shape"];

let timer = 0;
let redraw = () => {};
// When the latest flashes started, in seconds
const flashes: number[] = [];

const now = () => performance.now() / 1000;

function show(looks: (GlitchPiece[] | undefined)[]) {
	state.looks = looks;
	redraw();
}

// The row's own gradient torn sideways, or for a moment another one altogether
const broken = (row: Gradient): Gradient =>
	Math.random() < 0.5
		? { ...row, offset: row.offset + Math.random() * row.period }
		: createGradient(state.scrolled);

// What one row shows from top to bottom when it is not divided
const whole = (look: Pick<GlitchPiece, "solid" | "gradient">): GlitchPiece[] => [
	{ from: 0, to: 1, ...look },
];

// Pure white, pure blue, or the given gradient broken
const appearance = (effect: Effect, row: Gradient) =>
	effect === "shape" ? { gradient: broken(row) } : ({ solid: effect === "white" ? 0 : 1 } as const);

// Divides part of a run of rows anew: into far fewer or far more rows than it
// had, of very unequal heights. The part as a whole stays as high, so nothing
// around it moves. Each old row gets the pieces of the new rows that lie on it.
function divide(run: number[], effects: Effect[], looks: (GlitchPiece[] | undefined)[]) {
	const length = Math.ceil(run.length * between([GLITCH_MIN_PART, 1]));
	const first = Math.floor(Math.random() * (run.length - length + 1));
	const part = run.slice(first, first + length);

	const factor = between(Math.random() < 0.5 ? GLITCH_FEWER : GLITCH_MORE);
	const count = Math.max(1, Math.round(part.length * factor));
	// A high power makes most rows thin and a few very high
	const weights = Array.from({ length: count }, () => 0.04 + Math.random() ** 4);
	const weight = weights.reduce((sum, value) => sum + value, 0);

	const start = state.slots[part[0]!]!.top;
	const height = part.reduce((sum, i) => sum + state.slots[i]!.units, 0);
	let top = start;
	const rows = weights.map((share) => {
		const source = state.rows[pick(part)]!;
		const row = { top, end: top + (height * share) / weight, ...appearance(pick(effects), source) };
		top = row.end;
		return row;
	});

	for (const i of part) {
		const { top, units } = state.slots[i]!;
		looks[i] = rows
			.filter((row) => row.end > top && row.top < top + units)
			.map(({ top: from, end: to, ...look }) => ({
				...look,
				from: Math.max(0, (from - top) / units),
				to: Math.min(1, (to - top) / units),
			}));
	}
}

// How the affected rows look during one flash
function flash(rows: number[], effects: Effect[]) {
	const looks: (GlitchPiece[] | undefined)[] = [];
	for (const i of rows) {
		// Not every row catches every flash, as with a loose contact. After a resize
		// a row number may no longer be a gradient row.
		if (!state.slots[i] || isTextRow(i) || Math.random() < GLITCH_MISS) continue;
		looks[i] = whole(appearance(pick(effects), state.rows[i]!));
	}
	// The third glitch also changes how many rows there are and how high they are
	if (effects.includes("shape")) {
		for (const run of resizableRuns()) divide(run, effects, looks);
	}
	return looks;
}

// One step of a running glitch: a flash goes on, or the one that is on goes off
function flicker(rows: number[], effects: Effect[], end: number, lit: boolean) {
	const time = now();
	if (lit) show([]);
	if (time >= end) return;

	let wait: number;
	if (lit) {
		// Mostly a quick stutter, now and then a longer hesitation
		wait = between(Math.random() < GLITCH_PAUSE_CHANCE ? GLITCH_PAUSE : GLITCH_GAP);
	} else {
		while (flashes.length > 0 && time - flashes[0]! >= 1) flashes.shift();
		if (flashes.length < GLITCH_MAX_FLASHES) {
			flashes.push(time);
			wait = Math.min(between(GLITCH_FLASH), Math.max(0.03, end - time));
			show(flash(rows, effects));
			Sound.burst(wait);
			lit = true;
			timer = window.setTimeout(flicker, wait * 1000, rows, effects, end, lit);
			return;
		}
		wait = flashes[0]! + 1 - time; // until a further flash is allowed
	}
	timer = window.setTimeout(flicker, wait * 1000, rows, effects, end, false);
}

// Picks one of the four glitches and the rows it hits
function start() {
	clearTimeout(timer); // a later glitch takes over from one still running
	if (state.looks.length > 0) show([]);
	const gradientRows = state.slots.flatMap((slot, i) => (slot.textRow ? [] : [i]));
	const rows = someOf(gradientRows, Math.ceil(gradientRows.length * GLITCH_MIN_SHARE));
	const kind = Math.floor(Math.random() * (EFFECTS.length + 1));
	// The fourth is a combination of two or all three
	const effects = kind < EFFECTS.length ? [EFFECTS[kind]!] : someOf(EFFECTS, 2);
	flicker(rows, effects, now() + between(GLITCH_DURATION), false);
}

export const Glitch = {
	/**
	 * Sets off a glitch after a random delay. Not with reduced motion, as it is
	 * movement and flashing.
	 */
	schedule() {
		if (!reducedMotion.matches) window.setTimeout(start, between(GLITCH_DELAY) * 1000);
	},

	/** Draws the gradient rows again, as they flash and return */
	set onChange(handler: () => void) {
		redraw = handler;
	},
};

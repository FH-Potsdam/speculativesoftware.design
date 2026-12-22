// All text is real HTML, rendered by PageContent.astro. The canvas paints only
// what lies behind it: the gradient rows, the blue of the text rows, the white
// of the information sections and the line bar. This module places the HTML on
// the same rows: CSS sets the horizontal grid and the type, and the row
// geometry from layout.ts sets the vertical positions, so text and canvas
// always meet.

import {
	barRows,
	fixedRows,
	linesStart,
	rowBottom,
	rowOfItem,
	rowTop,
	sectionRoom,
	sectionStart,
	unitY,
} from "./layout";
import { soundSwitch } from "../../data/site";
import { drawAll } from "./render";
import { Sound } from "./sound";
import {
	pixelScale,
	state,
	unitPixels,
	type ItemName,
	type Section,
	type SectionName,
	type TickerName,
} from "./state";

interface TextActions {
	/** A text row was activated, as by a click on it, or on the button of a section */
	activateRow(row: number, section?: SectionName): void;
	closeSections(): void;
	toggleSound(): void;
}

let root: HTMLElement | null = null;
let soundButton: HTMLButtonElement | null = null;
// Every text of the rows, by name
const items = new Map<ItemName, HTMLElement>();
// The running lines, found once
const tickerTracks = new Map<TickerName, HTMLElement>();
// How each of them runs: the width of one round, its speed, and how far into the
// round it is, all in CSS pixels
const tickerRuns = new Map<TickerName, { round: number; speed: number; offset: number }>();
// The sections' texts, by section name
const panels = new Map<SectionName, HTMLElement>();
// Heights of the sections in CSS pixels, as last measured
const panelHeights = new Map<SectionName, number>();

/** Index of the text row with a keyboard-focused element, or -1 */
export function focusedRow() {
	const element = document.activeElement as HTMLElement | null;
	if (!element?.matches(":focus-visible")) return -1;
	const item = element.closest<HTMLElement>("[data-item]")?.dataset.item;
	return item ? rowOfItem(item as ItemName) : -1;
}

/** Swaps the colors of a row's texts, as the canvas swaps the colors behind them */
export function highlightRow(i: number, on: boolean) {
	for (const row of state.textRows) {
		if (row.index !== i) continue;
		for (const item of row.items) items.get(item)?.toggleAttribute("data-highlighted", on);
	}
}

export function attachTextLayer(element: HTMLElement, actions: TextActions) {
	root = element;
	soundButton = root.querySelector<HTMLButtonElement>("[data-sound]");
	for (const text of root.querySelectorAll<HTMLElement>(".row-text[data-item]")) {
		items.set(text.dataset.item as ItemName, text);
		const track = text.querySelector<HTMLElement>("[data-ticker-track]");
		if (track) tickerTracks.set(text.dataset.item as TickerName, track);
	}
	for (const panel of root.querySelectorAll<HTMLElement>(".panel[data-panel]")) {
		panels.set(panel.dataset.panel as SectionName, panel);
	}

	if (soundButton) soundButton.hidden = false;
	showSoundLabel();

	root.addEventListener("click", (event) => {
		// The end of a drag that started on a text is not a click, and does not follow
		// a link. Enter and Space (detail 0) always are, even after a drag.
		if (event.detail !== 0 && state.dragged) {
			event.preventDefault();
			return;
		}
		const target = event.target as Element;
		if (target.closest("[data-sound]")) {
			actions.toggleSound();
			return;
		}
		if (target.closest("a")) return;
		const text = target.closest<HTMLElement>(".row-text[data-item]");
		if (!text) return;
		const row = rowOfItem(text.dataset.item as ItemName);
		const section = text.dataset.section as SectionName | undefined;
		// A section's button without a row (the exhibition's, on phones) opens it directly
		if (row >= 0 || section) actions.activateRow(row, section);
	});

	root.addEventListener("focusin", () => drawAll());
	root.addEventListener("focusout", () => requestAnimationFrame(drawAll));

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") actions.closeSections();
	});
}

/** Shows on the sound switch what it does: switch the sound on or off */
export function showSoundLabel() {
	if (soundButton) soundButton.textContent = Sound.playing ? soundSwitch.off : soundSwitch.on;
}

// Repeats each running line until the screen is full and one more copy, so that
// the line never has a gap, and sets its speed: as many title font sizes per
// second as --ticker-speed says, times the line's own factor (--date-speed etc.).
function fillTickers() {
	const title = tickerTracks.get("title")?.firstElementChild as HTMLElement | undefined;
	if (!title) return;
	const styles = getComputedStyle(title);
	const custom = getComputedStyle(root!);
	const factor = (name: string) => parseFloat(custom.getPropertyValue(name)) || 1;
	const speed = factor("--ticker-speed");
	const pixelsPerSecond = parseFloat(styles.fontSize) * speed;
	for (const [name, track] of tickerTracks) {
		const first = track.firstElementChild as HTMLElement;
		const round = first.getBoundingClientRect().width;
		if (round === 0) continue;
		const copies = Math.ceil(window.innerWidth / round) + 1;
		while (track.children.length > copies) track.lastElementChild!.remove();
		while (track.children.length < copies) {
			const copy = first.cloneNode(true) as HTMLElement;
			copy.setAttribute("aria-hidden", "true"); // not read twice
			track.append(copy);
		}
		// After a resize the line carries on from the same place in its text
		const before = tickerRuns.get(name);
		const offset = before ? (before.offset / before.round) * round : 0;
		tickerRuns.set(name, { round, speed: pixelsPerSecond * factor(`--${name}-speed`), offset });
	}
	moveTickers(0);
}

// Moves the running lines on by the given time, called with every frame. This is
// done here rather than by a CSS animation, which Safari on phones can stall or
// restart when a tapped bar changes its colors.
export function moveTickers(seconds: number) {
	for (const [name, run] of tickerRuns) {
		const track = tickerTracks.get(name)!;
		const offset = run.offset + run.speed * seconds;
		// Keep the same displaced letters on screen when the track wraps mid-cut.
		if (offset >= run.round && root?.hasAttribute("data-glitch")) {
			track.append(track.firstElementChild!);
		}
		run.offset = offset % run.round;
		track.style.transform = `translate3d(${-run.offset}px, 0, 0)`;
	}
}

// Sets the unit for the CSS, in CSS pixels, and shows the texts
export function applyUnit() {
	document.documentElement.style.setProperty("--unit", `${unitPixels()}px`);
	fillTickers();
	root?.toggleAttribute("data-ready", true);
}

/** Heights of the running lines with their space above and below, as CSS sets them, in CSS pixels */
export function tickerHeights() {
	const heights: Partial<Record<TickerName, number>> = {};
	for (const [name, track] of tickerTracks) heights[name] = track.getBoundingClientRect().height;
	return heights;
}

// The height of each section, in units, from the laid out HTML of its texts. A
// text longer than the room on the screen scrolls inside its section.
export function measureSections() {
	const unit = unitPixels();
	for (const section of state.sections) {
		const room = Math.floor(sectionRoom(section) * 10) / 10;
		let tallest = 0;
		for (const name of section.panels) {
			const content = panels.get(name);
			if (!content) continue;
			content.style.maxHeight = `${room * unit}px`;
			content.toggleAttribute("data-scrolls", content.scrollHeight > content.clientHeight + 1);
			const height = content.getBoundingClientRect().height;
			panelHeights.set(name, height);
			tallest = Math.max(tallest, height);
		}
		section.units = Math.min(room, Math.round((tallest / unit) * 10) / 10);
	}
}

// Keeps the state of the buttons. A closed section can no longer be reached by
// keyboard or assistive technology; focus inside it returns to its button.
export function syncPanels() {
	for (const section of state.sections) {
		for (const name of section.panels) {
			const content = panels.get(name);
			const button = items.get(name as ItemName); // the repeated text has no button
			if (!section.open && content?.contains(document.activeElement)) {
				button?.focus({ preventScroll: true });
			}
			if (content) content.inert = !section.open;
			button?.setAttribute("aria-expanded", String(section.open));
		}
	}
}

function placeOnRow(element: HTMLElement, i: number, scale: number) {
	element.style.top = `${rowTop(i) / scale}px`;
	element.style.height = `${(rowBottom(i) - rowTop(i)) / scale}px`;
}

// The lines of a section stay in place and are uncovered as it opens
function placePanel(content: HTMLElement, section: Section, height: number, scale: number) {
	const top = unitY(linesStart(section)) / scale;
	const open = unitY(sectionStart(section)) / scale;
	const end = unitY(sectionStart(section) + section.shift) / scale;
	const hiddenAbove = Math.max(0, open - top);
	const hiddenBelow = Math.max(0, top + height - end);
	content.style.top = `${top}px`;
	content.style.clipPath = `inset(${hiddenAbove}px 0 ${hiddenBelow}px 0)`;
	content.style.visibility =
		end - open > 0 && hiddenAbove + hiddenBelow < height ? "visible" : "hidden";
}

// Places every text on its row. Called with every drawing, as rows move.
export function placeText() {
	if (!root || !state.fontsLoaded) return;
	// Read once, as each read after a change of style would make the browser lay out again
	const scale = pixelScale();
	const fixed = fixedRows();
	// Rows that slide under a fixed row must not show their texts there
	const topFixed = state.textRows.find((r) => r.fixed === "top");
	const bottomFixed = state.textRows.find((r) => r.fixed === "bottom");
	const topEdge = topFixed ? rowBottom(topFixed.index) : 0;
	const bottomEdge = bottomFixed ? rowTop(bottomFixed.index) : unitY(barRows().top);

	for (const row of state.textRows) {
		const covered = fixed.includes(row.index)
			? { above: 0, below: 0 }
			: {
					above: Math.max(0, (topEdge - rowTop(row.index)) / scale),
					below: Math.max(0, (rowBottom(row.index) - bottomEdge) / scale),
				};
		for (const item of row.items) {
			const text = items.get(item);
			if (!text) continue;
			placeOnRow(text, row.index, scale);
			text.style.clipPath =
				covered.above > 0 || covered.below > 0
					? `inset(${covered.above}px 0 ${covered.below}px 0)`
					: "";
		}
	}
	for (const section of state.sections) {
		for (const name of section.panels) {
			const content = panels.get(name);
			if (content) placePanel(content, section, panelHeights.get(name) ?? 0, scale);
		}
	}
}

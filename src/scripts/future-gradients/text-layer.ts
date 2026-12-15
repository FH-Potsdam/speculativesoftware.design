// All text is real HTML, rendered by PageContent.astro. The canvas paints only
// what lies behind it: the gradient rows, the blue of the text rows, the white
// of the information sections and the line bar. This module places the HTML on
// the same rows: CSS sets the horizontal grid and the type, and the row
// geometry from layout.ts sets the vertical positions, so text and canvas
// always meet.

import {
	fixedRow,
	linesStart,
	rowBottom,
	rowTop,
	sectionRoom,
	sectionStart,
	soundRow,
	textRow,
	unitY,
} from "./layout";
import { soundSwitch } from "../../data/site";
import { drawAll } from "./render";
import { Sound } from "./sound";
import { pixelScale, state, unitPixels, type RowName, type Section } from "./state";

interface TextActions {
	/** A text row was activated, as by a click on it */
	activateRow(row: number): void;
	closeSections(): void;
	toggleSound(): void;
}

let root: HTMLElement | null = null;
let soundButton: HTMLButtonElement | null = null;
// The texts on the sound switch's row: the switch and the legal links
let soundRowTexts: HTMLElement[] = [];
let tickerTrack: HTMLElement | null = null;
// The buttons and sections of the text rows, found once, by row name
const toggles = new Map<string, HTMLElement>();
const panels = new Map<string, HTMLElement>();
// Heights of the sections in CSS pixels, as last measured
const panelHeights = new Map<string, number>();

const rowOfToggle = (element: HTMLElement) => textRow(element.dataset.row as RowName)?.index ?? -1;

/** Index of the text row with a keyboard-focused element, or -1 */
export function focusedRow() {
	const element = document.activeElement as HTMLElement | null;
	if (!element?.matches(":focus-visible")) return -1;
	if (element.closest("[data-sound-row]")) return soundRow();
	return element.dataset.row ? rowOfToggle(element) : -1;
}

/** Swaps the colors of a row's texts, as the canvas swaps the colors behind them */
export function highlightRow(i: number, on: boolean) {
	for (const row of state.textRows) {
		if (row.index !== i) continue;
		toggles.get(row.name)?.toggleAttribute("data-highlighted", on);
	}
	if (i !== soundRow()) return;
	for (const text of soundRowTexts) text.toggleAttribute("data-highlighted", on);
}

export function attachTextLayer(element: HTMLElement, actions: TextActions) {
	root = element;
	soundButton = root.querySelector<HTMLButtonElement>("[data-sound]");
	soundRowTexts = [...root.querySelectorAll<HTMLElement>("[data-sound-row]")];
	for (const button of root.querySelectorAll<HTMLElement>("[data-row]")) {
		const name = button.dataset.row!;
		toggles.set(name, button);
		const content = root.querySelector<HTMLElement>(`#panel-${name}`);
		if (content) panels.set(name, content);
	}

	tickerTrack = root.querySelector<HTMLElement>("[data-ticker-track]");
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
		const button = target.closest<HTMLElement>("[data-row]");
		if (button) actions.activateRow(rowOfToggle(button));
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

// Sets the unit for the CSS, in CSS pixels, and shows the texts
export function applyUnit() {
	document.documentElement.style.setProperty("--unit", `${unitPixels()}px`);
	root?.toggleAttribute("data-ready", true);
}

/** Height of the running line with its space above and below, as CSS sets it, in CSS pixels */
export const tickerHeight = () => tickerTrack?.getBoundingClientRect().height ?? 0;

// The height of each section, in units, from the laid out HTML of its texts. A
// text longer than the room on the screen scrolls inside its section.
export function measureSections() {
	const unit = unitPixels();
	for (const section of state.sections) {
		const { name } = section.textRow;
		const content = panels.get(name);
		if (!content) {
			section.units = 0;
			continue;
		}
		const room = Math.floor(sectionRoom(section) * 10) / 10;
		content.style.maxHeight = `${room * unit}px`;
		content.toggleAttribute("data-scrolls", content.scrollHeight > content.clientHeight + 1);
		const height = content.getBoundingClientRect().height;
		panelHeights.set(name, height);
		section.units = Math.min(room, Math.round((height / unit) * 10) / 10);
	}
}

// Keeps the state of the buttons. A closed section can no longer be reached by
// keyboard or assistive technology; focus inside it returns to its button.
export function syncPanels() {
	for (const section of state.sections) {
		const { name } = section.textRow;
		const content = panels.get(name);
		const button = toggles.get(name);
		if (!section.open && content?.contains(document.activeElement)) {
			button?.focus({ preventScroll: true });
		}
		if (content) content.inert = !section.open;
		button?.setAttribute("aria-expanded", String(section.open));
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
	const fixed = fixedRow();

	for (const row of state.textRows) {
		const button = toggles.get(row.name);
		if (!button) continue;
		placeOnRow(button, row.index, scale);
		// A row that has moved under the fixed row must not show its text there
		const covered = fixed < 0 || row.fixed ? 0 : (rowBottom(fixed) - rowTop(row.index)) / scale;
		button.style.clipPath = covered > 0 ? `inset(${covered}px 0 0 0)` : "";
	}
	for (const section of state.sections) {
		const { name } = section.textRow;
		const content = panels.get(name);
		if (content) placePanel(content, section, panelHeights.get(name) ?? 0, scale);
	}
	for (const text of soundRowTexts) placeOnRow(text, soundRow(), scale);
}

// All text is real HTML, rendered by PageContent.astro. The canvas paints only
// what lies behind it: the gradient rows, the blue of the text rows, the white
// of the information sections and the line bar. This module places the HTML on
// the same rows: CSS sets the horizontal grid and the type, and the row
// geometry from layout.ts sets the vertical positions, so text and canvas
// always meet.

import { LINE_UNITS, SECTION_PADDING, TICKER_SPEED } from "./config";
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
import { drawAll, soundLabel } from "./render";
import { pixelScale, state, view, type Section } from "./state";

export interface TextActions {
	/** A text row was activated, as by a click on it */
	activateRow(row: number): void;
	closeSections(): void;
	toggleSound(): void;
}

let root: HTMLElement | null = null;
let soundButton: HTMLButtonElement | null = null;
let ticker: { track: HTMLElement; item: HTMLElement } | null = null;

const toggle = (name: string) => root?.querySelector<HTMLElement>(`[data-row="${name}"]`) ?? null;
const panel = (name: string) => root?.querySelector<HTMLElement>(`#panel-${name}`) ?? null;

const rowOfToggle = (element: HTMLElement) =>
	textRow(element.dataset.row as "header" | "main")?.index ?? -1;

const isKeyboardFocused = (element: Element | null) =>
	element !== null && element === document.activeElement && element.matches(":focus-visible");

/** Index of the text row with a keyboard-focused element, or -1 */
export function focusedRow() {
	if (isKeyboardFocused(soundButton)) return soundRow();
	const element = document.activeElement as HTMLElement | null;
	if (!element?.dataset.row || !isKeyboardFocused(element)) return -1;
	return rowOfToggle(element);
}

/** Swaps the colors of a row's texts, as the canvas swaps the colors behind them */
export function highlightRow(i: number, on: boolean) {
	for (const row of state.textRows) {
		if (row.index !== i) continue;
		toggle(row.name)?.toggleAttribute("data-highlighted", on);
	}
	if (i === soundRow()) soundButton?.toggleAttribute("data-highlighted", on);
}

export function attachTextLayer(element: HTMLElement, actions: TextActions) {
	root = element;
	soundButton = root.querySelector<HTMLButtonElement>("[data-sound]");

	// A copy follows the running line, so that it starts over without a gap
	const track = root.querySelector<HTMLElement>("[data-ticker-track]");
	const item = track?.firstElementChild;
	if (track && item instanceof HTMLElement) {
		const copy = item.cloneNode(true) as HTMLElement;
		copy.setAttribute("aria-hidden", "true");
		track.append(copy);
		ticker = { track, item };
	}

	root.addEventListener("click", (event) => {
		const target = event.target as Element;
		if (target.closest("[data-sound]")) {
			actions.toggleSound();
			return;
		}
		const button = target.closest<HTMLElement>("[data-toggle]");
		// The end of a drag that started on a text is not a click
		if (button && !state.dragged) actions.activateRow(rowOfToggle(button));
	});

	root.addEventListener("focusin", () => drawAll());
	root.addEventListener("focusout", () => requestAnimationFrame(drawAll));

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") actions.closeSections();
	});
}

// Font sizes, unit and text shifts for the CSS, in CSS pixels
export function applyTypography() {
	const { typography } = state;
	if (!typography) return;
	const style = document.documentElement.style;
	const set = (name: string, value: number) => style.setProperty(name, `${value}px`);
	set("--unit", view.canvas.height / state.unitCount / pixelScale());
	set("--body-size", typography.bodySize);
	set("--body-shift", typography.bodyShift);
	set("--bar-size", typography.barSize);
	set("--bar-shift", typography.barShift);
	set("--ticker-size", typography.tickerSize);
	set("--ticker-shift", typography.tickerShift);
	style.setProperty("--line-units", String(LINE_UNITS));
	style.setProperty("--section-padding", String(SECTION_PADDING));
	root?.toggleAttribute("data-ready", true);

	// The line moves its own size in font sizes per second
	if (ticker) {
		const seconds = ticker.item.offsetWidth / typography.tickerSize / TICKER_SPEED;
		setTickerDuration(ticker.track, seconds);
	}
}

// A new duration would make the running animation jump to another point, so
// it continues from the share of its way that it had already gone
function setTickerDuration(track: HTMLElement, seconds: number) {
	const animation = track.getAnimations()[0];
	const timing = animation?.effect?.getComputedTiming();
	const before = Number(timing?.duration);
	const share = before > 0 && timing?.progress != null ? timing.progress : null;
	track.style.setProperty("--ticker-duration", `${seconds}s`);
	if (animation && share !== null && Math.abs(seconds * 1000 - before) > 0.5) {
		animation.currentTime = share * seconds * 1000;
	}
}

// The height of each section, in units, from the laid out HTML of its texts. A
// text longer than the room on the screen scrolls inside its section.
export function measureSections() {
	const unit = view.canvas.height / state.unitCount / pixelScale();
	for (const section of state.sections) {
		const content = panel(section.textRow.name);
		if (!content) {
			section.units = 0;
			continue;
		}
		const room = Math.floor(sectionRoom(section) * 10) / 10;
		content.style.maxHeight = `${room * unit}px`;
		content.toggleAttribute("data-scrolls", content.scrollHeight > content.clientHeight + 1);
		const height = content.getBoundingClientRect().height;
		section.units = Math.min(room, Math.round((height / unit) * 10) / 10);
	}
}

// Keeps the state of the buttons. A closed section can no longer be reached by
// keyboard or assistive technology; focus inside it returns to its button.
export function syncPanels() {
	for (const section of state.sections) {
		const { name } = section.textRow;
		const content = panel(name);
		const button = toggle(name);
		if (!section.open && content?.contains(document.activeElement)) {
			button?.focus({ preventScroll: true });
		}
		if (content) content.inert = !section.open;
		button?.setAttribute("aria-expanded", String(section.open));
	}
}

function placeOnRow(element: HTMLElement, i: number) {
	const scale = pixelScale();
	element.style.top = `${rowTop(i) / scale}px`;
	element.style.height = element.style.lineHeight = `${(rowBottom(i) - rowTop(i)) / scale}px`;
}

// The lines of a section stay in place and are uncovered as it opens
function placePanel(content: HTMLElement, section: Section, height: number) {
	const scale = pixelScale();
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
	if (!root || !state.typography) return;

	// Heights are read before anything is moved, so the layout runs only once
	const panels = state.sections.flatMap((section) => {
		const content = panel(section.textRow.name);
		return content ? [{ content, section, height: content.getBoundingClientRect().height }] : [];
	});

	for (const row of state.textRows) {
		const button = toggle(row.name);
		if (!button) continue;
		placeOnRow(button, row.index);
		// A row that has moved under the fixed row must not show its text there
		const fixed = fixedRow();
		const covered =
			fixed < 0 || row.fixed ? 0 : (rowBottom(fixed) - rowTop(row.index)) / pixelScale();
		button.style.clipPath = covered > 0 ? `inset(${covered}px 0 0 0)` : "";
	}
	for (const { content, section, height } of panels) placePanel(content, section, height);

	if (soundButton) {
		soundButton.hidden = false;
		const label = soundLabel();
		if (soundButton.textContent !== label) soundButton.textContent = label;
		placeOnRow(soundButton, soundRow());
	}
}

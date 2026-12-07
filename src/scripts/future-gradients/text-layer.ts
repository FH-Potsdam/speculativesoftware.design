// All text is real HTML, rendered by PageContent.astro. The canvas paints only
// what lies behind it: the gradient rows, the blue of the text rows, the white
// of the information sections, the line bar and the photo. This module places
// the HTML on the same rows: CSS sets the horizontal grid and the type, and the
// row geometry from layout.ts sets the vertical positions, so text and canvas
// always meet.

import { LINE_UNITS, SECTION_PADDING } from "./config";
import { linesStart, rowBottom, rowTop, sectionStart, unitY } from "./layout";
import { drawAll, soundLabel } from "./render";
import { pixelScale, state, view, type Section, type TextRow } from "./state";

interface TextElement {
	element: HTMLElement;
	row: TextRow;
}

interface PanelElement {
	element: HTMLElement;
	section: Section;
}

export interface TextActions {
	/** A text row was activated, as by a click on it */
	activateRow(row: number): void;
	closeSections(): void;
	toggleSound(): void;
}

let root: HTMLElement | null = null;
let texts: TextElement[] = [];
let panels: PanelElement[] = [];
let soundButton: HTMLButtonElement | null = null;

const isKeyboardFocused = (element: Element | null) =>
	element !== null && element === document.activeElement && element.matches(":focus-visible");

/** Index of the text row with a keyboard-focused element, or -1 */
export function focusedRow() {
	const text = texts.find(({ element }) => isKeyboardFocused(element));
	if (text) return text.row.row();
	return isKeyboardFocused(soundButton) ? state.mainRow : -1;
}

/** Swaps the colors of a row's texts, as the canvas swaps the colors behind them */
export function highlightRow(i: number, on: boolean) {
	const elements = texts.filter(({ row }) => row.row() === i).map(({ element }) => element);
	if (soundButton && i === state.mainRow) elements.push(soundButton);
	for (const element of elements) element.toggleAttribute("data-highlighted", on);
}

// Connects the elements of a newly shown page; signal ends it on the next one
export function attachTextLayer(element: HTMLElement, actions: TextActions, signal: AbortSignal) {
	root = element;
	soundButton = root.querySelector<HTMLButtonElement>("[data-sound]");
	const options = { signal };

	root.addEventListener(
		"click",
		(event) => {
			const target = event.target as Element;
			if (target.closest("[data-sound]")) {
				actions.toggleSound();
				return;
			}
			const toggle = target.closest("[data-toggle]");
			const text = texts.find(({ element }) => element === toggle);
			// The end of a drag that started on a text is not a click
			if (text && !state.dragged) actions.activateRow(text.row.row());
		},
		options,
	);

	root.addEventListener("focusin", () => drawAll(), options);
	root.addEventListener("focusout", () => requestAnimationFrame(drawAll), options);

	document.addEventListener(
		"keydown",
		(event) => {
			if (event.key === "Escape") actions.closeSections();
		},
		options,
	);
}

// Finds the elements of the texts in the current text rows
export function collectText() {
	if (!root) return;
	const container = root;
	const byId = (id: string) => container.querySelector<HTMLElement>(`[data-text-id="${id}"]`);
	texts = state.textRows.flatMap((row) =>
		row.texts.flatMap(({ id }) => {
			const element = byId(id);
			return element ? [{ element, row }] : [];
		}),
	);
	panels = state.sections.flatMap((section) =>
		section.texts.flatMap(({ id }) => {
			const element = container.querySelector<HTMLElement>(`#panel-${id}`);
			return element ? [{ element, section }] : [];
		}),
	);
	syncPanels();
}

// Font size, unit and text shift for the CSS, in CSS pixels
export function applyTypography() {
	const scale = pixelScale();
	const style = document.documentElement.style;
	style.setProperty("--unit", `${view.canvas.height / state.unitCount / scale}px`);
	style.setProperty("--font-size", `${state.fontSize / scale}px`);
	style.setProperty("--text-shift", `${state.textShift / scale}px`);
	style.setProperty("--line-units", String(LINE_UNITS));
	style.setProperty("--section-padding", String(SECTION_PADDING));
}

// The height of each section, in whole units, from the laid out HTML of its texts
export function measureSections() {
	const unit = view.canvas.height / state.unitCount / pixelScale();
	for (const section of state.sections) {
		const heights = panels
			.filter((panel) => panel.section === section)
			.map(({ element }) => element.getBoundingClientRect().height);
		// A little tolerance, as line heights in CSS pixels are not exact
		section.content = { units: Math.ceil(Math.max(0, ...heights) / unit - 0.1) };
	}
}

// Keeps the state of the buttons. A closed section can no longer be reached by
// keyboard or assistive technology; focus inside it returns to its button.
export function syncPanels() {
	if (!root) return;
	for (const section of state.sections) {
		for (const { id } of section.texts) {
			const panel = root.querySelector<HTMLElement>(`#panel-${id}`);
			const toggle = root.querySelector<HTMLElement>(`[data-text-id="${id}"]`);
			if (!section.open && panel?.contains(document.activeElement)) {
				toggle?.focus({ preventScroll: true });
			}
			if (panel) panel.inert = !section.open;
			toggle?.setAttribute("aria-expanded", String(section.open));
		}
	}
}

// Places every text on its row. Called with every drawing, as rows move.
export function placeText() {
	if (!root) return;
	const scale = pixelScale();
	const ready = state.textMetrics !== null;
	root.toggleAttribute("data-ready", ready);
	if (!ready) return;

	for (const { element, row } of texts) {
		const i = row.row();
		const top = rowTop(i) / scale;
		const height = (rowBottom(i) - rowTop(i)) / scale;
		element.style.top = `${top}px`;
		element.style.height = element.style.lineHeight = `${height}px`;
	}

	// The lines of a section stay in place and are uncovered as it opens.
	// Heights are read before anything is moved, so the layout runs only once.
	const heights = panels.map(({ element }) => element.getBoundingClientRect().height);
	panels.forEach(({ element, section }, k) => {
		const top = unitY(linesStart(section)) / scale;
		const open = unitY(sectionStart(section)) / scale;
		const end = unitY(sectionStart(section) + section.shift) / scale;
		const height = heights[k]!;
		const hiddenAbove = Math.max(0, open - top);
		const hiddenBelow = Math.max(0, top + height - end);
		element.style.top = `${top}px`;
		element.style.clipPath = `inset(${hiddenAbove}px 0 ${hiddenBelow}px 0)`;
		element.style.visibility = end - open > 0 && hiddenAbove + hiddenBelow < height ? "visible" : "hidden";
	});

	if (soundButton) {
		soundButton.hidden = state.isMobile; // the mobile format has no sound
		const label = soundLabel();
		if (soundButton.textContent !== label) soundButton.textContent = label;
		const top = rowTop(state.mainRow) / scale;
		const height = (rowBottom(state.mainRow) - rowTop(state.mainRow)) / scale;
		soundButton.style.top = `${top}px`;
		soundButton.style.height = soundButton.style.lineHeight = `${height}px`;
	}
}

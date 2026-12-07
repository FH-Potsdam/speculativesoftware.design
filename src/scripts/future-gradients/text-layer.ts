// All text is real HTML, rendered by PageContent.astro. The canvas paints only
// what lies behind it: the gradient rows, the blue of the text rows and blocks,
// the white of the information sections, the line bar and the photo. This module
// places the HTML on the same rows: CSS sets the horizontal grid and the type,
// and the row geometry from layout.ts sets the vertical positions, so text and
// canvas always meet.

import {
	LINE_UNITS,
	SECTION_PADDING,
	SOUND_OFF,
	SOUND_ON,
	SPLIT_PADDING,
	TITLE_LEADING,
	TITLE_PADDING,
} from "./config";
import {
	columnLeft,
	linesStart,
	rowBottom,
	rowTop,
	sectionStart,
	unitY,
} from "./layout";
import { drawAll } from "./render";
import { pixelScale, state, view, type Section, type TextRow } from "./state";

interface TextElement {
	element: HTMLElement;
	label: HTMLElement;
	row: TextRow;
	index: number; // of the text in its row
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

const labelOf = (element: HTMLElement) =>
	element.querySelector<HTMLElement>(".row-text__label") ?? element;

// The row with the sound text, if the page has one
const soundRow = () => state.textRows.find(({ hasSound }) => hasSound);
// The sound text at the right end of a row, rather than a block of its own
const soundAtEnd = () => {
	const row = soundRow();
	return row && !row.split ? row : undefined;
};

const isKeyboardFocused = (element: Element | null) =>
	element !== null && element === document.activeElement && element.matches(":focus-visible");

/** Index of the text row with a keyboard-focused element, or -1 */
export function focusedRow() {
	const text = texts.find(({ element }) => isKeyboardFocused(element));
	if (text) return text.row.row();
	const row = soundAtEnd();
	return row && isKeyboardFocused(soundButton) ? row.row() : -1;
}

/** Swaps the colors of a row's texts, as the canvas swaps the colors behind them */
export function highlightRow(i: number, on: boolean) {
	const elements = texts.filter(({ row }) => row.row() === i).map(({ element }) => element);
	if (soundButton && soundAtEnd()?.row() === i) elements.push(soundButton);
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
	texts = state.textRows.flatMap((row) =>
		row.texts.flatMap(({ id }, index) => {
			const element = container.querySelector<HTMLElement>(`[data-text-id="${id}"]`);
			return element ? [{ element, label: labelOf(element), row, index }] : [];
		}),
	);
	panels = state.sections.flatMap((section) =>
		section.texts.flatMap(({ id }) => {
			const element = container.querySelector<HTMLElement>(`#panel-${id}`);
			return element ? [{ element, section }] : [];
		}),
	);
	for (const { element, row } of texts) element.toggleAttribute("data-block", Boolean(row.split));
	updateSoundLabel();
	syncPanels();
}

/** Shows whether the sound is on */
export function updateSoundLabel() {
	if (!soundButton) return;
	const on = !state.soundOff;
	soundButton.setAttribute("aria-pressed", String(on));
	const status = soundButton.querySelector<HTMLElement>("[data-sound-state]");
	const text = (on ? SOUND_ON : SOUND_OFF).replace(/^Sound/, "");
	if (status && status.textContent !== text) status.textContent = text;
}

// Font size, unit and text shift of the lines, in CSS pixels
export function applyTypography() {
	const scale = pixelScale();
	const style = document.documentElement.style;
	style.setProperty("--unit", `${view.canvas.height / state.unitCount / scale}px`);
	style.setProperty("--font-size", `${state.fontSize / scale}px`);
	style.setProperty("--text-shift", `${state.textShift / scale}px`);
	style.setProperty("--line-units", String(LINE_UNITS));
	style.setProperty("--section-padding", String(SECTION_PADDING));
}

// The lines a text runs over, and the width of the widest, in CSS pixels
function measureLines(label: HTMLElement) {
	const range = document.createRange();
	range.selectNodeContents(label);
	const lines = new Map<number, { left: number; right: number }>();
	for (const rect of range.getClientRects()) {
		if (rect.width === 0) continue;
		const top = Math.round(rect.top);
		const line = lines.get(top);
		lines.set(top, {
			left: Math.min(line?.left ?? rect.left, rect.left),
			right: Math.max(line?.right ?? rect.right, rect.right),
		});
	}
	const widths = [...lines.values()].map(({ left, right }) => right - left);
	return { count: Math.max(1, widths.length), widest: Math.max(0, ...widths) };
}

// Sets the titles in their size and lets them run on over as many lines as they
// need. Every text row then gets the height of its title lines plus a little
// space above and below, in whole units, and every block its width. The lines
// of a block's section start where the letters of its title start.
export function measureTitles() {
	const metrics = state.textMetrics?.title;
	if (!root || !metrics) return;
	const scale = pixelScale();
	const unitHeight = Math.floor(view.canvas.height / state.unitCount);

	const setType = (element: HTMLElement, label: HTMLElement, row: TextRow) => {
		const size = row.titleSize ?? 0;
		element.style.fontSize = `${size / scale}px`;
		element.style.lineHeight = `${(size * metrics.fullHeight * TITLE_LEADING) / scale}px`;
		label.style.translate = `0 ${(state.titleShift * size) / scale}px`;
	};

	// All changes first and then all measurements, so that the layout runs only once
	if (soundButton) soundButton.hidden = !soundRow();
	for (const { element, label, row, index } of texts) {
		setType(element, label, row);
		element.style.width = element.style.paddingInline = "";
		label.style.maxWidth = `${(row.titleWidths?.[index] ?? 0) / scale}px`;
	}
	const end = soundAtEnd();
	if (soundButton && end) setType(soundButton, labelOf(soundButton), end);

	for (const row of state.textRows) {
		const own = texts.filter((text) => text.row === row).map(({ label }) => measureLines(label));
		const count = Math.max(1, ...own.map(({ count }) => count));
		const letters = (row.titleSize ?? 0) * metrics.fullHeight;
		const padding = row.split ? SPLIT_PADDING : TITLE_PADDING;
		const height = letters * (1 + 2 * padding + (count - 1) * TITLE_LEADING);
		row.units = Math.max(1, Math.ceil(height / unitHeight - 0.15)); // never less than the lines need
		if (row.box) {
			const widest = Math.max(0, ...own.map(({ widest }) => widest));
			// A little extra, so that the lines break as measured
			row.box.x1 = Math.min(view.canvas.width, row.box.x0 + (widest + 0.5) * scale + 2 * row.box.side);
		}
	}

	for (const { element, section } of panels) {
		const box = state.textRows.find((row) => row.row === section.row)?.box;
		const column = section.texts[0]?.column ?? 1;
		const offset = box ? (box.x0 + box.side) / scale - columnLeft(column) : 0;
		element.style.setProperty("--lines-offset", `${offset}px`);
	}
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

/**
 * While a block builds up, shows only what its slices have swept so far, as on
 * the canvas: the right edge of each slice from the block's left edge, in CSS
 * pixels. null shows all of it, false nothing.
 */
export function clipBlock(row: TextRow, edges: { top: number; right: number }[] | null | false) {
	const text = texts.find((text) => text.row === row);
	if (!text) return;
	let clip = "";
	if (edges === false || edges?.length === 0) clip = "inset(0 100% 0 0)";
	else if (edges) {
		// A staircase down the right edges of the slices
		const points = ["0 0"];
		edges.forEach(({ top, right }, j) => {
			const bottom = edges[j + 1]?.top ?? 10_000;
			const x = Math.max(0, right);
			points.push(`${x}px ${top}px`, `${x}px ${bottom}px`);
		});
		points.push("0 10000px");
		clip = `polygon(${points.join(", ")})`;
	}
	// Called with every frame: only an actual change is written
	if (text.element.style.clipPath !== clip) text.element.style.clipPath = clip;
}

const placeOnRow = (element: HTMLElement, i: number) => {
	const scale = pixelScale();
	element.style.top = `${rowTop(i) / scale}px`;
	element.style.height = `${(rowBottom(i) - rowTop(i)) / scale}px`;
};

// Places every text on its row. Called with every drawing, as rows move.
export function placeText() {
	if (!root) return;
	const scale = pixelScale();
	const ready = state.textMetrics !== null;
	root.toggleAttribute("data-ready", ready);
	if (!ready) return;

	for (const { element, row } of texts) {
		placeOnRow(element, row.row());
		// A block: its text sits inside the box the canvas paints
		if (row.box) {
			const { x0, x1, side } = row.box;
			element.style.left = `${x0 / scale}px`;
			element.style.width = `${(x1 - x0) / scale}px`;
			element.style.paddingInline = `${side / scale}px`;
		}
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
		const row = soundRow();
		soundButton.hidden = !row;
		const end = soundAtEnd();
		if (end) placeOnRow(soundButton, end.row());
	}
}

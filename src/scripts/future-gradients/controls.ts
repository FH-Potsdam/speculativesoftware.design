// The canvas only paints. Everything that can be read, focused or activated is
// real HTML rendered by PageContent.astro: headings, paragraphs, a button for
// each text of a text row, links and the sound button. This module lays those
// elements exactly over their texts on the canvas, so that keyboard focus,
// screen readers, voice control and the pointer all meet the same element.

import type { PageText } from "../../lib/page-model";
import { LINE_UNITS, SECTION_PADDING } from "./config";
import { columnLeft, font, rowBottom, rowTop, sectionStart, unitY } from "./layout";
import { drawAll, soundLabel, soundSpan } from "./render";
import { pixelScale, state, view, type Section, type TextRow } from "./state";

interface TextControl {
	element: HTMLElement;
	text: PageText;
	row: TextRow;
}

interface LineControl {
	element: HTMLAnchorElement;
	href: string;
	text: string;
	left: number; // canvas pixels
	section: Section;
	units: number; // below the start of the section
}

export interface ControlActions {
	/** A text row was activated, as by a click on it */
	activateRow(row: number): void;
	closeSections(): void;
	toggleSound(): void;
}

let root: HTMLElement | null = null;
let textControls: TextControl[] = [];
let lineControls: LineControl[] = [];
let soundButton: HTMLButtonElement | null = null;

// Room to each side of a text, so that the focus outline does not touch it, in CSS pixels
const PADDING = 3;

const place = (element: HTMLElement, left: number, top: number, width: number, height: number) => {
	element.style.left = `${left - PADDING}px`;
	element.style.top = `${top}px`;
	element.style.width = `${width + 2 * PADDING}px`;
	element.style.height = `${height}px`;
};

const isKeyboardFocused = (element: Element | undefined) =>
	element !== undefined && element === document.activeElement && element.matches(":focus-visible");

/** Index of the text row whose control has the keyboard focus, or -1 */
export function focusedRow() {
	const control = textControls.find(({ element }) => isKeyboardFocused(element));
	if (control) return control.row.row();
	return soundButton && isKeyboardFocused(soundButton) ? state.mainRow : -1;
}

/** Address of the section link that has the keyboard focus */
export function focusedLink() {
	return lineControls.find(({ element }) => isKeyboardFocused(element))?.href ?? null;
}

// Connects the elements of a newly shown page; signal ends it on the next one
export function attachControls(element: HTMLElement, actions: ControlActions, signal: AbortSignal) {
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
			// The buttons let the pointer through to the canvas, so this is a key press
			const toggle = target.closest("[data-toggle]");
			const control = textControls.find(({ element }) => element === toggle);
			if (control) actions.activateRow(control.row.row());
		},
		options,
	);

	// Links in an information section are underlined while hovered or focused
	const hoverLink = (event: PointerEvent, entering: boolean) => {
		const link = (event.target as Element).closest<HTMLAnchorElement>("[data-line-link]");
		if (!link) return;
		state.hoveredLink = entering ? link.getAttribute("href") : null;
		drawAll();
	};
	root.addEventListener("pointerover", (event) => hoverLink(event, true), options);
	root.addEventListener("pointerout", (event) => hoverLink(event, false), options);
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

// Finds the elements for the texts and lines currently laid out
export function collectControls() {
	if (!root) return;
	const container = root;
	textControls = state.textRows.flatMap((row) =>
		row.texts.flatMap((text) => {
			const element = container.querySelector<HTMLElement>(`[data-text-id="${text.id}"]`);
			return element ? [{ element, text, row }] : [];
		}),
	);

	const links = [...container.querySelectorAll<HTMLAnchorElement>("a[data-line-link]")];
	lineControls = state.sections.flatMap((section) =>
		(section.content?.columns ?? []).flatMap(({ left, first, lines }) =>
			lines.flatMap(({ text, href }, j) => {
				const element = href && links.find((link) => link.getAttribute("href") === href);
				if (!element || !href) return [];
				return [{ element, href, text, left, section, units: SECTION_PADDING + (first + j) * LINE_UNITS }];
			}),
		),
	);
	state.hoveredLink = null;
	syncPanels();
}

// Shows the HTML of open sections and hides that of closed ones, and keeps the
// state of their buttons. Focus inside a closing section returns to its button.
export function syncPanels() {
	if (!root) return;
	for (const section of state.sections) {
		for (const { id } of section.texts) {
			const panel = root.querySelector<HTMLElement>(`#panel-${id}`);
			const toggle = root.querySelector<HTMLElement>(`[data-text-id="${id}"]`);
			if (!section.open && panel?.contains(document.activeElement)) {
				toggle?.focus({ preventScroll: true });
			}
			if (panel) panel.hidden = !section.open;
			toggle?.setAttribute("aria-expanded", String(section.open));
		}
	}
}

// Lays every element over its text. Called with every drawing, as rows move.
export function placeControls() {
	if (!root || !state.textMetrics) return;
	const scale = pixelScale();
	const { ctx } = view;
	ctx.font = font(state.fontSize);

	for (const { element, text, row } of textControls) {
		const i = row.row();
		const top = rowTop(i);
		place(
			element,
			columnLeft(text.column),
			top / scale,
			ctx.measureText(text.text).width / scale,
			(rowBottom(i) - top) / scale,
		);
	}

	for (const { element, href, text, left, section, units } of lineControls) {
		const start = units + sectionStart(section);
		// Lines that their section has not uncovered yet cannot be used
		const usable = section.shift >= units + LINE_UNITS;
		place(
			element,
			left / scale,
			unitY(start) / scale,
			ctx.measureText(text).width / scale,
			(unitY(start + LINE_UNITS) - unitY(start)) / scale,
		);
		element.style.visibility = usable ? "visible" : "hidden";
		// A link that disappears under the pointer is no longer hovered
		if (!usable && href === state.hoveredLink) state.hoveredLink = null;
	}

	if (soundButton) {
		soundButton.hidden = state.isMobile; // the mobile format has no sound
		const label = soundLabel();
		if (soundButton.textContent !== label) soundButton.textContent = label;
		const { x, width } = soundSpan();
		const top = rowTop(state.mainRow);
		place(soundButton, x / scale, top / scale, width / scale, (rowBottom(state.mainRow) - top) / scale);
	}
}

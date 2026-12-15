// Future Gradients: rows of blue and white gradients that change by themselves,
// can be scrolled sideways, sound under the cursor or finger, and open
// information sections from their text rows.

import { exhibition, studio } from "../../data/site";
import {
	AUTO_PAUSE,
	AUTO_SPEED,
	DRAG_THRESHOLD,
	EDGE_CONTRAST,
	EDGE_REACH,
	INVERT_FADE,
	MAX_ROWS,
	OPENING_BAND,
	OPENING_HOLD,
	SOUND_KEY,
	TOUCH_DRAG_THRESHOLD,
} from "./config";
import { advanceRow, createGradient } from "./gradient";
import {
	bodyFont,
	createTypography,
	isOpening,
	isTextRow,
	measureFont,
	monoFont,
	openAmount,
	pickUnitCount,
	rowAt,
	rowBottom,
	rowTop,
	setFormat,
	setUnitCount,
	updateShifts,
} from "./layout";
import { finePointer, mobileFormat, reducedMotion } from "./media";
import {
	drawAll,
	drawGradientRows,
	hoveredRow,
	inversionLevel,
	redrawRow,
	showHorizontalLine,
	shownStrength,
} from "./render";
import { Sound, type SoundSample } from "./sound";
import { secondsSince, state, view, type Section } from "./state";
import {
	applyTypography,
	attachTextLayer,
	barRoom,
	measureSections,
	syncPanels,
} from "./text-layer";

// --- Animation of sections and inversion -------------------------------------

// What lies under the cursor or finger, as the sound needs it, or null away from
// the gradients
function soundSample(): SoundSample | null {
	if (state.pointerY === null || state.pointerX === null) return null;
	const i = rowAt(state.pointerY);
	if (i < 0 || isTextRow(i)) return null;

	const hovered = hoveredRow();
	const at = (position: number) => shownStrength(i, Math.max(0, Math.min(1, position)), hovered);
	const x = state.pointerX / view.canvas.clientWidth;
	return {
		strength: at(x),
		edge: Math.min(1, Math.abs(at(x + EDGE_REACH) - at(x - EDGE_REACH)) / EDGE_CONTRAST),
		x,
		y: (rowTop(i) + rowBottom(i)) / 2 / view.canvas.height,
	};
}

// While the colors are inverted, the noise makes room for the burst
const updateSound = () => Sound.update(soundSample(), inversionLevel());

// Redraws until the sections have moved and the colors are back to the original
function animate() {
	const unfinished = secondsSince(state.invertedAt) < INVERT_FADE || state.sections.some(isOpening);
	updateShifts();
	drawAll();
	updateSound(); // right away, so that an inversion is heard at the instant of the click
	if (unfinished) state.animationFrame = requestAnimationFrame(animate);
}

function restartAnimation() {
	cancelAnimationFrame(state.animationFrame);
	animate();
}

// Starts opening or closing a section. Returns whether anything changes.
function setOpen(section: Section, open: boolean) {
	if (section.open === open) return false;
	section.openFrom = openAmount(section);
	section.open = open;
	section.toggledAt = performance.now();
	return true;
}

// Opens the sections for which open() is true and closes the others. Returns
// whether any of them moves.
function setSections(open: (section: Section) => boolean) {
	const moving = state.sections.map((section) => setOpen(section, open(section))).includes(true);
	if (moving) syncPanels();
	return moving;
}

// Clicking a text row inverts all gradient rows. A text row with a section also
// opens or closes it; a click anywhere outside of an open section closes it.
// Clicking a gradient row gives it a new random gradient.
function activateRow(i: number) {
	if (isTextRow(i)) {
		state.invertedAt = performance.now();
		Sound.burst(INVERT_FADE);
	} else {
		state.rows[i] = createGradient(state.scrolled);
	}

	const moving = setSections((section) => section.textRow.index === i && !section.open);
	if (moving || isTextRow(i)) restartAnimation();
	else redrawRow(i);
}

function closeSections() {
	if (setSections(() => false)) restartAnimation();
}

// --- Sound ------------------------------------------------------------------

// The choice is remembered, so that it also holds after a reload. A browser
// that blocks site data throws on any use of sessionStorage; then the choice
// lasts only until the page is left.
function soundChosen() {
	try {
		return sessionStorage.getItem(SOUND_KEY) === "on";
	} catch {
		return false;
	}
}

function rememberSound(on: boolean) {
	try {
		sessionStorage.setItem(SOUND_KEY, on ? "on" : "off");
	} catch {
		// not remembered
	}
}

const setSound = (on: boolean) => (on ? Sound.start() : Sound.stop());

function toggleSound() {
	const on = !Sound.playing;
	rememberSound(on);
	setSound(on);
}

// After a reload the sound carries on. A browser that only allows this after a
// click or key press gets it with the visitor's next one.
function resumeSound(event?: Event) {
	const target = event?.target as Element | null | undefined;
	if (target?.closest?.("[data-sound]")) return;
	if (soundChosen() && !Sound.playing) Sound.start();
}

// --- Layout -----------------------------------------------------------------

const remPixels = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
// Size of the information sections' text, as --body-size in CSS gives it: in rem or px
function bodyPixels() {
	const value = getComputedStyle(document.documentElement).getPropertyValue("--body-size").trim();
	return value.endsWith("rem") ? parseFloat(value) * remPixels() : parseFloat(value);
}

// Recalculates the type, rows and sections and redraws everything
function updateLayout() {
	if (state.metrics) {
		createTypography(remPixels(), bodyPixels(), barRoom());
		setUnitCount(state.unitCount); // the middle row follows the size of its text
		applyTypography();
		measureSections();
	}
	updateShifts();
	drawAll();
}

function resize() {
	const { canvas } = view;
	canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
	canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
	// A window can pass from one format to the other, as when a tablet is turned
	if (state.isMobile !== mobileFormat.matches) {
		setFormat(mobileFormat.matches);
		syncPanels();
	}
	setUnitCount(pickUnitCount(canvas.height, canvas.clientHeight, remPixels()));
	updateLayout();
}

// --- Continuous change --------------------------------------------------------

// The gradient rows change all the time, each at its own wandering speed. While
// the user is not scrolling, they also advance slowly sideways by themselves, each
// at its own pace. Scrolling by wheel or dragging takes over until it stops.
// With reduced motion they stand still until the visitor changes them.
const userIsScrolling = () =>
	(state.press !== null && state.dragged) || secondsSince(state.userScrolledAt) < AUTO_PAUSE;

function evolve(time: number) {
	requestAnimationFrame(evolve);
	// Seconds since the last frame, counted as one at most
	const gap = state.lastFrame === null ? 0 : Math.min((time - state.lastFrame) / 1000, 1);
	state.lastFrame = time;
	// Time spent holding the opening state does not move or change the rows. It
	// follows the clock even if frames come slowly, but stands still while the
	// page is out of sight.
	const held = Math.min(state.holdLeft, gap);
	state.holdLeft -= held;
	// After a long gap, as when switching tabs, the rows must not jump
	const seconds = reducedMotion.matches ? 0 : Math.min(gap - held, 0.1);
	if (seconds > 0) {
		for (const row of state.rows) advanceRow(row, seconds);
		if (!userIsScrolling()) state.scrolled += AUTO_SPEED * seconds;
	}
	drawGradientRows();
	updateSound();
}

// --- Pointer, wheel and drag ------------------------------------------------

// Moves the pointer position and redraws the rows that gain or lose the hover
function setPointer(x: number | null, y: number | null) {
	const before = hoveredRow();
	state.pointerX = x;
	state.pointerY = y;
	const after = hoveredRow();
	if (before === after) return;
	if (before >= 0) redrawRow(before);
	if (after >= 0) redrawRow(after);
}

function moveCross(event: MouseEvent) {
	view.crossH.style.transform = `translateY(${event.clientY}px)`;
	view.crossV.style.transform = `translateX(${event.clientX}px)`;
	state.crossShown = true;
	view.crossV.toggleAttribute("data-visible", true);
	showHorizontalLine(event.clientY);
}

function hideCross() {
	state.crossShown = false;
	view.crossH.toggleAttribute("data-visible", false);
	view.crossV.toggleAttribute("data-visible", false);
}

// Scrolling moves all rows in the same direction, each at its own pace
function scrollRows(pixels: number) {
	state.userScrolledAt = performance.now();
	state.scrolled += pixels / view.canvas.clientWidth;
}

// A mouse or pen hovers; a finger does so for as long as it touches the screen
function followPointer(event: PointerEvent) {
	if (event.pointerType !== "touch" && finePointer.matches) moveCross(event);
	else hideCross();
	setPointer(event.clientX, event.clientY);
}

function listen() {
	const { canvas } = view;

	window.addEventListener("pointermove", followPointer);

	document.documentElement.addEventListener("pointerleave", () => {
		hideCross();
		setPointer(null, null);
	});

	window.addEventListener(
		"wheel",
		(event) => {
			// A pinch gesture or Ctrl + wheel zooms the page, which must keep working
			if (event.ctrlKey) return;
			// A section whose text does not fit scrolls it instead
			if ((event.target as Element).closest?.(".panel[data-scrolls]")) return;
			event.preventDefault();
			const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
			if (finePointer.matches) moveCross(event);
			scrollRows(event.deltaMode === 1 ? delta * 16 : delta); // lines to pixels
		},
		{ passive: false },
	);

	// Dragging scrolls too: the rows follow the pointer sideways. Inside an
	// information section, dragging selects text instead.
	window.addEventListener("pointerdown", (event) => {
		state.dragged = false;
		const target = event.target as Element;
		if (event.pointerType === "touch") followPointer(event);
		if (event.button !== 0 || target.closest(".panel")) return;
		state.press = { x: event.clientX, y: event.clientY, lastX: event.clientX };
	});

	window.addEventListener("pointermove", (event) => {
		const { press } = state;
		if (!press) return;
		if (!(event.buttons & 1)) {
			state.press = null; // released without notice
			return;
		}
		const threshold = event.pointerType === "touch" ? TOUCH_DRAG_THRESHOLD : DRAG_THRESHOLD;
		state.dragged ||= Math.hypot(event.clientX - press.x, event.clientY - press.y) > threshold;
		if (!state.dragged) return;
		scrollRows(press.lastX - event.clientX); // only the horizontal movement counts
		press.lastX = event.clientX;
	});

	const release = (event: PointerEvent) => {
		state.press = null;
		if (event.pointerType === "touch") setPointer(null, null); // the finger has left
	};
	window.addEventListener("pointerup", release);
	window.addEventListener("pointercancel", release);

	canvas.addEventListener("click", (event) => {
		if (state.dragged) return; // the end of a drag is not a click
		const i = rowAt(event.clientY);
		if (i >= 0) activateRow(i); // -1 is inside an information section
	});

	window.addEventListener("resize", resize);
	reducedMotion.addEventListener("change", restartAnimation);

	window.addEventListener("pointerup", resumeSound);
	window.addEventListener("keydown", resumeSound);

	// Returning with the back button can show a page as it was left
	window.addEventListener("pageshow", (event) => {
		if (event.persisted) setSound(soundChosen());
	});
}

// --- Start ------------------------------------------------------------------

// New gradients, beginning with the opening state unless reduced motion is
// preferred, as the opening is a movement of its own
function createRows() {
	const opening = !reducedMotion.matches;
	state.rows = Array.from({ length: MAX_ROWS }, () =>
		createGradient(0, opening ? OPENING_BAND : undefined),
	);
	state.holdLeft = opening ? OPENING_HOLD : 0;
}

function loadFonts() {
	const styles = getComputedStyle(document.documentElement);
	const family = (name: string, fallback: string) =>
		styles.getPropertyValue(name).trim() || fallback;
	state.fonts = {
		body: family("--font-display", "sans-serif"),
		mono: family("--font-mono", "monospace"),
	};

	// Letters from which the vertical centering is derived
	const sample = [studio.title, exhibition.dates, exhibition.title].join("");
	// A font that fails to load leaves its fallback, which is measured instead
	void Promise.allSettled(
		[bodyFont(100), monoFont(100)].map((font) => document.fonts.load(font)),
	).then(() => {
		state.metrics = {
			body: measureFont(bodyFont, sample),
			mono: measureFont(monoFont, sample),
		};
		updateLayout();
	});
}

function start() {
	// The script in the page's head decides whether the canvas version is shown.
	// With forced colors (such as Windows high contrast) it keeps the plain page.
	if (!document.documentElement.classList.contains("js")) return;
	const canvas = document.querySelector<HTMLCanvasElement>("[data-stage-canvas]");
	const crossH = document.querySelector<HTMLElement>("[data-cross-h]");
	const crossV = document.querySelector<HTMLElement>("[data-cross-v]");
	const root = document.querySelector<HTMLElement>("[data-page-content]");
	const ctx = canvas?.getContext("2d");
	if (!canvas || !ctx || !crossH || !crossV || !root) {
		document.documentElement.classList.remove("js"); // the plain page instead
		return;
	}
	Object.assign(view, { canvas, ctx, crossH, crossV });

	createRows();
	setFormat(mobileFormat.matches);
	attachTextLayer(root, { activateRow, closeSections, toggleSound });
	syncPanels();
	listen();
	Sound.onChange = drawAll; // the sound text changes with it
	resize();
	loadFonts();
	requestAnimationFrame(evolve);
	resumeSound();
}

start();

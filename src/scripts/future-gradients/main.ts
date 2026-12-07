// Future Gradients: rows of blue and white gradients that change by themselves,
// can be scrolled sideways, and open information sections from their text rows.
//
// The canvas and this script persist across page navigations (Astro's
// ClientRouter with transition:persist), so the animation and the sound carry
// on. Each new page brings its own description (#page-model) and its HTML.

import { exhibition, studio } from "../../data/site";
import type { PageModel } from "../../lib/page-model";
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
	TEXT_WEIGHT,
	TOUCH_DRAG_THRESHOLD,
} from "./config";
import { advanceRow, createGradient, strengthAt } from "./gradient";
import {
	createLayout,
	gradientIndex,
	isImageRow,
	isOpening,
	isTallRow,
	isTextRow,
	measureFont,
	openAmount,
	pickUnitCount,
	rowAt,
	rowBottom,
	rowTop,
	setPage,
	setUnitCount,
	updateShifts,
} from "./layout";
import { finePointer, mobileFormat, reducedMotion } from "./media";
import {
	drawAll,
	drawGradientRows,
	drawImageArea,
	drawLineBar,
	drawRow,
	hoveredRow,
	inversionLevel,
	rowInversion,
	showHorizontalLine,
} from "./render";
import { Sound, type SoundSample } from "./sound";
import { secondsSince, state, view, type Section } from "./state";
import {
	applyTypography,
	attachTextLayer,
	collectText,
	measureSections,
	syncPanels,
} from "./text-layer";

// --- Animation of sections and inversion -------------------------------------

// What lies under the cursor, as the sound needs it, or null away from the gradients
function soundSample(): SoundSample | null {
	if (state.pointerY === null || state.pointerX === null) return null;
	const i = rowAt(state.pointerY);
	if (i < 0 || isTextRow(i) || isImageRow(i)) return null;

	const row = state.rows[gradientIndex(i)]!;
	const level = rowInversion(i);
	const at = (position: number) => {
		const color = strengthAt(row, Math.max(0, Math.min(1, position)), state.scrolled);
		return color + level * (1 - 2 * color);
	};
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

// Clicking a text row inverts all gradient rows. A text row with a section also
// opens or closes it; a click anywhere outside of an open section closes it.
function activateRow(i: number) {
	if (isTextRow(i)) {
		state.invertedAt = performance.now();
		Sound.burst(INVERT_FADE);
	} else if (!state.isParticipantPage || isTallRow(i)) {
		// Clicking a gradient row gives it a new random gradient
		state.rows[gradientIndex(i)] = createGradient(state.scrolled);
	}

	let moving = false;
	for (const section of state.sections) {
		if (setOpen(section, section.row() === i && !section.open)) moving = true;
	}
	if (moving) syncPanels();

	if (moving || isTextRow(i)) {
		restartAnimation();
	} else {
		drawRow(i);
		drawLineBar();
	}
}

function closeSections() {
	let moving = false;
	for (const section of state.sections) {
		if (setOpen(section, false)) moving = true;
	}
	if (!moving) return;
	syncPanels();
	restartAnimation();
}

// --- Sound ------------------------------------------------------------------

// The choice is remembered, so that it also holds after a reload
const soundChosen = () => sessionStorage.getItem(SOUND_KEY) === "on";

function toggleSound() {
	const on = !Sound.playing;
	sessionStorage.setItem(SOUND_KEY, on ? "on" : "off");
	if (on) Sound.start();
	else Sound.stop();
}

// After a reload the sound carries on. A browser that only allows this after a
// click or key press gets it with the visitor's next one.
function resumeSound(event?: Event) {
	const target = event?.target as Element | null | undefined;
	if (target?.closest?.("[data-sound]")) return;
	if (!state.isMobile && soundChosen() && !Sound.playing) Sound.start();
}

// --- Layout -----------------------------------------------------------------

// Recalculates the type and the sections and redraws everything
function updateLayout() {
	if (state.textMetrics) {
		createLayout(state.textMetrics);
		applyTypography();
		measureSections();
	}
	updateShifts();
	drawAll();
}

function resize() {
	if (!state.model) return;
	const { canvas } = view;
	canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
	canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
	// A window can pass from one format to the other, as when a tablet is turned
	if (state.isMobile !== mobileFormat.matches) {
		setPage(state.model, mobileFormat.matches);
		collectText();
	}
	const remPixels = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
	setUnitCount(pickUnitCount(canvas.height, canvas.clientHeight, remPixels));
	updateLayout();
	if (state.isMobile && Sound.playing) Sound.stop(); // the mobile format has no sound
}

function loadPhoto(src: string | undefined) {
	if (!src) return;
	if (state.photo?.getAttribute("src") === src) return;
	const photo = new Image();
	photo.decoding = "async";
	photo.addEventListener("load", () => {
		state.duotone = null;
		drawAll();
	});
	photo.src = src;
	state.photo = photo;
	state.duotone = null;
}

// Shows a page as if newly opened: new gradients, nothing scrolled, opened or
// inverted. The homepage begins with its opening state, unless reduced motion
// is preferred, as the opening is a movement of its own.
function showPage(model: PageModel) {
	setPage(model, mobileFormat.matches);
	cancelAnimationFrame(state.animationFrame);
	state.invertedAt = -Infinity;
	state.scrolled = 0;
	const opening = model.kind === "home" && !reducedMotion.matches;
	state.rows = Array.from({ length: MAX_ROWS }, () =>
		createGradient(0, opening ? OPENING_BAND : undefined),
	);
	state.holdLeft = opening ? OPENING_HOLD : 0;
	state.lastFrame = null; // time starts afresh with the new page
	loadPhoto(model.image);
	collectText();
	resize();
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
	if (!state.model) return;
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
	// The stretch follows every movement over the image
	if (isImageRow(before) || isImageRow(after)) drawImageArea();
	if (before === after) return;
	if (before >= 0) drawRow(before);
	if (after >= 0) drawRow(after);
	drawLineBar(); // the redrawn rows may lie under it
}

function moveCross(event: MouseEvent) {
	view.crossH.style.transform = `translateY(${event.clientY}px)`;
	view.crossV.style.transform = `translateX(${event.clientX}px)`;
	view.crossV.style.visibility = "visible";
	showHorizontalLine(event.clientY);
}

function hideCross() {
	view.crossH.style.visibility = view.crossV.style.visibility = "hidden";
}

// Scrolling moves all rows in the same direction, each at its own pace
function scrollRows(pixels: number) {
	state.userScrolledAt = performance.now();
	state.scrolled += pixels / view.canvas.clientWidth;
}

function listen() {
	const { canvas } = view;

	// A finger does not hover: only a mouse or pen shows the cross and hover effects
	window.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch" || !finePointer.matches) return;
		moveCross(event);
		setPointer(event.clientX, event.clientY);
	});

	document.documentElement.addEventListener("pointerleave", () => {
		hideCross();
		setPointer(null, null);
	});

	window.addEventListener(
		"wheel",
		(event) => {
			// A pinch gesture or Ctrl + wheel zooms the page, which must keep working
			if (event.ctrlKey) return;
			event.preventDefault();
			const delta =
				Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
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
		if (event.button !== 0 || !state.model || target.closest(".panel, a")) return;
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

	const release = () => {
		state.press = null;
	};
	window.addEventListener("pointerup", release);
	window.addEventListener("pointercancel", release);

	canvas.addEventListener("click", (event) => {
		if (state.dragged || !state.model) return; // the end of a drag is not a click
		const i = rowAt(event.clientY);
		if (i >= 0) activateRow(i); // -1 is inside an information section
	});

	window.addEventListener("resize", resize);
	reducedMotion.addEventListener("change", () => state.model && restartAnimation());

	window.addEventListener("pointerup", resumeSound);
	window.addEventListener("keydown", resumeSound);

	// Returning with the back button can show a page as it was left
	window.addEventListener("pageshow", (event) => {
		if (!event.persisted) return;
		if (soundChosen() && !state.isMobile) Sound.start();
		else Sound.stop();
	});
}

// --- Start ------------------------------------------------------------------

let pageController: AbortController | null = null;

function onPageLoad() {
	pageController?.abort();
	const root = document.querySelector<HTMLElement>("[data-page-content]");
	const data = document.getElementById("page-model");
	if (!root || !data?.textContent) {
		state.model = null;
		return;
	}
	pageController = new AbortController();
	attachTextLayer(root, { activateRow, closeSections, toggleSound }, pageController.signal);
	showPage(JSON.parse(data.textContent) as PageModel);
}

function start() {
	// With forced colors (such as Windows high contrast), the plain HTML page is
	// shown instead, in the system's colors
	if (matchMedia("(forced-colors: active)").matches) {
		document.documentElement.classList.remove("js");
		return;
	}
	const canvas = document.querySelector<HTMLCanvasElement>("[data-stage-canvas]");
	const crossH = document.querySelector<HTMLElement>("[data-cross-h]");
	const crossV = document.querySelector<HTMLElement>("[data-cross-v]");
	const ctx = canvas?.getContext("2d");
	if (!canvas || !ctx || !crossH || !crossV) return;
	Object.assign(view, { canvas, ctx, crossH, crossV });

	listen();
	Sound.onChange = drawAll; // the sound text changes with it
	document.addEventListener("astro:page-load", onPageLoad);
	// The swap of a navigation replaces the attributes of <html>
	document.addEventListener("astro:after-swap", () => {
		document.documentElement.classList.add("js");
		document.documentElement.dataset.format = state.isMobile ? "mobile" : "desktop";
		if (state.textMetrics) applyTypography();
	});
	requestAnimationFrame(evolve);

	state.fontFamily =
		getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() ||
		"sans-serif";
	void document.fonts.load(`${TEXT_WEIGHT} 100px ${state.fontFamily}`).then(() => {
		// Letters from which the font size is derived, the same on every page
		state.textMetrics = measureFont([exhibition.dates, exhibition.title, studio.title].join(""));
		updateLayout();
	});
	resumeSound();
}

start();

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
	SOUND_KEY,
	TOUCH_DRAG_THRESHOLD,
} from "./config";
import { advanceRow, createGradient, strengthAt } from "./gradient";
import {
	bodyFont,
	createLayout,
	gradientIndex,
	isImageRow,
	isOpening,
	isTallRow,
	isTextRow,
	measureFont,
	onBlock,
	openAmount,
	pickUnitCount,
	rowAt,
	rowBottom,
	rowTop,
	setPage,
	setUnitCount,
	stripeIndex,
	textRowUnits,
	titleFont,
	updateShifts,
} from "./layout";
import { finePointer, mobileFormat, reducedMotion } from "./media";
import {
	barTarget,
	drawAll,
	drawGradientRows,
	drawImageArea,
	drawLineBar,
	drawRow,
	hoveredRow,
	inversionLevel,
	rowInversion,
	showHorizontalLine,
	updateBar,
} from "./render";
import { Sound, type SoundSample } from "./sound";
import { secondsSince, state, view, type Section } from "./state";
import {
	applyTypography,
	attachTextLayer,
	collectText,
	measureSections,
	measureTitles,
	syncPanels,
	updateSoundLabel,
} from "./text-layer";

// --- Animation of sections and inversion -------------------------------------

// What lies under the cursor, as the sound needs it, or null away from the gradients.
// On a touch screen the finger takes the cursor's place; without it there is only
// the soft noise of the neutral sound.
function soundSample(): SoundSample | null {
	const touch = state.fingerX !== null;
	const pointX = touch ? state.fingerX : state.pointerX;
	const pointY = touch ? state.fingerY : state.pointerY;
	if (pointX === null || pointY === null || (state.isMobile && !touch)) return null;
	const i = rowAt(pointY);
	if (i < 0 || isTextRow(i) || isImageRow(i)) return null;

	const row = state.rows[gradientIndex(i)]!;
	const level = rowInversion(i);
	const at = (position: number) => {
		const color = strengthAt(row, Math.max(0, Math.min(1, position)), state.scrolled);
		return color + level * (1 - 2 * color);
	};
	const x = pointX / view.canvas.clientWidth;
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
// Beside a block of the homepage, a click renews the gradients behind it instead.
// Opening plays the burst, closing plays it backwards.
function activateRow(i: number, onText = true) {
	const onRow = isTextRow(i) && onText;
	const wasOpen = state.sections.some(({ open }) => open);
	if (onRow) {
		state.invertedAt = performance.now();
	} else if (isTextRow(i)) {
		for (let j = 0; j < textRowUnits(i); j++) {
			state.rows[stripeIndex(i, j)] = createGradient(state.scrolled);
		}
	} else if (!state.isParticipantPage || isTallRow(i)) {
		// Clicking a gradient row gives it a new random gradient
		state.rows[gradientIndex(i)] = createGradient(state.scrolled);
	}

	let moving = false;
	for (const section of state.sections) {
		if (setOpen(section, onRow && section.row() === i && !section.open)) moving = true;
	}
	if (moving) syncPanels();
	const closing = wasOpen && !state.sections.some(({ open }) => open);
	if (closing) Sound.burst(INVERT_FADE, true);
	else if (onRow) Sound.burst(INVERT_FADE);

	if (moving || onRow) {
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
	Sound.burst(INVERT_FADE, true);
	restartAnimation();
}

// --- Sound ------------------------------------------------------------------

// The sound is on unless the visitor has switched it off. The choice is
// remembered, so that it also holds after a reload. Without storage, as some
// private modes have it, it holds until then.
try {
	state.soundOff = sessionStorage.getItem(SOUND_KEY) === "off";
} catch {}

function toggleSound() {
	state.soundOff = !state.soundOff;
	try {
		sessionStorage.setItem(SOUND_KEY, state.soundOff ? "off" : "on");
	} catch {}
	if (state.soundOff) Sound.stop();
	else Sound.start();
	// The sound text changes at once, even before the sound can be heard
	updateSoundLabel();
	updateLayout();
}

// The sound starts as the page opens. A browser only lets it be heard after a
// click, tap or key press, so it starts with the visitor's first one.
function resumeSound(event?: Event) {
	const target = event?.target as Element | null | undefined;
	if (target?.closest?.("[data-sound]")) return;
	if (!state.soundOff && !Sound.playing) Sound.start();
}

// --- Layout -----------------------------------------------------------------

// Recalculates the type, the heights of the text rows and the sections, and
// redraws everything
function updateLayout() {
	if (state.textMetrics) {
		createLayout(state.textMetrics);
		applyTypography();
		measureTitles();
		setUnitCount(state.unitCount); // the text rows may have changed height
		measureSections();
		// A page shown after the fonts have loaded builds up its blocks right away
		state.introAt ??= performance.now();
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
	state.remPixels = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
	setUnitCount(pickUnitCount(canvas.height, canvas.clientHeight, state.remPixels));
	updateLayout();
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
// inverted. The blocks of the homepage build up once the fonts have loaded, and
// the bar counts up its lines; with reduced motion, both are there at once.
function showPage(model: PageModel) {
	setPage(model, mobileFormat.matches);
	cancelAnimationFrame(state.animationFrame);
	state.invertedAt = -Infinity;
	state.scrolled = 0;
	// Gradients for the rows, then for the stripes behind the blocks of the homepage
	state.rows = Array.from({ length: 2 * MAX_ROWS }, () => createGradient(0));
	state.introAt = null;
	state.barCount = reducedMotion.matches ? barTarget() : 0;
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
	// After a long gap, as when switching tabs, the rows must not jump
	const seconds = Math.min(gap, 0.1);
	if (!reducedMotion.matches && seconds > 0) {
		for (const row of state.rows) advanceRow(row, seconds);
		if (!userIsScrolling()) state.scrolled += AUTO_SPEED * seconds;
	}
	updateBar(seconds);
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
		// A finger on the screen sets the number of the bar's lines and makes the
		// sound follow the gradient under it
		if (event.pointerType === "touch") {
			state.fingerX = event.clientX;
			state.fingerY = event.clientY;
		}
	});

	window.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch" && state.fingerX !== null) {
			state.fingerX = event.clientX;
			state.fingerY = event.clientY;
		}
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
		state.fingerX = state.fingerY = null;
	};
	window.addEventListener("pointerup", release);
	window.addEventListener("pointercancel", release);

	canvas.addEventListener("click", (event) => {
		if (state.dragged || !state.model) return; // the end of a drag is not a click
		const i = rowAt(event.clientY);
		if (i >= 0) activateRow(i, onBlock(i, event.clientX)); // -1 is inside an information section
	});

	window.addEventListener("resize", resize);
	reducedMotion.addEventListener("change", () => state.model && restartAnimation());

	window.addEventListener("pointerup", resumeSound);
	window.addEventListener("touchend", resumeSound); // what some phones need to allow it
	window.addEventListener("keydown", resumeSound);

	// Returning with the back button can show a page as it was left
	window.addEventListener("pageshow", (event) => {
		if (!event.persisted) return;
		if (state.soundOff) Sound.stop();
		else Sound.start();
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
	document.addEventListener("astro:page-load", onPageLoad);
	// The swap of a navigation replaces the attributes of <html>
	document.addEventListener("astro:after-swap", () => {
		document.documentElement.classList.add("js");
		document.documentElement.dataset.format = state.isMobile ? "mobile" : "desktop";
		if (state.textMetrics) applyTypography();
	});
	requestAnimationFrame(evolve);

	const style = getComputedStyle(document.documentElement);
	state.bodyFamily = style.getPropertyValue("--font-display").trim() || "sans-serif";
	state.titleFamily = style.getPropertyValue("--font-title").trim() || "sans-serif";
	void Promise.all([document.fonts.load(bodyFont(100)), document.fonts.load(titleFont(100))]).then(
		() => {
			// Letters from which the font sizes are derived, the same on every page
			const sample = [exhibition.dates, exhibition.title, studio.title].join("");
			state.textMetrics = {
				body: measureFont(bodyFont, sample),
				title: measureFont(titleFont, sample),
			};
			updateLayout();
		},
	);
	resumeSound();
}

start();

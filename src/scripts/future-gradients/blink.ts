// ABOUTME: Blinks the noise switch until visitors turn the sound on.
// ABOUTME: Uses the data-blink attribute styled in globals.css.
// The noise switch blinks now and then, so that visitors notice that there is
// sound, until they switch it on. The blink itself is the data-blink attribute,
// styled in globals.css.
import { BLINK_COUNT, BLINK_DELAY, BLINK_EVERY, BLINK_LENGTH } from "./config";
import { reducedMotion } from "./media";

let button: Element | null = null;
let timer = 0;

// One run of blinks: the attribute goes on and off, half a blink each
function blink(step = 0) {
	button?.toggleAttribute("data-blink", step % 2 === 0);
	const half = BLINK_LENGTH / BLINK_COUNT / 2;
	const last = step === 2 * BLINK_COUNT - 1;
	// The next run starts BLINK_EVERY after this one started
	const wait = last ? BLINK_EVERY - step * half : half;
	timer = window.setTimeout(blink, wait * 1000, last ? 0 : step + 1);
}

/** Starts the blinking, unless reduced motion is preferred, as it is movement too */
export function startBlinking(element: Element | null) {
	if (reducedMotion.matches) return;
	button = element;
	timer = window.setTimeout(blink, BLINK_DELAY * 1000);
}

/** Ends the blinking for good: the visitor knows the noise */
export function stopBlinking() {
	clearTimeout(timer);
	button?.removeAttribute("data-blink");
	button = null;
}

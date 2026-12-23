import {
	COLOR_BANDS,
	LOOP_LENGTH,
	MAX_CENTER,
	MAX_CHANGE,
	MAX_HALF_WIDTH,
	MAX_NEW_HALF_WIDTH,
	MAX_OPACITY,
	MAX_PACE,
	MAX_PERIOD,
	MAX_SOLID_SHARE,
	MAX_SPEED,
	MIN_CENTER,
	MIN_CHANGE,
	MIN_FIRST_WIDTH,
	MIN_HALF_WIDTH,
	MIN_OPACITY,
	MIN_PACE,
	MIN_PERIOD,
	MIN_SPEED,
	NEAR_WHITE,
} from "./config";

let source = Math.random;

/** Replaces the source of random numbers (0 to 1), so that printed gradients can be repeated */
export function setRandomSource(next: () => number) {
	source = next;
}

const random = (min: number, max: number) => min + source() * (max - min);

const randomInteger = (min: number, max: number) => Math.floor(random(min, max + 1));

interface Wandering {
	value: number;
	advance(seconds: number): void;
}

// A value that wanders without end from one random value to the next, on a smooth
// curve through all of them (Catmull-Rom spline), so it never jumps or stands still
function wandering(start: number, next: () => number, min = 0, max = 1): Wandering {
	const duration = random(MIN_CHANGE, MAX_CHANGE);
	const points = [start, start, next(), next()];
	let elapsed = 0;

	return {
		value: start,
		advance(seconds) {
			elapsed += seconds;
			while (elapsed >= duration) {
				elapsed -= duration;
				points.shift();
				points.push(next());
			}
			const t = elapsed / duration;
			const [a, b, c, d] = points as [number, number, number, number];
			const curve =
				0.5 *
				(2 * b +
					(c - a) * t +
					(2 * a - 5 * b + 4 * c - d) * t ** 2 +
					(3 * b - a - 3 * c + d) * t ** 3);
			this.value = Math.min(max, Math.max(min, curve));
		},
	};
}

const wanderingBetween = (min: number, max: number, start = random(min, max)) =>
	wandering(start, () => random(min, max), min, max);

// Either close to white or clearly blue, so that the two keep trading places
const randomStrength = () =>
	source() < 0.5 ? random(0, NEAR_WHITE) : random(MIN_OPACITY, MAX_OPACITY);

// Whether a further blue band is about to appear or to disappear
const randomPresence = () => (source() < 0.5 ? 0 : 1);

const randomSolidShare = () => random(0, MAX_SOLID_SHARE);

interface BandStart {
	center: number;
	halfWidth: number;
	solidShare: number;
	strength: number;
}

// A random first band for a row
function randomBand(): BandStart {
	const center = random(MIN_CENTER, MAX_CENTER);
	return {
		center,
		// Narrow enough that both screen edges are white at the starting position
		halfWidth: Math.min(center, 1 - center) * random(MIN_FIRST_WIDTH, 1),
		solidShare: randomSolidShare(),
		strength: random(MIN_OPACITY, MAX_OPACITY),
	};
}

interface Band {
	center: Wandering;
	halfWidth: Wandering;
	solidShare: Wandering; // share in its full color, between the soft edges
	strength: Wandering; // from white to blue
	presence: Wandering; // opacity of the whole band
}

export interface Gradient {
	pace: number;
	period: number;
	offset: number;
	background: Wandering;
	bands: Band[];
	speed: Wandering;
	values: Wandering[];
}

// Each row starts as white → blue → white and from then on changes by itself:
// the colors of its background and bands, the positions, widths, softness
// and opacity of the bands, how many of them there are, and how fast all of
// this happens. Its bands repeat sideways without end, so that it can be scrolled.
// All positions are shares of the screen width. The first band is random unless
// one is given to start with. scrolled is the distance scrolled so far.
export function createGradient(scrolled: number, start: BandStart = randomBand()): Gradient {
	const period = random(MIN_PERIOD, MAX_PERIOD);
	// A whole number of repetitions fits into one loop, so scrolling LOOP_LENGTH
	// brings every row back to the same position
	const repeats = randomInteger(
		Math.ceil((MIN_PACE * LOOP_LENGTH) / period),
		Math.floor((MAX_PACE * LOOP_LENGTH) / period),
	);
	const pace = (repeats * period) / LOOP_LENGTH;

	const createBand = (band: BandStart & { presence: number; next: () => number }): Band => ({
		center: wanderingBetween(0, 1, band.center),
		halfWidth: wanderingBetween(MIN_HALF_WIDTH, MAX_HALF_WIDTH, band.halfWidth),
		solidShare: wanderingBetween(0, MAX_SOLID_SHARE, band.solidShare),
		strength: wandering(band.strength, randomStrength),
		presence: wandering(band.presence, band.next),
	});

	const first = createBand({
		...start,
		presence: 1,
		next: () => 1, // the first band never disappears
	});

	// Further bands are invisible at first and come and go over time
	const further = Array.from({ length: COLOR_BANDS - 1 }, () =>
		createBand({
			center: random(0, 1),
			halfWidth: random(MIN_HALF_WIDTH, MAX_NEW_HALF_WIDTH),
			solidShare: randomSolidShare(),
			strength: randomStrength(),
			presence: 0,
			next: randomPresence,
		}),
	);

	const bands = [first, ...further];
	const background = wandering(0, randomStrength); // starts white

	return {
		pace,
		period,
		offset: scrolled * pace, // so that a new gradient appears where it starts
		background,
		bands,
		speed: wanderingBetween(MIN_SPEED, MAX_SPEED),
		values: [
			background,
			...bands.flatMap((band) => [
				band.center,
				band.halfWidth,
				band.solidShare,
				band.strength,
				band.presence,
			]),
		],
	};
}

// Lets a row change for the given time, at the row's current speed
export function advanceRow(row: Gradient, seconds: number) {
	row.speed.advance(seconds);
	for (const value of row.values) value.advance(seconds * row.speed.value);
}

// Where a band of a row is currently on screen: scrolling shifts it, and it
// comes round again after every period of the row. Returns the center of its
// first repetition that reaches onto the screen; the others follow a period apart
// for as long as center - halfWidth < 1.
export function firstCenter(
	{ pace, period, offset }: Gradient,
	center: number,
	halfWidth: number,
	scrolled: number,
) {
	const shifted = center + offset - scrolled * pace + halfWidth;
	return (((shifted % period) + period) % period) - halfWidth;
}

// Strength of the color a row shows at a horizontal position (share of the
// screen width): 0 = white, 1 = full blue. It follows the drawing in drawRow.
export function strengthAt(row: Gradient, x: number, scrolled: number) {
	let color = row.background.value;
	for (const band of row.bands) {
		const presence = band.presence.value;
		if (presence === 0) continue;
		const halfWidth = band.halfWidth.value;
		const ramp = (1 - band.solidShare.value) / 2;
		const first = firstCenter(row, band.center.value, halfWidth, scrolled);
		for (let center = first; center - halfWidth < 1; center += row.period) {
			const across = (x - center + halfWidth) / (2 * halfWidth); // 0 to 1 within the band
			if (across <= 0 || across >= 1) continue;
			const opacity = presence * Math.min(1, across / ramp, (1 - across) / ramp);
			color += (band.strength.value - color) * opacity;
		}
	}
	return color;
}

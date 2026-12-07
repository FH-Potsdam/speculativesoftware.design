// Noise that reacts to the gradient under the cursor. The page describes what is
// there; this module turns it into sound with the Web Audio API built into the
// browser. The noise is generated here, so no sound files are needed.

/** What lies under the cursor, or null away from the gradients */
export interface SoundSample {
	strength: number; // 0 = white, 1 = full color
	edge: number; // 0 = even color, 1 = sharp change of color
	x: number; // position on the screen, 0 = left or top, 1 = right or bottom
	y: number;
}

interface Settings {
	frequency: number;
	q: number;
	volume: number;
	pan: number;
}

interface Chain {
	context: AudioContext;
	noise: AudioBuffer;
	band: BiquadFilterNode;
	muffle: BiquadFilterNode;
	volume: GainNode;
	panner: StereoPannerNode;
	power: GainNode;
}

// Tuning
const MASTER_VOLUME = 1; // overall loudness
const BRIGHT = 6000; // pitch of the noise over white, in hertz...
const DARK = 160; // ...and over full color
const ROW_OCTAVES = 1.5; // pitch difference between the top and the bottom row
const SOFT = 0.6; // narrowness of the tone: low = broad hiss...
const WHISTLE = 12; // ...high = whistle, reached at a sharp color change
const VOLUME = 0.5; // loudness over a gradient
const DARK_BOOST = 0.9; // extra loudness for low pitches, which sound quieter
const STEREO = 0.8; // how far the sound moves to the left and right
const NEUTRAL: Settings = { frequency: 1100, q: SOFT, volume: 0.14, pan: 0 }; // away from gradients
// Burst when the colors invert: a low, distorted growl in a few hard hits
const BURST_VOLUME = 0.3; // loudness
const BURST_PITCH = 92; // pitch at the start, in hertz...
const BURST_FALL = 0.45; // ...and the share of it that is left at the end
const BURST_GRIT = 14; // distortion: higher is more aggressive
const BURST_HITS = 6; // separate hits within the burst
const NOISE_DUCK = 0.85; // how far the noise steps back for the burst

const GLIDE = 0.04; // seconds the sound takes to follow a change
const FADE = 0.15; // seconds to fade in or out when switched
const NOISE_SECONDS = 6; // length of the noise that is repeated

// Blends two pitches evenly as heard, which is by ratio
const mixPitch = (a: number, b: number, share: number) => a * (b / a) ** share;

// What the noise should sound like. jolt runs from 1 down to 0 while inverted
// colors return to normal; the noise steps back at 1 and returns with the colors.
function shape(sample: SoundSample | null, jolt: number): Settings {
	let { frequency, q, volume, pan } = NEUTRAL;

	if (sample) {
		const { strength, edge, x, y } = sample;
		frequency = mixPitch(BRIGHT, DARK, strength) * 2 ** ((0.5 - y) * ROW_OCTAVES);
		q = mixPitch(SOFT, WHISTLE, edge);
		// A narrow tone lets less noise through, which is made up for in part
		volume = VOLUME * (1 + DARK_BOOST * strength) * (q / SOFT) ** 0.3;
		pan = (2 * x - 1) * STEREO;
	}

	return {
		frequency: Math.min(14000, Math.max(40, frequency)),
		q,
		volume: volume * (1 - NOISE_DUCK * jolt),
		pan,
	};
}

// Pink noise: softer than white noise, with equal energy in every octave
function createNoise(context: AudioContext) {
	const buffer = context.createBuffer(1, NOISE_SECONDS * context.sampleRate, context.sampleRate);
	const data = buffer.getChannelData(0);
	let a = 0;
	let b = 0;
	let c = 0;
	for (let n = 0; n < data.length; n++) {
		const white = Math.random() * 2 - 1;
		// Paul Kellet's filter from white to pink noise
		a = 0.99765 * a + white * 0.099046;
		b = 0.963 * b + white * 0.2965164;
		c = 0.57 * c + white * 1.0526913;
		data[n] = (a + b + c + white * 0.1848) * 0.11;
	}
	const source = context.createBufferSource();
	source.buffer = buffer;
	source.loop = true;
	return source;
}

// noise → tone filters → volume → left/right → on/off switch → limiter
function createChain(context: AudioContext): Chain {
	const source = createNoise(context);
	const band = context.createBiquadFilter();
	band.type = "bandpass";
	const muffle = context.createBiquadFilter();
	muffle.type = "lowpass";
	const volume = context.createGain();
	const panner = context.createStereoPanner();
	const power = context.createGain();
	power.gain.value = 0;
	const limiter = context.createDynamicsCompressor(); // guards against loud peaks
	limiter.threshold.value = -12;

	source
		.connect(band)
		.connect(muffle)
		.connect(volume)
		.connect(panner)
		.connect(power)
		.connect(limiter)
		.connect(context.destination);
	source.start();

	return { context, noise: source.buffer!, band, muffle, volume, panner, power };
}

// Moves the chain toward the given sound
function apply({ band, muffle, volume, panner }: Chain, settings: Settings, time: number) {
	const glide = (param: AudioParam, value: number) => param.setTargetAtTime(value, time, GLIDE);
	glide(band.frequency, settings.frequency);
	glide(band.Q, settings.q);
	glide(muffle.frequency, Math.min(18000, settings.frequency * 3));
	glide(volume.gain, settings.volume);
	glide(panner.pan, settings.pan);
}

// Curve that clips a signal hard, which makes it harsh
const distortion = Float32Array.from({ length: 1025 }, (_, n) =>
	Math.tanh(BURST_GRIT * (n / 512 - 1)),
);

// A burst of the given length, starting at the given time of the audio clock.
// Reversed, it plays as if the tape ran backwards: the pitch rises instead of
// falling, and the hits swell in from silence, growing louder, and break off.
function playBurst(
	{ context, noise, power }: Chain,
	time: number,
	duration: number,
	reversed = false,
) {
	const end = time + duration;
	const falling = (param: AudioParam, from: number) => {
		param.setValueAtTime(reversed ? from * BURST_FALL : from, time);
		param.exponentialRampToValueAtTime(reversed ? from : from * BURST_FALL, end);
	};
	const lowpass = (frequency: number, q: number) => {
		const filter = context.createBiquadFilter();
		filter.type = "lowpass";
		filter.frequency.value = frequency;
		filter.Q.value = q;
		return filter;
	};
	const level = (value: number) => {
		const gain = context.createGain();
		gain.gain.value = value;
		return gain;
	};

	const together = level(0.4);
	// Two low voices that grind against each other...
	const voices = (
		[
			["sawtooth", BURST_PITCH],
			["square", BURST_PITCH * 1.41],
		] as const
	).map(([type, pitch]) => {
		const voice = context.createOscillator();
		voice.type = type;
		falling(voice.frequency, pitch);
		voice.connect(together);
		return voice;
	});
	// ...and a rumble of noise
	const rumble = context.createBufferSource();
	rumble.buffer = noise;
	rumble.loop = true;
	const dark = lowpass(900, 8);
	falling(dark.frequency, 900);
	rumble.connect(dark).connect(level(3)).connect(together);

	const grit = context.createWaveShaper();
	grit.curve = distortion;
	grit.oversample = "4x";

	// The hits: each starts abruptly, holds and breaks off, quieter than the last
	const hits = level(0);
	const step = duration / BURST_HITS;
	const quiet = BURST_VOLUME * 0.05;
	for (let k = 0; k < BURST_HITS; k++) {
		const start = time + k * step;
		if (reversed) {
			// Each hit mirrored in time: it fades in slowly and stops abruptly,
			// the last one the loudest
			const loudness = BURST_VOLUME * (1 - (0.7 * (BURST_HITS - 1 - k)) / BURST_HITS);
			hits.gain.setValueAtTime(k === 0 ? 0 : quiet, start);
			hits.gain.setValueAtTime(quiet, start + step * 0.35);
			hits.gain.linearRampToValueAtTime(loudness, start + step * 0.5);
			hits.gain.setValueAtTime(loudness, start + step * 0.996);
			hits.gain.linearRampToValueAtTime(k === BURST_HITS - 1 ? 0 : quiet, start + step);
		} else {
			const loudness = BURST_VOLUME * (1 - (0.7 * k) / BURST_HITS);
			hits.gain.setValueAtTime(k === 0 ? 0 : quiet, start);
			hits.gain.linearRampToValueAtTime(loudness, start + 0.004);
			hits.gain.setValueAtTime(loudness, start + step * 0.5);
			hits.gain.linearRampToValueAtTime(quiet, start + step * 0.65);
		}
	}
	if (!reversed) hits.gain.linearRampToValueAtTime(0, end);

	together.connect(grit).connect(lowpass(1400, 1)).connect(hits).connect(power);
	for (const source of [...voices, rumble]) {
		source.start(time);
		source.stop(end);
	}
}

let context: AudioContext | null = null;
let chain: Chain | null = null;
let wanted = false; // whether the sound is switched on
let onChange = () => {};

const running = () => wanted && context?.state === "running";

function fadeTo(value: number) {
	if (context && chain) chain.power.gain.setTargetAtTime(value, context.currentTime, FADE / 3);
}

// No sound while the page is not visible, as it cannot follow the gradients then
document.addEventListener("visibilitychange", () => {
	if (!wanted || !context) return;
	if (document.hidden) void context.suspend();
	else void context.resume();
});

export const Sound = {
	// Browsers only let sound start from a click or key press
	start() {
		wanted = true;
		if (!context) {
			context = new AudioContext();
			chain = createChain(context);
			context.addEventListener("statechange", () => onChange());
		}
		void context.resume();
		fadeTo(MASTER_VOLUME);
		onChange();
	},

	stop() {
		wanted = false;
		if (context) {
			fadeTo(0);
			const stopping = context;
			setTimeout(() => {
				if (!wanted) void stopping.suspend();
			}, FADE * 2000);
		}
		onChange();
	},

	/** Whether the sound can currently be heard */
	get playing() {
		return running();
	},

	update(sample: SoundSample | null, jolt: number) {
		if (running() && chain) apply(chain, shape(sample, jolt), chain.context.currentTime);
	},

	/** reversed: as if played backwards, for closing */
	burst(duration: number, reversed = false) {
		if (running() && chain) playBurst(chain, chain.context.currentTime, duration, reversed);
	},

	set onChange(handler: () => void) {
		onChange = handler;
	},
};

// Noise that reacts to the gradient under the cursor. The page describes what is
// there; this module turns it into sound with the Web Audio API built into the
// browser. The noise is generated here, so no sound files are needed.

import {
	BRIGHT,
	BURST_DARK,
	BURST_FALL,
	BURST_GRIT,
	BURST_HITS,
	BURST_INTERVAL,
	BURST_PITCH,
	BURST_RESONANCE,
	BURST_RUMBLE,
	BURST_TONE,
	BURST_VOLUME,
	DARK,
	DARK_BOOST,
	FADE,
	GLIDE,
	MASTER_VOLUME,
	NEUTRAL,
	NOISE_DUCK,
	NOISE_SECONDS,
	ROW_OCTAVES,
	SOFT,
	STEREO,
	VOLUME,
	WHISTLE,
} from "./config";
import { between, pick } from "./random";
import { connectTube } from "./tube";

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
	flicker(loss: number): void;
}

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
	return buffer;
}

// A source that repeats the noise without end
function loopNoise(context: AudioContext, noise: AudioBuffer) {
	const source = context.createBufferSource();
	source.buffer = noise;
	source.loop = true;
	return source;
}

// noise → tone filters → volume → left/right → on/off switch → limiter
function createChain(context: AudioContext): Chain {
	const noise = createNoise(context);
	const source = loopNoise(context, noise);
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

	source.connect(band).connect(muffle).connect(volume).connect(panner);
	const flicker = connectTube(source, panner, power);
	power.connect(limiter).connect(context.destination);
	source.start();

	return { context, noise, band, muffle, volume, panner, power, flicker };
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
const distortion = (grit: number) =>
	Float32Array.from({ length: 1025 }, (_, n) => Math.tanh(grit * (n / 512 - 1)));

const WAVES = ["sawtooth", "square", "triangle"] as const;

// The values of one burst, new every time, so that no two sound alike. Pitches
// are spread evenly as heard.
const randomBurst = () => ({
	pitch: mixPitch(...BURST_PITCH, Math.random()),
	fall: mixPitch(...BURST_FALL, Math.random()),
	interval: between(BURST_INTERVAL),
	waves: [pick(WAVES), pick(WAVES)] as const,
	grit: between(BURST_GRIT),
	hits: Math.round(between(BURST_HITS)),
	rumble: between(BURST_RUMBLE),
	dark: mixPitch(...BURST_DARK, Math.random()),
	resonance: between(BURST_RESONANCE),
	tone: mixPitch(...BURST_TONE, Math.random()),
});

// A burst of the given length, starting at the given time of the audio clock
function playBurst({ context, noise, power }: Chain, time: number, duration: number) {
	const values = randomBurst();
	const end = time + duration;
	const falling = (param: AudioParam, from: number) => {
		param.setValueAtTime(from, time);
		param.exponentialRampToValueAtTime(from * values.fall, end);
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
	const voices = values.waves.map((type, n) => {
		const voice = context.createOscillator();
		voice.type = type;
		falling(voice.frequency, values.pitch * values.interval ** n);
		voice.connect(together);
		return voice;
	});
	// ...and a rumble of noise
	const rumble = loopNoise(context, noise);
	const dark = lowpass(values.dark, values.resonance);
	falling(dark.frequency, values.dark);
	rumble.connect(dark).connect(level(values.rumble)).connect(together);

	const grit = context.createWaveShaper();
	grit.curve = distortion(values.grit);
	grit.oversample = "4x";

	// The hits: each starts abruptly, holds and breaks off, quieter than the last
	const hits = level(0);
	// A short burst has room for fewer hits
	const count = Math.max(1, Math.min(values.hits, Math.floor(duration / 0.025)));
	const step = duration / count;
	for (let k = 0; k < count; k++) {
		const start = time + k * step;
		const loudness = BURST_VOLUME * (1 - (0.7 * k) / count) * between([0.6, 1]);
		const held = step * between([0.3, 0.7]);
		hits.gain.setValueAtTime(k === 0 ? 0 : BURST_VOLUME * 0.05, start);
		hits.gain.linearRampToValueAtTime(loudness, start + 0.004);
		hits.gain.setValueAtTime(loudness, start + held);
		hits.gain.linearRampToValueAtTime(BURST_VOLUME * 0.05, start + held + step * 0.15);
	}
	hits.gain.linearRampToValueAtTime(0, end);

	together.connect(grit).connect(lowpass(values.tone, 1)).connect(hits).connect(power);
	for (const source of [...voices, rumble]) {
		source.start(time);
		source.stop(end);
	}
}

let chain: Chain | null = null;
let wanted = false; // whether the user has switched the sound on
let onChange = () => {};
let suspendTimer = 0; // suspends the audio once the fade out has ended

// The chain while the sound can be heard, otherwise null
const live = () => (wanted && chain?.context.state === "running" ? chain : null);

function fadeTo(value: number) {
	if (chain) chain.power.gain.setTargetAtTime(value, chain.context.currentTime, FADE / 3);
}

// No sound while the page is not visible, as it cannot follow the gradients then
document.addEventListener("visibilitychange", () => {
	if (!wanted || !chain) return;
	if (document.hidden) void chain.context.suspend();
	else void chain.context.resume();
});

export const Sound = {
	// Browsers only let sound start from a click or key press
	start() {
		wanted = true;
		clearTimeout(suspendTimer);
		if (!chain) {
			const context = new AudioContext();
			chain = createChain(context);
			context.addEventListener("statechange", () => onChange());
		}
		void chain.context.resume();
		fadeTo(MASTER_VOLUME);
		onChange();
	},

	stop() {
		wanted = false;
		if (chain) {
			fadeTo(0);
			const stopping = chain.context;
			clearTimeout(suspendTimer);
			suspendTimer = window.setTimeout(() => void stopping.suspend(), FADE * 2000);
		}
		onChange();
	},

	/** Whether the sound can currently be heard */
	get playing() {
		return live() !== null;
	},

	update(sample: SoundSample | null, jolt: number) {
		const on = live();
		if (on) apply(on, shape(sample, jolt), on.context.currentTime);
	},

	flicker(loss: number) {
		// A suspended chain must also release the buzz before the page resumes.
		if (loss === 0) chain?.flicker(0);
		else live()?.flicker(loss);
	},

	burst(duration: number) {
		const on = live();
		if (on) playBurst(on, on.context.currentTime, duration);
	},

	set onChange(handler: () => void) {
		onChange = handler;
	},
};

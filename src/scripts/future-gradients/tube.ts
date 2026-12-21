// ABOUTME: Produces a failing neon tube's buzz and ignition crackle.
// ABOUTME: Dips the ambient noise in time with the tube's loss of light.

import {
	NOISE_DUCK,
	TUBE_CRACKLE,
	TUBE_CROSSOVER,
	TUBE_DECAY,
	TUBE_HUM,
	TUBE_RESPONSE,
	TUBE_VOLUME,
} from "./config";

export function connectTube(noise: AudioNode, ambient: AudioNode, power: GainNode) {
	const { context } = power;
	const background = context.createGain();
	ambient.connect(background).connect(power);

	const hum = context.createOscillator();
	hum.type = "sawtooth";
	hum.frequency.value = TUBE_HUM;
	const low = context.createBiquadFilter();
	low.type = "lowpass";
	low.frequency.value = TUBE_CROSSOVER;
	const buzz = context.createGain();
	buzz.gain.value = 0;
	hum.connect(low).connect(buzz).connect(power);
	hum.start();

	const high = context.createBiquadFilter();
	high.type = "highpass";
	high.frequency.value = TUBE_CROSSOVER;
	const spark = context.createGain();
	spark.gain.value = 0;
	noise.connect(high).connect(spark).connect(power);

	return (loss: number) => {
		const now = context.currentTime;
		background.gain.setTargetAtTime(1 - loss * NOISE_DUCK, now, TUBE_RESPONSE);
		buzz.gain.setTargetAtTime(loss * TUBE_VOLUME, now, TUBE_RESPONSE);
		spark.gain.setValueAtTime(loss * TUBE_CRACKLE, now);
		spark.gain.setTargetAtTime(0, now, TUBE_DECAY);
	};
}

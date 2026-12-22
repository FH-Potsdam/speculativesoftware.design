// ABOUTME: Reduces opaque RGBA pixels to a one-bit ink mask.
// ABOUTME: Supports a fixed threshold, ordered Bayer dithering and Floyd–Steinberg diffusion.

export type Method = "threshold" | "bayer" | "floyd";

const bayer = [
	[0, 8, 2, 10],
	[12, 4, 14, 6],
	[3, 11, 1, 9],
	[15, 7, 13, 5],
];

export function bitmap(pixels: Uint8ClampedArray, width: number, method: Method) {
	const ink = new Uint8Array(pixels.length / 4);
	const errors = method === "floyd" ? new Float32Array(ink.length) : undefined;

	for (let i = 0; i < ink.length; i++) {
		const x = i % width;
		const y = Math.floor(i / width);
		const p = i * 4;
		const light = 0.2126 * pixels[p]! + 0.7152 * pixels[p + 1]! + 0.0722 * pixels[p + 2]!;
		const value = light + (errors?.[i] ?? 0);
		const threshold = method === "bayer" ? (bayer[y % 4]![x % 4]! + 0.5) / 16 : 0.5;
		ink[i] = value < threshold * 255 ? 1 : 0;

		if (!errors) continue;
		const error = (value - (ink[i] ? 0 : 255)) / 16;
		if (x + 1 < width) errors[i + 1]! += error * 7;
		const below = i + width;
		if (below >= ink.length) continue;
		if (x > 0) errors[below - 1]! += error * 3;
		errors[below]! += error * 5;
		if (x + 1 < width) errors[below + 1]! += error;
	}
	return ink;
}

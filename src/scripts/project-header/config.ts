// ABOUTME: Sets the timing and pixel sizes of project header glitches.
// ABOUTME: The gradient covers headers without a splash image.

// Milliseconds between bursts and the duration of each cut.
export const INTERVAL = [5000, 12000] as const;
export const CUT_DURATION = [60, 120] as const;

// Block widths in CSS pixels. A burst finishes at the original 1 px resolution.
export const BURSTS = [
	[4, 1, 8, 2],
	[4, 2],
	[8, 4, 1, 2],
] as const;

// Positions of the blue peak across successive horizontal bands, as fractions of the width.
export const PEAKS = [0.26, 0.31, 0.43, 0.65, 0.71, 0.73, 0.68, 0.56, 0.39, 0.33, 0.32, 0.4];

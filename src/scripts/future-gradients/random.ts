// ABOUTME: Provides random values and list selections.
// ABOUTME: Shares random choices between gradient glitches and sound.
// Random choices, shared by the glitch and the noise

/** A number between the two of a range from config.ts */
export const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

export const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

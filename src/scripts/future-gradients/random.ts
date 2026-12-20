// ABOUTME: Provides random values and list selections.
// ABOUTME: Shares random choices between gradient glitches and sound.
// Random choices, shared by the glitch and the noise

/** A number between the two of a range from config.ts */
export const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

export const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

/** A random number of the list's members, at least as many as given, in random order */
export function someOf<T>(list: readonly T[], least: number) {
	const shuffled = [...list];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
	}
	const count = least + Math.floor(Math.random() * (shuffled.length - least + 1));
	return shuffled.slice(0, count);
}

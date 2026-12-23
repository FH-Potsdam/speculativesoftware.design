// ABOUTME: Sets the size, ink and image resolution of the printed postcards.
// ABOUTME: Shared by the card pages, the front image and the PDF script.

/** Trimmed size in millimeters: A6, landscape */
export const TRIM = { width: 148, height: 105 };

/** Extra image on every side that is cut off, in millimeters */
export const BLEED = 3;

/** The sheet before trimming, in millimeters */
export const SHEET = { width: TRIM.width + 2 * BLEED, height: TRIM.height + 2 * BLEED };

/** Edge length of one dithered dot in millimeters. Smaller dots may fill in on paper. */
export const DOT = 0.25;

/** Image pixels per dot and side. 6 pixels per 0.25 mm are about 610 dpi. */
export const DOT_PIXELS = 6;

/** Text sizes of the back in points, largest first. The first one that fits is used. */
export const TEXT_SIZES = [10, 9.5, 9, 8.5, 8, 7.5, 7];

/**
 * The blue in the CMYK files: cyan, magenta, yellow, black, from 0 to 1.
 * With less magenta the blue looks less purple, but also lighter.
 */
export const INK = [1, 0.8, 0, 0] as const;

/** The landing page's gradient rows, in smooth shades of blue on the back, behind the exhibition's title and dates */
export const GRADIENT = {
	/** Height in millimeters, including the bleed at the bottom */
	height: 46,
	/** Height of a row in millimeters */
	row: 1,
	/** How long the rows have been changing since they all started alike, in seconds */
	seconds: 30,
	/** How far they have been scrolled, in card widths */
	scrolled: 1.8,
};

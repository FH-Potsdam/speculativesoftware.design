// Tuning of the gradient rows, texts and interaction

// Rows never get smaller than this, so that zooming in or a larger default font
// size gives fewer, taller rows and larger text. At default settings the screen
// still gets 80 to 84 rows.
export const MIN_UNIT_REM = 0.5;
export const MIN_UNITS = 20; // fewest units even at extreme zoom, so the rows still fit together

export const MIN_ROWS = 80;
export const MAX_ROWS = 84;
export const PREFERRED_ROWS = 82;
export const MIN_CENTER = 0.4; // starting position of a blue section's center (share of screen width)
export const MAX_CENTER = 0.75;
export const MIN_PERIOD = 1; // distance from one repetition of a row to the next, in screen widths
export const MAX_PERIOD = 1.5;
export const MIN_PACE = 0.2; // how far a row moves compared to the scroll distance
export const MAX_PACE = 1;
export const MIN_OPACITY = 0.5;
export const MAX_OPACITY = 1;
export const LOOP_LENGTH = 5; // scroll distance after which all rows have come full circle, in screen widths

// The homepage opens with the stripes already moving. The blocks then build up out of
// them, slice by slice from the left, title first, and the bar counts up its lines.
export const INTRO_DELAY = 0.15; // seconds before the first block starts
export const INTRO_SLICE = 0.7; // seconds a slice takes to sweep across
export const INTRO_STAGGER = 0.035; // seconds between one slice of a block and the next
export const INTRO_BLOCKS = 0.25; // seconds between one block and the next

// How the gradients keep changing by themselves
export const COLOR_BANDS = 4; // most blue bands a row can show at once
export const MIN_CHANGE = 5.625; // seconds a value takes from one random value to the next...
export const MAX_CHANGE = 15; // ...at a speed of 1
export const MIN_SPEED = 0.3; // slowest and fastest rate at which a row changes
export const MAX_SPEED = 2;

export const TEXT_FILL = 0.9; // share of a regular row's height taken up by the letters...
export const TEXT_SCALE = 1.152; // ...enlarged by this factor inside the text rows
export const TEXT_ROW_UNITS = 2; // height of a text row, in regular rows, until its titles are measured
export const TEXT_WEIGHT = 600;

// Titles in the text rows (the banners) are set in their own font. A banner is as
// high as its title lines plus a little space above and below, rounded to whole
// regular rows. A title too wide for its place runs on over several lines.
export const TITLE_WEIGHT = 400;
export const TITLE_LETTERS = 1.1; // desktop: height of the title letters, in regular rows
export const MOBILE_TITLE_SIZE = 15 / 16; // mobile: font size of the titles, in rem
export const TITLE_LEADING = 1.35; // distance from one title line to the next, in letter heights
export const TITLE_PADDING = 0.4; // space above and below the title letters, in letter heights
export const INVERT_FADE = 0.5; // seconds the gradient rows take to return after a text row click
export const LINE_UNITS = 2; // height of a line in the information section, in regular rows
export const SECTION_PADDING = 2; // space before the first and after the last line, in regular rows
export const OPEN_DURATION = 0.5; // seconds the information section takes to open or close

// Image of the participant pages
export const IMAGE_FOCUS = 0.5; // which part is kept when cropping: 0 = top, 1 = bottom
export const IMAGE_BLACK = 20; // brightness in the photo that becomes pure blue...
export const IMAGE_WHITE = 215; // ...and the one that becomes pure white

export const DRAG_THRESHOLD = 4; // pointer travel in pixels from which a press counts as a drag
export const TOUCH_DRAG_THRESHOLD = 10; // ...more for a finger, which trembles when it taps

// Bar of short vertical lines at the bottom of the homepage. It is the last row of
// the screen: a white band as high as one gradient row, with the lines reaching
// from its top to its bottom.
export const BAR_LINES = 45; // resting number while the cursor is away
export const BAR_LINE_WIDTH = 2; // as thick as the cursor's cross
export const BAR_UNITS = 1; // height of the lines, in regular rows

// The cursor sets how many lines the bar has: few at the left edge of the screen,
// many at the right. On a touch screen the finger does the same while it touches,
// and otherwise the number slowly rises and falls by itself. Never fewer than BAR_MIN.
export const BAR_MIN = 3;
export const BAR_MAX = 120; // most lines on the desktop...
export const MOBILE_BAR_MAX = 60; // ...and on a phone
export const BAR_EASE = 6; // how quickly the number follows, per second
export const BAR_WANDER = 0.35; // speed of the rise and fall on a touch screen, in turns per ten seconds

// The homepage's banner is split into blocks stacked near the bottom of the screen,
// each starting at its own place, on top of the moving gradients.
// The exhibition title is the largest; dates, studio and sound are set smaller.
export const SPLIT_TITLE_LETTERS = 3.4; // desktop: height of the title's letters, in regular rows
export const SPLIT_DETAIL_LETTERS = 1.3; // desktop: height of the other blocks' letters
export const MOBILE_SPLIT_TITLE = 20 / 16; // mobile: font size of the title, in rem
export const MOBILE_SPLIT_DETAIL = 13 / 16; // mobile: font size of the other blocks, in rem
export const SPLIT_PADDING = 0.55; // space above and below the letters of a block, in letter heights
export const SPLIT_SIDE = 0.6; // space left and right of the letters of a block, in letter heights
// The ends of a block fray into the gradient stripes: the block is cut into the same
// slices as the rows, and past the text each slice runs on by its own length, solid
// for a while and then tapering out like the stripes' own bands. The lengths drift
// with the stripe behind each slice, and with scrolling.
export const FRAY_LENGTH = 0.5; // longest fray, as a share of the block's width...
export const FRAY_MAX = 0.22; // ...but at most this share of the screen width
export const FRAY_SOLID = 0.35; // share of a slice's fray that is still solid before it tapers
export const FRAY_SHORTEST = 0.15; // shortest fray of a slice, as a share of the longest
export const FRAY_SPEED = 0.18; // how fast the lengths drift, in turns per second
// Rows between one block and the next, as shares of all rows (at least one row):
// the dates hang right under the title, then a pause before the studio and the sound
export const SPLIT_GAPS = [0, 0.1, 0.05]; // desktop: title–dates, dates–studio, studio–sound
export const MOBILE_SPLIT_GAPS = [0, 0.07, 0.04];
export const SPLIT_BOTTOM = 9; // rows below the last block, where the bar stands

// Automatic scrolling of the gradient rows
export const AUTO_SPEED = 0.06; // scroll distance per second, in screen widths
export const AUTO_PAUSE = 0.5; // seconds after the user's last scrolling until it resumes

// Sound
// The sound text tells whether the sound is on. It is on by default; clicking it
// switches between on and off.
export const SOUND_ON = "Sound: On";
export const SOUND_OFF = "Sound: Off";
export const SOUND_KEY = "sound"; // sessionStorage key that remembers the choice
export const EDGE_REACH = 0.015; // distance to each side of the cursor in which a color change is heard, in screen widths
export const EDGE_CONTRAST = 0.3; // color change within that reach which counts as fully sharp

// Desktop layout grid, in CSS pixels
export const GRID_COLUMNS = 12;
export const GRID_GUTTER = 40; // space between two columns
export const GRID_MARGIN = 4; // space left of the first and right of the last column
export const TEXT_GAP = 12; // least space between two texts of a text row before the font shrinks

// Windows narrower than this get the mobile format
export const MOBILE_QUERY = "(max-width: 767px)";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Only a mouse or pen shows the cross cursor and the hover effects
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

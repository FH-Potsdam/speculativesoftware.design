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

// Opening of the homepage: all rows start alike and stay still before they change
export const OPENING_HOLD = 3; // seconds until they start changing and drifting
// from white at the left edge through full blue at the center to white at the right
export const OPENING_BAND = { center: 0.5, halfWidth: 0.5, solidShare: 0, strength: 1 };

// How the gradients keep changing by themselves
export const COLOR_BANDS = 4; // most blue bands a row can show at once
export const MIN_CHANGE = 5.625; // seconds a value takes from one random value to the next...
export const MAX_CHANGE = 15; // ...at a speed of 1
export const MIN_SPEED = 0.3; // slowest and fastest rate at which a row changes
export const MAX_SPEED = 2;

export const TEXT_FILL = 0.9; // share of a regular row's height taken up by the letters...
export const TEXT_SCALE = 1.152; // ...enlarged by this factor inside the text rows
export const TEXT_ROW_UNITS = 2; // height of a text row, in regular rows
export const TEXT_WEIGHT = 600;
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

// Bar of short vertical lines near the bottom of the homepage
export const BAR_LINES = 45;
export const BAR_LINE_WIDTH = 2; // as thick as the cursor's cross
export const BAR_UNITS = 1; // height of the lines, in regular rows
export const BAR_ROWS_BELOW = 1; // rows left between the bar and the bottom edge

// Automatic scrolling of the gradient rows
export const AUTO_SPEED = 0.06; // scroll distance per second, in screen widths
export const AUTO_PAUSE = 0.5; // seconds after the user's last scrolling until it resumes

// Sound
export const SOUND_ON = "Sound: On"; // text that switches the sound on...
export const SOUND_OFF = "Sound: Off"; // ...and, while it plays, off again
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
export const STUDIO_ROW_FROM_BELOW = 7; // the studio's text row is this far up, counting the rows from the bottom

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Only a mouse or pen shows the cross cursor and the hover effects
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

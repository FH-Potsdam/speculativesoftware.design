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

// Opening of the page: all rows start alike and stay still before they change
export const OPENING_HOLD = 3; // seconds until they start changing and drifting
// from white at the left edge through full blue at the center to white at the right
export const OPENING_BAND = { center: 0.5, halfWidth: 0.5, solidShare: 0, strength: 1 };

// How the gradients keep changing by themselves
export const COLOR_BANDS = 4; // most blue bands a row can show at once
export const MIN_CHANGE = 5.625; // seconds a value takes from one random value to the next...
export const MAX_CHANGE = 15; // ...at a speed of 1
export const MIN_SPEED = 0.3; // slowest and fastest rate at which a row changes
export const MAX_SPEED = 2;

// Rows, in units; a gradient row takes about one
export const TOP_ROW_UNITS = 2.4; // height of the studio's row on the desktop
export const TEXT_ROW_UNITS = 3; // height of the studio's and the sound row on phones
export const INVERT_FADE = 0.5; // seconds the gradient rows take to return after a text row click
export const LINE_UNITS = 2.4; // height of a line in the information section
export const SECTION_PADDING = 2; // space before the first and after the last line
export const OPEN_DURATION = 0.5; // seconds the information section takes to open or close

// Type. Sizes are in rem, so that they follow the visitor's default font size.
export const BODY_SIZE = 0.975; // text of the information sections (15.6px)
export const TOP_BAR_SCALE = 1.1; // the desktop's top row, compared with the body text
export const BAR_TRACKING = 0.1; // space after each letter of the top row, in font sizes
export const PHONE_BAR_SIZE = 1; // largest size of the phone's studio and sound rows
export const LEGAL_GAP = 1.4; // space between the imprint and the privacy link, in font sizes (.legal's gap in CSS holds the same value)
export const PHONE_BAR_GAP = 2; // least space between the sound switch and those links on phones, in font sizes

// The middle row: the dates and the title as one running line
export const TICKER_SAMPLE = "Fork the Future";
export const TICKER_SCALE = 0.5; // font size, compared with the sample running from margin to margin
export const PHONE_TICKER_SCALE = 0.8; // ...relatively larger on a narrow screen
export const TICKER_PADDING = 0.15; // space above and below the line, in font sizes
export const TICKER_SPEED = 1; // distance it moves per second, in font sizes

export const DRAG_THRESHOLD = 4; // pointer travel in pixels from which a press counts as a drag
export const TOUCH_DRAG_THRESHOLD = 10; // ...more for a finger, which trembles when it taps

// Bar of short vertical lines near the bottom of the screen
export const BAR_LINES = 45;
export const BAR_LINE_WIDTH = 2; // as thick as the cursor's cross
export const PHONE_BAR_LINES = 23; // phones get half as many lines...
export const PHONE_BAR_LINE_WIDTH = 1.5; // ...three quarters as thick
export const BAR_UNITS = 1; // height of the lines, in units
export const BAR_ROWS_BELOW = 1; // units left between the bar and the bottom edge

// Automatic scrolling of the gradient rows
export const AUTO_SPEED = 0.06; // scroll distance per second, in screen widths
export const AUTO_PAUSE = 0.5; // seconds after the user's last scrolling until it resumes

// Sound
export const SOUND_KEY = "sound"; // sessionStorage key that remembers the choice
export const EDGE_REACH = 0.015; // distance to each side of the cursor in which a color change is heard, in screen widths
export const EDGE_CONTRAST = 0.3; // color change within that reach which counts as fully sharp

// How the sound follows the gradients (sound.ts)
export const MASTER_VOLUME = 1; // overall loudness
export const BRIGHT = 6000; // pitch of the noise over white, in hertz...
export const DARK = 160; // ...and over full color
export const ROW_OCTAVES = 1.5; // pitch difference between the top and the bottom row
export const SOFT = 0.6; // narrowness of the tone: low = broad hiss...
export const WHISTLE = 12; // ...high = whistle, reached at a sharp color change
export const VOLUME = 0.5; // loudness over a gradient
export const DARK_BOOST = 0.9; // extra loudness for low pitches, which sound quieter
export const STEREO = 0.8; // how far the sound moves to the left and right
export const NEUTRAL = { frequency: 1100, q: SOFT, volume: 0.14, pan: 0 }; // away from gradients: pitch in hertz, narrowness, loudness, left (-1) to right (1)

// Burst when the colors invert: a low, distorted growl in a few hard hits
export const BURST_VOLUME = 0.3; // loudness
export const BURST_PITCH = 92; // pitch at the start, in hertz...
export const BURST_FALL = 0.45; // ...and the share of it that is left at the end
export const BURST_GRIT = 14; // distortion: higher is more aggressive
export const BURST_HITS = 6; // separate hits within the burst
export const NOISE_DUCK = 0.85; // how far the noise steps back for the burst

export const GLIDE = 0.04; // seconds the sound takes to follow a change
export const FADE = 0.15; // seconds to fade in or out when switched
export const NOISE_SECONDS = 6; // length of the noise that is repeated

// Layout grid, in CSS pixels
export const GRID_MARGIN = 4; // space left of the first and right of the last column

// Windows narrower than this get the phone format
export const MOBILE_QUERY = "(max-width: 767px)";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Only a mouse or pen shows the cross cursor
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

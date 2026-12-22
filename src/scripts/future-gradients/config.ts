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
export const MIN_OPACITY = 0.5; // strength of a clearly blue color (0 = white, 1 = full blue)
export const MAX_OPACITY = 1;
export const NEAR_WHITE = 0.15; // strongest blue that still counts as close to white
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
// Bands, as shares of the screen width
export const MIN_HALF_WIDTH = 0.04; // half the width of the narrowest band...
export const MAX_HALF_WIDTH = 0.55; // ...and of the widest
export const MAX_NEW_HALF_WIDTH = 0.25; // widest a further band starts out
export const MIN_FIRST_WIDTH = 0.4; // narrowest first band, as a share of its distance to the nearer edge
export const MAX_SOLID_SHARE = 0.6; // largest share of a band in its full color, without the soft edges

// Rows, in units; a gradient row takes about one
export const TOP_ROW_UNITS = 2.4; // height of the top row on the desktop...
export const BOTTOM_ROW_UNITS = 2.4; // ...and of the bottom row
export const TEXT_ROW_UNITS = 3; // height of each row of text on phones
export const SMALL_TICKER_UNITS = 2.4; // least height of the dates and the subtitle on the desktop
export const TICKER_GAP = 1; // units between the dates, the title and the subtitle
export const BAR_ROW_GAP = 1; // units between the bottom row and the bar of lines
export const INVERT_FADE = 0.5; // seconds the gradient rows take to return after a text row click
export const OPEN_DURATION = 0.5; // seconds the information section takes to open or close

export const SWIPE_DISTANCE = 30; // pixels a vertical swipe takes to open or close the bottom section on phones
export const SWIPE_PAUSE = 0.6; // seconds before the wheel can open or close it again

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

// Burst of distorted noise when a text row is clicked.
// Every burst draws values from these ranges, [least, most].
export const BURST_VOLUME = 0.3; // loudness, the same for all
export const BURST_PITCH = [40, 260] as const; // pitch at the start, in hertz...
export const BURST_FALL = [0.25, 1.8] as const; // ...and the share of it at the end: below 1 it falls
export const BURST_INTERVAL = [1.03, 2.1] as const; // how far apart the two voices are, as a ratio
export const BURST_GRIT = [4, 30] as const; // distortion: higher is more aggressive
export const BURST_HITS = [2, 12] as const; // separate hits within the burst
export const BURST_RUMBLE = [1, 4] as const; // loudness of the noise under the voices...
export const BURST_DARK = [250, 2500] as const; // ...its highest pitch, in hertz...
export const BURST_RESONANCE = [2, 18] as const; // ...and how much it rings there
export const BURST_TONE = [700, 5000] as const; // highest pitch of the whole burst, in hertz
export const NOISE_DUCK = 0.85; // how far the noise steps back for the burst

// Electrical buzz and a short crackle when a tube loses power.
export const TUBE_HUM = 30; // hertz, twice the mains frequency
export const TUBE_VOLUME = 0.015; // peak gain of the buzz
export const TUBE_CRACKLE = 0.52; // peak gain of the noise at each strike
export const TUBE_CROSSOVER = 1800; // hertz separating the buzz and the crackle
export const TUBE_DECAY = 0.02; // seconds for the crackle to decay by about two thirds
export const TUBE_RESPONSE = 0.003; // seconds for the gains to follow a power change

export const GLIDE = 0.04; // seconds the sound takes to follow a change
export const FADE = 0.15; // seconds to fade in or out when switched
export const NOISE_SECONDS = 6; // length of the noise that is repeated

// Blinking of the noise switch until the noise is first switched on
export const BLINK_DELAY = 2; // seconds after the page's start until the first run
export const BLINK_EVERY = 5; // seconds from the start of one run to the next
export const BLINK_LENGTH = 1; // seconds a run takes...
export const BLINK_COUNT = 3; // ...and the blinks in it

// Visual glitches. Ranges are [least, most].
export const GLITCH_OPENING_DELAY = 8; // seconds before the first glitch interval starts
export const GLITCH_INTERVAL = [2, 5] as const; // seconds between bursts at the edge
export const GLITCH_DURATION = [0.28, 0.95] as const; // seconds a burst lasts
export const GLITCH_CALM = 3; // seconds without glitches after a click or tap, before the next interval
export const GLITCH_CENTER_RATE = 2.25; // interval countdown speed at the center, as a multiple of the edge speed
// Each step recuts the canvas and sets the opacity of faulty tube segments (0 = dark, 1 = lit).
export const GLITCH_TUBE_FLICKER = [0.08, 0.72, 0.16] as const;
export const GLITCH_ROWS = [16, 22] as const; // affected gradient rows per cut at the edge
export const GLITCH_ROW_BOOST = 1.8; // row count multiplier at the center
export const GLITCH_ROW_FIELD = 0.7; // furthest band from the middle, as a share of stage height
export const GLITCH_BAND_ROWS = [5, 10] as const; // adjacent rows that repeat one gradient
export const GLITCH_GROUP_ROWS = [2, 4] as const; // gradient rows sharing one enlarged row per cut
export const GLITCH_ROW_STRETCH = [0.15, 0.55] as const; // share of each neighbor's height given to the enlarged row
export const GLITCH_TEAR_WIDTH = [0.65, 0.8] as const; // share of the screen cut through all three tickers
export const GLITCH_TEAR_ROWS = [6, 11] as const; // extra rows above and below the tickers
export const GLITCH_TEAR_BLOCK = [0.07, 0.14] as const; // block width in the central tear, in screen widths
export const GLITCH_STRIP_WIDTH = [0.45, 0.95] as const; // share of stage width
export const GLITCH_STRIP_SHIFT = [0.16, 0.46] as const; // sideways displacement as a share of stage width
export const GLITCH_SHIFT_RETENTION = 0.6; // share of the last cut's shift kept by each affected gradient
export const GLITCH_ROW_SWAP_RATIO = 0.3; // chance that a pair of adjacent affected gradients trades places
export const GLITCH_DRIFT = [-0.06, 0.06] as const; // additional sideways shift per row, in stage widths
export const GLITCH_BLOCK_WIDTH = [0.008, 0.045] as const; // pixel block width as a share of stage width
export const GLITCH_LEVELS = 4; // shades from white to blue in each band
export const GLITCH_TRANSLUCENT_RATIO = 0.3; // probability that an overlay block is translucent
export const GLITCH_OPACITY = [0.2, 0.6] as const; // opacity of translucent blocks, from 0 to 1
export const GLITCH_CONTRAST = 2.4; // contrast multiplier about the midpoint of the gradient
export const GLITCH_CENTER_STRENGTH = 1.8; // multiplier for displacement and block width at the center
export const GLITCH_TUBE_SPACING = [4, 8] as const; // characters between faulty sections
export const GLITCH_TUBE_LENGTH = [0.8, 1.9] as const; // characters that lose power together
export const GLITCH_TUBE_BREAK = [28, 62] as const; // height of the interruption, percent from the top of the letter
export const GLITCH_TUBE_GAP = 0.09; // height of the interruption in em
export const GLITCH_TUBE_WEIGHT = [400, 1000] as const; // dim and bright stroke weights in Monaspace Argon
export const GLITCH_TICKER_JUMP = [0.08, 0.2] as const; // horizontal jump per cut, as a share of each line's repeat width
export const GLITCH_TICKER_LETTERS = 10; // letters displaced per line and cut
export const GLITCH_TITLE_SHIFT = [10, 30] as const; // offsets in title CSS pixels, scaled by each line's font size

// Layout grid, in CSS pixels
export const GRID_MARGIN = 4; // space left of the first and right of the last column

// Windows narrower than this get the phone format
export const MOBILE_QUERY = "(max-width: 767px)";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Only a mouse or pen shows the cross cursor
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

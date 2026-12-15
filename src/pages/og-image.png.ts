// The preview image of a shared link (Open Graph), drawn at build time from the
// same data as the page: three blue bands with the studio, the name and the dates
// on a gradient from white to blue to white, like the rows of the page.
import { Resvg } from "@resvg/resvg-js";
import type { APIRoute } from "astro";
import { exhibition, site, studio } from "../data/site";

// Social networks do not take SVG or WOFF2, so the SVG is turned into a PNG with
// a TrueType copy of the page's Geist Mono (made from the WOFF2 with fonttools).
// The path is relative to the project's root, where builds run.
const FONT = "src/assets/fonts/GeistMono-Regular.ttf";

const BLUE = "#0000ff";
const WHITE = "#ffffff";
const MARGIN = 24; // space left and right of the name, in pixels
const SMALL_SIZE = 30; // font size of the studio and the dates, in pixels
const SMALL_BAND = 45; // height of their bands
const LARGE_BAND = 124; // height of the name's band
const GAP = 36; // space between the bands
const TRACKING = 0.1; // space after each letter of the small texts, in font sizes
// Geist Mono: width of a character and height of the capitals, in font sizes
const ADVANCE = 0.6;
const CAP_HEIGHT = 0.71;

const escape = (text: string) =>
	text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export const GET: APIRoute = () => {
	const { width, height } = site.image;
	// The name runs from margin to margin
	const largeSize = (width - 2 * MARGIN) / ([...site.name].length * ADVANCE);

	const bands = [
		{ text: studio.title, size: SMALL_SIZE, height: SMALL_BAND, tracking: TRACKING },
		{ text: site.name, size: largeSize, height: LARGE_BAND, tracking: 0 },
		{ text: exhibition.dates, size: SMALL_SIZE, height: SMALL_BAND, tracking: TRACKING },
	];
	const total = bands.reduce((sum, band) => sum + band.height, 0) + GAP * (bands.length - 1);
	let top = (height - total) / 2;

	const shapes = bands.map(({ text, size, height: bandHeight, tracking }) => {
		// The capitals sit centered in the band. Letter spacing also follows the last
		// letter, so the text moves by half of it to stay centered.
		const baseline = top + bandHeight / 2 + (CAP_HEIGHT * size) / 2;
		const x = width / 2 + (tracking * size) / 2;
		const shape = `<rect y="${top}" width="${width}" height="${bandHeight}" fill="${BLUE}"/>
<text x="${x}" y="${baseline}" font-size="${size}" letter-spacing="${tracking * size}" text-anchor="middle" fill="${WHITE}">${escape(text)}</text>`;
		top += bandHeight + GAP;
		return shape;
	});

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Geist Mono">
<defs><linearGradient id="fade"><stop offset="0" stop-color="${WHITE}"/><stop offset="0.5" stop-color="${BLUE}"/><stop offset="1" stop-color="${WHITE}"/></linearGradient></defs>
<rect width="${width}" height="${height}" fill="url(#fade)"/>
${shapes.join("\n")}
</svg>`;

	const png = new Resvg(svg, {
		font: { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: "Geist Mono" },
	})
		.render()
		.asPng();
	return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};

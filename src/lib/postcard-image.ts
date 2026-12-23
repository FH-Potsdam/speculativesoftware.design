// ABOUTME: Turns RGBA pixels into a two-color dithered image for the printed postcards.
// ABOUTME: Draws every dot as a block of pixels so that it stays sharp in print.
import sharp from "sharp";
import { DOT_PIXELS } from "../data/postcard";
import { colors } from "../data/site";
import { bitmap } from "./bitmap";

const ink = Uint8Array.fromHex(colors.blue.slice(1));
const paper = Uint8Array.fromHex(colors.white.slice(1));

/** Every pixel becomes one dot. The width is in pixels. */
export async function ditheredPng(pixels: Uint8Array, width: number) {
	const mask = bitmap(new Uint8ClampedArray(pixels), width, "bayer");
	const height = mask.length / width;
	const dots = new Uint8Array(mask.length * 3);
	mask.forEach((dot, i) => dots.set(dot ? ink : paper, i * 3));

	const png = await sharp(dots, { raw: { width, height, channels: 3 } })
		.resize(width * DOT_PIXELS, height * DOT_PIXELS, { kernel: "nearest" })
		.png({ palette: true, colours: 2, dither: 0 })
		.toBuffer();
	return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
}

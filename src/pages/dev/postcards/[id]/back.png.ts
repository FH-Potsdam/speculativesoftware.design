// ABOUTME: Draws the landing page's gradient rows for the back of a postcard.
// ABOUTME: The project's folder name decides the pattern, so a reprint looks the same.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import sharp from "sharp";
import { DOT, DOT_PIXELS, GRADIENT, SHEET } from "../../../../data/postcard";
import { OPENING_BAND } from "../../../../scripts/future-gradients/config";
import {
	advanceRow,
	createGradient,
	setRandomSource,
	strengthAt,
} from "../../../../scripts/future-gradients/gradient";

export async function getStaticPaths() {
	if (!import.meta.env.DEV) return [];
	const projects = await getCollection("projects");
	return projects.map(({ id }) => ({ params: { id } }));
}

/** Random numbers from 0 to 1 that are always the same for a text (FNV-1a hash, mulberry32) */
function randomFrom(text: string) {
	let seed = 0x811c9dc5;
	for (const char of text) seed = Math.imul(seed ^ char.codePointAt(0)!, 0x01000193);
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
	};
}

export const GET: APIRoute<Record<string, never>, { id: string }> = async ({ params }) => {
	const resolution = DOT_PIXELS / DOT; // pixels per millimeter, the same as on the front
	const width = Math.round(SHEET.width * resolution);
	const rows = Math.ceil(GRADIENT.height / GRADIENT.row);
	const rowHeight = Math.round(GRADIENT.row * resolution);
	const pixels = new Uint8Array(width * rows * 3).fill(255);

	setRandomSource(randomFrom(params.id));
	for (let i = 0; i < rows; i++) {
		const row = createGradient(0, OPENING_BAND);
		advanceRow(row, GRADIENT.seconds);
		for (let x = 0; x < width; x++) {
			// Blue over white: only the red and green channels change
			const light = Math.round(255 * (1 - strengthAt(row, x / width, GRADIENT.scrolled)));
			const pixel = (i * width + x) * 3;
			pixels.fill(light, pixel, pixel + 2);
		}
	}
	setRandomSource(Math.random);

	const png = await sharp(pixels, { raw: { width, height: rows, channels: 3 } })
		.resize(width, rows * rowHeight, { fit: "fill", kernel: "nearest" })
		.extract({ left: 0, top: 0, width, height: Math.round(GRADIENT.height * resolution) })
		.png()
		.toBuffer();
	return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};

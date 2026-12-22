// ABOUTME: Generates a static two-color preview for projects with a local splash.
// ABOUTME: Uses the same Bayer mask as the full-resolution project header.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import sharp from "sharp";
import { colors, site } from "../../../data/site";
import { bitmap } from "../../../lib/bitmap";

export async function getStaticPaths() {
	const projects = await getCollection("projects");
	return projects.flatMap(({ id, data: { splashImage } }) => {
		if (typeof splashImage !== "object") return [];
		if (!("fsPath" in splashImage) || typeof splashImage.fsPath !== "string") {
			throw new Error(`Missing splash image path for ${id}`);
		}
		return [{ params: { id }, props: { path: splashImage.fsPath } }];
	});
}

export const GET: APIRoute<{ path: string }> = async ({ props }) => {
	const { width, height } = site.image;
	const pixels = await sharp(props.path)
		.autoOrient()
		.resize(width, height, { fit: "cover" })
		.flatten({ background: colors.white })
		.ensureAlpha()
		.raw()
		.toBuffer();

	const mask = bitmap(new Uint8ClampedArray(pixels), width, "bayer");
	const ink = Uint8Array.fromHex(colors.blue.slice(1));
	const paper = Uint8Array.fromHex(colors.white.slice(1));
	for (let i = 0; i < mask.length; i++) {
		pixels.set(mask[i] ? ink : paper, i * 4);
	}

	const png = await sharp(pixels, { raw: { width, height, channels: 4 } })
		.png({ palette: true, colours: 2 })
		.toBuffer();
	return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};

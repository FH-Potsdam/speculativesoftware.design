// ABOUTME: Dithers a project's splash image, or a gradient, for the front of its postcard.
// ABOUTME: Crops the image to the sheet, at the position set by splashPosition.
import type { APIRoute } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { DOT, FORMATS, sheet, type Format } from "../../../../../data/postcard";
import { colors } from "../../../../../data/site";
import { ditheredPng } from "../../../../../lib/postcard-image";
import { PEAKS } from "../../../../../scripts/project-header/config";

type Data = CollectionEntry<"projects">["data"];

export async function getStaticPaths() {
	if (!import.meta.env.DEV) return [];
	const projects = await getCollection("projects");
	return projects.flatMap(({ id, data }) =>
		FORMATS.map((format) => ({ params: { id, format }, props: { data, format } })),
	);
}

/** Size in dots */
interface Size {
	width: number;
	height: number;
}

const ink = Uint8Array.fromHex(colors.blue.slice(1));
const paper = Uint8Array.fromHex(colors.white.slice(1));

async function load(image: Data["splashImage"]) {
	if (!image) return;
	if (typeof image === "object") {
		if (!("fsPath" in image) || typeof image.fsPath !== "string") {
			throw new Error(`Missing file path for ${image.src}`);
		}
		return readFile(image.fsPath);
	}
	if (image.startsWith("/")) return readFile(`public${image}`);
	const response = await fetch(image);
	if (!response.ok) throw new Error(`${image}: ${response.status}`);
	return Buffer.from(await response.arrayBuffer());
}

/** Crops the image to the sheet. The position works like CSS object-position, in percent. */
async function splash(file: Buffer, [x, y]: readonly [number, number], { width, height }: Size) {
	const { autoOrient: size } = await sharp(file).metadata();
	const scale = Math.max(width / size.width, height / size.height);
	const w = Math.max(width, Math.round(size.width * scale));
	const h = Math.max(height, Math.round(size.height * scale));
	return sharp(file)
		.autoOrient()
		.resize(w, h, { fit: "fill" })
		.extract({
			left: Math.round(((w - width) * x) / 100),
			top: Math.round(((h - height) * y) / 100),
			width,
			height,
		})
		.flatten({ background: colors.white })
		.toColourspace("srgb")
		.ensureAlpha()
		.raw()
		.toBuffer();
}

/** The gradient of project headers without an image */
function gradient({ width, height }: Size) {
	const pixels = Buffer.alloc(width * height * 4, 255);
	for (let i = 0; i < width * height; i++) {
		const x = (i % width) / width;
		const row = Math.floor(i / width);
		const peak = PEAKS[Math.floor((row / height) * PEAKS.length)]!;
		const blue = x < peak ? x / peak : (1 - x) / (1 - peak);
		pixels.set(
			paper.map((value, c) => value + (ink[c]! - value) * blue),
			i * 4,
		);
	}
	return pixels;
}

export const GET: APIRoute<{ data: Data; format: Format }> = async ({
	props: { data, format },
}) => {
	const { width, height } = sheet(format);
	const size = { width: Math.round(width / DOT), height: Math.round(height / DOT) };
	const file = await load(data.splashImage);
	const pixels = file ? await splash(file, data.splashPosition, size) : gradient(size);
	return ditheredPng(pixels, size.width);
};

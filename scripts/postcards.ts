// ABOUTME: Prints the project postcards to PDF, in RGB for proofs and in CMYK for printing.
// ABOUTME: Usage: pnpm postcards [--portrait] [slug ...]; without a slug it prints all of them.
import { dev } from "astro";
import { mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import {
	decodePDFRawStream,
	PDFDict,
	PDFDocument,
	PDFHexString,
	PDFName,
	PDFRawStream,
} from "pdf-lib";
import { chromium } from "playwright-core";
import { BLEED, INK, sheet } from "../src/data/postcard.ts";
import { colors } from "../src/data/site.ts";

const OUTPUT = "postcards";
const MM = 72 / 25.4; // points per millimeter
const name = PDFName.of;
const rgb = (hex: string) => [...Uint8Array.fromHex(hex.slice(1))];
const blue = rgb(colors.blue);
const white = rgb(colors.white);

/** Whether an RGB color (0 to 255) is the ink. Anything but blue and white is an error. */
function isInk(color: number[]) {
	const is = (other: number[]) => other.every((value, i) => Math.abs(value - color[i]!) <= 1);
	if (is(blue)) return true;
	if (is(white)) return false;
	throw new Error(`The card contains rgb(${color.join(", ")}), but only blue and white can print.`);
}

/** Replaces the RGB color operators of a content stream */
function convertContent(content: string) {
	// Chrome sets black before it draws an image, which does not use it
	const used = content.replace(/0 0 0 RG 0 0 0 rg(\s+\/\w+ gs\s+\/\w+ Do\b)/g, "$1");
	const converted = used.replace(
		/(?<![\w.])([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+(rg|RG)(?!\w)/g,
		(_, r, g, b, operator) => {
			const ink = isInk([r, g, b].map((value) => Number(value) * 255)) ? INK : [0, 0, 0, 0];
			return `${ink.join(" ")} ${operator === "rg" ? "k" : "K"}`;
		},
	);
	const other = converted.match(/(?<![\w.\/])(rg|RG|g|G|cs|CS|sc|SC|scn|SCN|sh)(?=\s|$)/);
	if (other) throw new Error(`Unexpected color operator "${other[0]}" in the PDF.`);
	return converted;
}

/** How much ink an image pixel needs, from 0 (white) to 255 (blue). Fails for other colors. */
function inkLevel(r: number, g: number, b: number) {
	const level = Math.round((255 * (white[0]! - r)) / (white[0]! - blue[0]!));
	const matches = [r, g, b].every((value, i) => {
		const shade = white[i]! + ((blue[i]! - white[i]!) * level) / 255;
		return Math.abs(value - shade) <= 1;
	});
	if (matches) return level;
	throw new Error(`An image contains rgb(${r}, ${g}, ${b}), which is not a shade of blue.`);
}

/** Turns an RGB image in shades of blue into one with a CMYK palette, from white to full ink */
function convertImage(pdf: PDFDocument, image: PDFRawStream) {
	const { dict } = image;
	const width = Number(dict.get(name("Width")));
	const height = Number(dict.get(name("Height")));
	const pixels = decodePDFRawStream(image).decode();
	if (dict.has(name("SMask")) || pixels.length !== width * height * 3) {
		throw new Error("Unexpected image format in the PDF.");
	}
	const levels = new Uint8Array(width * height);
	for (let i = 0; i < levels.length; i++) {
		levels[i] = inkLevel(pixels[i * 3]!, pixels[i * 3 + 1]!, pixels[i * 3 + 2]!);
	}
	// Dithered images need only one bit per pixel
	const dithered = levels.every((level) => level === 0 || level === 255);
	const steps = dithered ? 1 : 255;
	const palette = Uint8Array.from({ length: (steps + 1) * 4 }, (_, i) =>
		Math.round((255 * INK[i % 4]! * Math.floor(i / 4)) / steps),
	);
	return pdf.context.flateStream(dithered ? packBits(levels, width) : levels, {
		Type: "XObject",
		Subtype: "Image",
		Width: width,
		Height: height,
		BitsPerComponent: dithered ? 1 : 8,
		ColorSpace: ["Indexed", "DeviceCMYK", steps, PDFHexString.of(palette.toHex())],
	});
}

/** Stores eight pixels per byte; every line starts with a new byte */
function packBits(levels: Uint8Array, width: number) {
	const stride = Math.ceil(width / 8);
	const bits = new Uint8Array(stride * (levels.length / width));
	levels.forEach((level, i) => {
		const x = i % width;
		if (level) bits[Math.floor(i / width) * stride + (x >> 3)]! |= 128 >> (x & 7);
	});
	return bits;
}

/** Rewrites every color in the document to CMYK, and fails if any RGB is left */
function convertToCmyk(pdf: PDFDocument) {
	const { context } = pdf;
	const pages = new Set(pdf.getPages().map((page) => page.node.get(name("Contents"))));
	for (const [ref, object] of context.enumerateIndirectObjects()) {
		if (!(object instanceof PDFRawStream)) continue;
		const subtype = object.dict.get(name("Subtype"));
		if (subtype === name("Image")) {
			context.assign(ref, convertImage(pdf, object));
		} else if (subtype === name("Form") || pages.has(ref)) {
			const content = Buffer.from(decodePDFRawStream(object).decode()).toString("latin1");
			const stream = context.flateStream(Buffer.from(convertContent(content), "latin1"));
			for (const [key, value] of object.dict.entries()) {
				if (!stream.dict.has(key)) stream.dict.set(key, value);
			}
			context.assign(ref, stream);
		}
	}
	for (const [, object] of context.enumerateIndirectObjects()) {
		if (object instanceof PDFDict && object.get(name("Subtype")) === name("Type3")) {
			// Chrome embeds the fonts as outlines. "d1" marks glyphs that take the color of the text.
			for (const [glyph, ref] of object.lookup(name("CharProcs"), PDFDict).entries()) {
				const outline = decodePDFRawStream(context.lookup(ref) as PDFRawStream).decode();
				if (!/^[-\d.\s]+d1\b/.test(Buffer.from(outline).toString("latin1"))) {
					throw new Error(`The glyph ${glyph} has its own color.`);
				}
			}
		}
		const text = object instanceof PDFRawStream ? object.dict.toString() : object.toString();
		const other = text.match(/\/(DeviceRGB|CalRGB|ICCBased|ShadingType)\b/);
		if (other) throw new Error(`Cannot convert ${other[0]} in the PDF to CMYK.`);
	}
}

async function finish(source: Uint8Array, title: string, cmyk: boolean) {
	const pdf = await PDFDocument.load(source);
	pdf.setTitle(title);
	if (pdf.getPageCount() !== 2) throw new Error(`Expected 2 pages, got ${pdf.getPageCount()}.`);
	for (const page of pdf.getPages()) {
		// Chrome rounds the page up to whole pixels. PDF coordinates start at the bottom.
		const [width, height] = [size.width * MM, size.height * MM];
		const bottom = page.getHeight() - height;
		const bleed = BLEED * MM;
		page.setMediaBox(0, bottom, width, height);
		page.setCropBox(0, bottom, width, height);
		page.setBleedBox(0, bottom, width, height);
		page.setTrimBox(bleed, bottom + bleed, width - 2 * bleed, height - 2 * bleed);
	}
	if (cmyk) convertToCmyk(pdf);
	return pdf.save({ useObjectStreams: false });
}

const { values: options, positionals: requested } = parseArgs({
	options: { portrait: { type: "boolean", default: false } },
	allowPositionals: true,
});
const format = options.portrait ? "portrait" : "landscape";
const size = sheet(format);
const server = await dev({ devToolbar: { enabled: false }, logLevel: "warn" });
const browser = await chromium.launch({ channel: "chrome" });
try {
	const base = `http://localhost:${server.address.port}/dev/postcards/`;
	const page = await browser.newPage();
	const open = async (url: string) => {
		const response = await page.goto(url, { waitUntil: "load" });
		if (!response?.ok()) throw new Error(`${url} answered ${response?.status()}.`);
	};
	await open(base);
	const cards = await page.locator("[data-postcard]").evaluateAll((items) =>
		items.map((item) => ({
			id: item.getAttribute("data-postcard")!,
			missing: item.getAttribute("data-missing"),
		})),
	);
	const unknown = requested.filter((id) => !cards.some((card) => card.id === id));
	if (unknown.length) throw new Error(`No such project: ${unknown.join(", ")}`);

	await mkdir(OUTPUT, { recursive: true });
	for (const { id, missing } of cards) {
		if (requested.length && !requested.includes(id)) continue;
		if (missing) {
			console.log(`- ${id}: skipped, no ${missing} yet`);
			continue;
		}
		try {
			await open(`${base}${id}/${format}/`);
			const main = page.locator("main[data-ready]");
			const tooLong = await main.getAttribute("data-ready");
			if (tooLong) throw new Error(`The text does not fit (${tooLong}).`);
			const broken = await page
				.locator("img")
				.evaluateAll((images) =>
					images.some(
						(image) => image.checkVisibility() && !(image as HTMLImageElement).naturalWidth,
					),
				);
			if (broken) throw new Error("The front image did not load.");

			const source = await page.pdf({
				width: `${size.width}mm`,
				height: `${size.height}mm`,
				printBackground: true,
			});
			const title = await page.title();
			const file = `${OUTPUT}/${id}${options.portrait ? "-portrait" : ""}`;
			const proof = await finish(source, title, false);
			const print = await finish(source, title, true);
			await writeFile(`${file}-rgb.pdf`, proof);
			await writeFile(`${file}-cmyk.pdf`, print);
			console.log(`✓ ${id}`);
		} catch (error) {
			console.error(`✗ ${id}: ${error instanceof Error ? error.message : error}`);
			process.exitCode = 1;
		}
	}
} finally {
	await browser.close();
	await server.stop();
}

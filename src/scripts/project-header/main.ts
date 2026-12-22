// ABOUTME: Displays the project splash or a gradient as a two-color Bayer bitmap.
// ABOUTME: Switches resolution in short bursts while the header is in view.
import { bitmap } from "../../lib/bitmap";
import { between, pick } from "../future-gradients/random";
import { BURSTS, CUT_DURATION, INTERVAL, PEAKS } from "./config";

const canvas = document.querySelector<HTMLCanvasElement>("[data-project-image]")!;
const context = canvas.getContext("2d", { willReadFrequently: true })!;
const image = canvas.parentElement!.querySelector("img");
const colors = getComputedStyle(document.documentElement);
const paper = colors.getPropertyValue("--white");
const ink = colors.getPropertyValue("--blue");
const frames = new Map<number, ImageData>();

function drawGradient(width: number, height: number) {
	const row = height / PEAKS.length;
	PEAKS.forEach((peak, i) => {
		const gradient = context.createLinearGradient(0, 0, width, 0);
		gradient.addColorStop(0, paper);
		gradient.addColorStop(peak, ink);
		gradient.addColorStop(1, paper);
		context.fillStyle = gradient;
		context.fillRect(0, Math.round(i * row), width, Math.ceil(row));
	});
}

function sample(width: number, height: number) {
	if (image?.naturalWidth) {
		const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
		const w = image.naturalWidth * scale;
		const h = image.naturalHeight * scale;
		context.fillStyle = paper;
		context.fillRect(0, 0, width, height);
		context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
	} else {
		drawGradient(width, height);
	}

	const frame = context.getImageData(0, 0, width, height);
	const mask = bitmap(frame.data, width, "bayer");
	for (let i = 0; i < mask.length; i++) frame.data[i * 4 + 3] = mask[i]! * 255;
	return frame;
}

function show(size: number) {
	canvas.width = Math.max(1, Math.round(canvas.clientWidth / size));
	canvas.height = Math.max(1, Math.round(canvas.clientHeight / size));
	let frame = frames.get(size);
	if (!frame) {
		frame = sample(canvas.width, canvas.height);
		frames.set(size, frame);
	}
	context.putImageData(frame, 0, 0);
	context.globalCompositeOperation = "source-in";
	context.fillStyle = ink;
	context.fillRect(0, 0, canvas.width, canvas.height);
	canvas.style.backgroundColor = paper;
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let visible = false;
let timer: number;

function cut(steps: readonly number[]) {
	const [size, ...remaining] = steps;
	if (!size) {
		reset();
		return;
	}
	show(size);
	timer = window.setTimeout(() => cut(remaining), between(CUT_DURATION));
}

function reset() {
	clearTimeout(timer);
	show(1);
	if (visible && !document.hidden && !reduced.matches) {
		timer = window.setTimeout(() => cut(pick(BURSTS)), between(INTERVAL));
	}
}

function refresh() {
	frames.clear();
	reset();
}

new IntersectionObserver(([entry]) => {
	visible = entry!.isIntersecting;
	reset();
}).observe(canvas);
new ResizeObserver(refresh).observe(canvas);
image?.addEventListener("load", refresh);
document.addEventListener("visibilitychange", reset);
reduced.addEventListener("change", reset);

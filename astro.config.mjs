// @ts-check
import { defineConfig, fontProviders } from "astro/config";

// https://astro.build/config
export default defineConfig({
	site: "https://speculativesoftware.design/",
	base: "/",
	fonts: [
		{
			provider: fontProviders.local(),
			name: "BDO Grotesk",
			cssVariable: "--font-display",
			fallbacks: ["Arial", "sans-serif"],
			options: {
				variants: [
					{
						src: ["./src/assets/fonts/BDOGrotesk-DemiBold.woff2"],
						weight: 600,
						style: "normal",
					},
				],
			},
		},
		{
			// Titles in the text rows (the banners)
			provider: fontProviders.local(),
			name: "BBH Bartle",
			cssVariable: "--font-title",
			fallbacks: ["Arial Black", "sans-serif"],
			options: {
				variants: [
					{
						src: ["./src/assets/fonts/BBHBartle-Regular.woff2"],
						weight: 400,
						style: "normal",
					},
				],
			},
		},
	],
});

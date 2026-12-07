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
	],
});

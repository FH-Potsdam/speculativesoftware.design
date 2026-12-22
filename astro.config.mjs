// @ts-check
import { defineConfig, envField, fontProviders } from "astro/config";

// https://astro.build/config
export default defineConfig({
	site: "https://speculativesoftware.design/",
	env: {
		schema: {
			// Build with STAGING=true to keep search engines from indexing the site
			STAGING: envField.boolean({ context: "server", access: "public", default: false }),
			PREVIEW_URL: envField.string({
				context: "server",
				access: "public",
				optional: true,
				url: true,
			}),
		},
	},
	// The page is small: with its styles inside, it can be painted right away
	build: { inlineStylesheets: "always" },
	fonts: [
		{
			provider: fontProviders.local(),
			name: "Mona Sans",
			cssVariable: "--font-display",
			fallbacks: ["Arial", "sans-serif"],
			options: {
				variants: [
					{
						src: ["./src/assets/fonts/mona-sans-semibold.woff2"],
						weight: 600,
						style: "normal",
					},
				],
			},
		},
		{
			provider: fontProviders.local(),
			name: "Monaspace Argon",
			cssVariable: "--font-mono",
			fallbacks: ["monospace"],
			options: {
				variants: [
					{
						src: ["./src/assets/fonts/monaspace-argon-variable.woff2"],
						weight: "200 800",
						style: "normal",
					},
				],
			},
		},
	],
});

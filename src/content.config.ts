import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// One Markdown file per exhibiting student. The file name is the URL slug:
// src/content/participants/jane-doe.md → /participants/jane-doe/
// Texts that are left out are shown as placeholder text for now.
const participants = defineCollection({
	loader: glob({ pattern: "*.md", base: "./src/content/participants" }),
	schema: ({ image }) =>
		z.object({
			name: z.string(),
			about: z.string().optional(),
			artifactTitle: z.string().default("Research Artifact Title"),
			artifactDescription: z.string().optional(),
			// Shown in blue and white on the participant page; defaults to the switchboard photo
			image: image().optional(),
		}),
});

export const collections = { participants };

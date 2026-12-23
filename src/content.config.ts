// ABOUTME: Collects exhibition projects from Markdown files.
// ABOUTME: Validates project links, authorship and sharing metadata.

import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const optionalUrl = z.httpUrl().or(z.literal("")).optional();

const projects = defineCollection({
	loader: glob({ base: "./src/content/projects", pattern: "*/index.md" }),
	schema: ({ image }) =>
		z.object({
			author: z.string().trim().min(1),
			url: optionalUrl,
			projectUrl: optionalUrl,
			title: z.string().trim().optional(),
			keywords: z.array(z.string().trim().min(1)).default([]),
			splashImage: z
				.union([z.literal(""), z.httpUrl(), z.string().startsWith("/"), image()])
				.optional(),
			// Which part of the splash image the postcard shows, in percent from the left and top
			splashPosition: z
				.tuple([z.number().min(0).max(100), z.number().min(0).max(100)])
				.default([50, 50]),
			description: z.string().trim().optional(),
		}),
});

export const collections = { projects };

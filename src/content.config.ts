// ABOUTME: Collects exhibition projects from Markdown files.
// ABOUTME: Validates project links, authorship and sharing metadata.

import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const optionalUrl = z.httpUrl().or(z.literal("")).optional();

const projects = defineCollection({
	loader: glob({ base: "./src/content/projects", pattern: "*.md" }),
	schema: z.object({
		author: z.string().trim().min(1),
		url: optionalUrl,
		projectUrl: optionalUrl,
		title: z.string().trim().optional(),
		keywords: z.array(z.string().trim().min(1)).default([]),
		splashImage: z.string().trim().optional(),
		description: z.string().trim().optional(),
	}),
});

export const collections = { projects };

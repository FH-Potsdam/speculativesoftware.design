// ABOUTME: Collects exhibition projects from Markdown files.
// ABOUTME: Validates the author, title, keywords and splash image path.

import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const projects = defineCollection({
	loader: glob({ base: "./src/content/projects", pattern: "*.md" }),
	schema: z.object({
		author: z.string().trim().min(1),
		title: z.string().trim().optional(),
		keywords: z.array(z.string().trim().min(1)).default([]),
		splashImage: z.string().trim().optional(),
	}),
});

export const collections = { projects };

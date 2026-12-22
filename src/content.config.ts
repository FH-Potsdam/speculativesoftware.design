// ABOUTME: Collects exhibition projects from Markdown files.
// ABOUTME: Each project supplies the participant name and an optional title.

import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const projects = defineCollection({
	loader: glob({ base: "./src/content/projects", pattern: "*.md" }),
	schema: z.object({
		participant: z.string().trim().min(1),
		title: z.string().trim().optional(),
	}),
});

export const collections = { projects };

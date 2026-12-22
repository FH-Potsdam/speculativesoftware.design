// Texts in src/data/site.ts may contain links written as in Markdown:
// "The [Design Department](https://…) of …". Nothing else is interpreted.

/** A piece of a text: plain text, or a link */
export type TextPart = string | { text: string; href: string };

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Splits a text into its plain pieces and its links */
export function parseLinks(source: string): TextPart[] {
	const parts: TextPart[] = [];
	let last = 0;
	for (const match of source.matchAll(LINK)) {
		if (match.index > last) parts.push(source.slice(last, match.index));
		parts.push({ text: match[1]!, href: match[2]! });
		last = match.index + match[0].length;
	}
	if (last < source.length) parts.push(source.slice(last));
	return parts;
}

/** The text without link syntax, for places that only take plain text */
export function plainText(source: string): string {
	return source.replace(LINK, "$1");
}

/** Shorten preview text at a word boundary, counting the ellipsis in the limit. */
export function excerpt(text: string, limit: number): string {
	const chars = Array.from(text);
	if (chars.length <= limit) return text;

	const start = chars.slice(0, limit);
	const space = start.lastIndexOf(" ");
	return (
		start
			.slice(0, space > 0 ? space : limit - 1)
			.join("")
			.trimEnd() + "…"
	);
}

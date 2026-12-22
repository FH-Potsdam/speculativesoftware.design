// ABOUTME: Extracts a plain-text summary from rendered project Markdown.
// ABOUTME: Skips headings and paragraphs without text, including standalone images.
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";

function textContent(node: DefaultTreeAdapterTypes.ChildNode): string {
	if ("value" in node) return node.value;
	if (node.nodeName === "br") return " ";
	return "childNodes" in node ? node.childNodes.map(textContent).join("") : "";
}

export function firstParagraph(html = ""): string | undefined {
	for (const node of parseFragment(html).childNodes) {
		if (node.nodeName !== "p") continue;
		const text = textContent(node).replace(/\s+/g, " ").trim();
		if (text) return text;
	}
}

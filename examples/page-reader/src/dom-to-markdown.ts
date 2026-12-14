/**
 * Zero-dependency live DOM to structured Markdown serializer.
 *
 * Designed for WebMCP page-reader agents: converts visible HTML subtrees into
 * clean GitHub-Flavored Markdown while reading live form values, active tab
 * state, and ARIA metadata, and omitting hidden or `[data-webmcp-ignore]` nodes.
 */

export interface PageSectionSummary {
  id: string;
  level: number;
  title: string;
  charCount: number;
}

export interface PageSectionResult {
  id: string;
  level: number;
  title: string;
  markdown: string;
}

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE",
  "SVG",
  "CANVAS",
  "IFRAME",
  "HEAD",
  "META",
  "LINK",
]);

const HEADING_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);

const BLOCK_TAGS = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "DETAILS",
  "DIALOG",
  "DIV",
  "DL",
  "FIELDSET",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "FORM",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "LI",
  "MAIN",
  "NAV",
  "OL",
  "P",
  "PRE",
  "SECTION",
  "SUMMARY",
  "TABLE",
  "UL",
]);

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function isText(node: Node): node is Text {
  return node.nodeType === 3;
}

export function isHiddenElement(el: Element): boolean {
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.hasAttribute("hidden")) return true;
  if (el.hasAttribute("data-webmcp-ignore")) return true;
  if (el.getAttribute("aria-hidden") === "true") return true;

  const htmlEl = el as HTMLElement;
  if (htmlEl.style?.display === "none" || htmlEl.style?.visibility === "hidden") {
    return true;
  }

  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    // Only call getComputedStyle when connected to a document to avoid noise on detached trees.
    if (el.isConnected) {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return true;
      }
    }
  }

  return false;
}

function normalizeInlineWhitespace(text: string): string {
  return text.replace(/\s+/g, " ");
}

function escapeTableCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n+/g, " ").trim();
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "section";
}

function getControlLabel(el: HTMLElement): string {
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  const id = el.getAttribute("id");
  if (id && el.ownerDocument) {
    const label = el.ownerDocument.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (label && !isHiddenElement(label)) {
      const text = normalizeInlineWhitespace(label.textContent ?? "").trim();
      if (text) return text;
    }
  }

  const wrappingLabel = el.closest("label");
  if (wrappingLabel && !isHiddenElement(wrappingLabel)) {
    const clone = wrappingLabel.cloneNode(true) as HTMLElement;
    for (const ctrl of clone.querySelectorAll("input, select, textarea, button")) {
      ctrl.remove();
    }
    const text = normalizeInlineWhitespace(clone.textContent ?? "").trim();
    if (text) return text;
  }

  return el.getAttribute("name")?.trim() ?? el.getAttribute("placeholder")?.trim() ?? "";
}

function serializeFormControl(el: Element): string {
  const tag = el.tagName;

  if (tag === "INPUT") {
    const input = el as HTMLInputElement;
    const type = (input.type || "text").toLowerCase();
    if (type === "hidden") return "";
    if (type === "submit" || type === "button" || type === "reset") {
      const label = input.value || input.getAttribute("aria-label") || "";
      return label ? `[Button: ${label}]` : "";
    }
    if (type === "checkbox" || type === "radio") {
      const mark = input.checked ? "[x]" : "[ ]";
      const label = input.getAttribute("aria-label")?.trim();
      return label ? `${mark} ${label}` : mark;
    }
    const val = input.value.trim();
    const displayVal = type === "password" ? (val ? "••••" : "(empty)") : val || "(empty)";
    return `\`${displayVal}\``;
  }

  if (tag === "TEXTAREA") {
    const ta = el as HTMLTextAreaElement;
    const val = ta.value.trim();
    if (!val) return "`(empty)`";
    if (val.includes("\n")) {
      return `\n\n> ${val.split("\n").join("\n> ")}\n\n`;
    }
    return `\`${val}\``;
  }

  if (tag === "SELECT") {
    const select = el as HTMLSelectElement;
    const selected = Array.from(select.selectedOptions)
      .map((opt) => normalizeInlineWhitespace(opt.textContent ?? opt.value).trim())
      .filter(Boolean);
    const display = selected.length > 0 ? selected.join(", ") : select.value || "(none)";
    return `\`${display}\``;
  }

  if (tag === "METER" || tag === "PROGRESS") {
    const max = el.getAttribute("max") ?? "100";
    const value = (el as HTMLProgressElement).value ?? el.getAttribute("value") ?? "0";
    const label = getControlLabel(el as HTMLElement);
    return label ? `${label}: \`${value}/${max}\`` : `\`${value}/${max}\``;
  }

  return "";
}

function serializeInlineChildren(el: Element): string {
  const parts: string[] = [];
  for (const child of Array.from(el.childNodes)) {
    parts.push(serializeInlineNode(child));
  }
  return parts.join("");
}

function serializeInlineNode(node: Node): string {
  if (isText(node)) {
    return normalizeInlineWhitespace(node.nodeValue ?? "");
  }
  if (!isElement(node)) return "";
  if (isHiddenElement(node)) return "";

  const tag = node.tagName;

  if (tag === "BR") return "\n";
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "METER" || tag === "PROGRESS") {
    return serializeFormControl(node);
  }

  if (tag === "CODE") {
    const text = (node.textContent ?? "").trim();
    return text ? `\`${text.replace(/`/g, "\\`")}\`` : "";
  }

  if (tag === "STRONG" || tag === "B") {
    const inner = serializeInlineChildren(node).trim();
    return inner ? `**${inner}**` : "";
  }

  if (tag === "EM" || tag === "I") {
    const inner = serializeInlineChildren(node).trim();
    return inner ? `*${inner}*` : "";
  }

  if (tag === "DEL" || tag === "S") {
    const inner = serializeInlineChildren(node).trim();
    return inner ? `~~${inner}~~` : "";
  }

  if (tag === "A") {
    const inner = serializeInlineChildren(node).trim();
    const href = node.getAttribute("href")?.trim();
    if (!inner) {
      const aria = node.getAttribute("aria-label")?.trim();
      return aria && href && !href.startsWith("#") && !href.startsWith("javascript:")
        ? `[${aria}](${href})`
        : aria ?? "";
    }
    if (!href || href.startsWith("#") || href.startsWith("javascript:")) {
      return inner;
    }
    return `[${inner}](${href})`;
  }

  if (tag === "ABBR") {
    const inner = serializeInlineChildren(node).trim();
    const title = node.getAttribute("title")?.trim();
    return title && inner ? `${inner} (${title})` : inner;
  }

  if (tag === "BUTTON") {
    const role = node.getAttribute("role");
    const inner = serializeInlineChildren(node).trim() || node.getAttribute("aria-label")?.trim() || "";
    if (!inner) return "";
    if (role === "tab") {
      const selected = node.getAttribute("aria-selected") === "true";
      return selected ? `**[${inner} (active)]**` : inner;
    }
    const pressed = node.getAttribute("aria-pressed");
    if (pressed === "true" || pressed === "false") {
      return `${inner} (${pressed === "true" ? "on" : "off"})`;
    }
    return inner;
  }

  if (tag === "LABEL") {
    // If the label wraps a form control, render text + control cleanly.
    const inner = serializeInlineChildren(node).trim();
    if (!inner) return "";
    const forId = node.getAttribute("for");
    const hasChildControl = Boolean(node.querySelector("input, select, textarea"));
    if (forId && !hasChildControl) {
      return `**${inner}:** `;
    }
    return inner;
  }

  const inner = serializeInlineChildren(node);
  const state = node.getAttribute("data-state")?.trim();
  const ariaLabel = node.getAttribute("aria-label")?.trim();

  if (!inner.trim() && ariaLabel) {
    return state ? `${ariaLabel} [${state}]` : ariaLabel;
  }
  if (state && inner.trim()) {
    return `${inner.trim()} [${state}]`;
  }
  return inner;
}

function serializeTable(table: Element): string {
  const lines: string[] = [];

  const caption = table.querySelector(":scope > caption");
  if (caption && !isHiddenElement(caption)) {
    const capText = normalizeInlineWhitespace(caption.textContent ?? "").trim();
    if (capText) {
      lines.push(`*${capText}*`, "");
    }
  }

  const rows: Element[] = [];
  const collectRows = (parent: Element) => {
    for (const child of Array.from(parent.children)) {
      if (isHiddenElement(child)) continue;
      if (child.tagName === "TR") {
        rows.push(child);
      } else if (child.tagName === "THEAD" || child.tagName === "TBODY" || child.tagName === "TFOOT") {
        collectRows(child);
      }
    }
  };
  collectRows(table);

  if (rows.length === 0) return lines.join("\n");

  const matrix: string[][] = [];
  for (const row of rows) {
    const cells = Array.from(row.children)
      .filter((c) => (c.tagName === "TH" || c.tagName === "TD") && !isHiddenElement(c))
      .map((cell) => escapeTableCell(serializeInlineChildren(cell)));
    if (cells.length > 0) {
      matrix.push(cells);
    }
  }

  if (matrix.length === 0) return lines.join("\n");

  const colCount = Math.max(...matrix.map((r) => r.length));
  const padRow = (r: string[]) => {
    const padded = r.slice();
    while (padded.length < colCount) padded.push("");
    return `| ${padded.join(" | ")} |`;
  };

  lines.push(padRow(matrix[0]!));
  lines.push(`| ${Array(colCount).fill("---").join(" | ")} |`);
  for (let i = 1; i < matrix.length; i++) {
    lines.push(padRow(matrix[i]!));
  }

  return lines.join("\n");
}

function serializeList(list: Element, depth: number): string {
  const ordered = list.tagName === "OL";
  const items = Array.from(list.children).filter(
    (child) => child.tagName === "LI" && !isHiddenElement(child),
  );
  const indent = "  ".repeat(depth);
  const lines: string[] = [];

  items.forEach((li, index) => {
    const marker = ordered ? `${index + 1}. ` : "- ";
    const inlineParts: string[] = [];
    const nestedBlocks: string[] = [];

    for (const child of Array.from(li.childNodes)) {
      if (isElement(child) && (child.tagName === "UL" || child.tagName === "OL")) {
        if (!isHiddenElement(child)) {
          nestedBlocks.push(serializeList(child, depth + 1));
        }
      } else if (isElement(child) && BLOCK_TAGS.has(child.tagName)) {
        if (!isHiddenElement(child)) {
          const text = serializeBlock(child, depth + 1).trim();
          if (text) inlineParts.push(text);
        }
      } else {
        inlineParts.push(serializeInlineNode(child));
      }
    }

    const head = inlineParts.join(" ").replace(/[ \t]+/g, " ").trim();
    if (head) {
      lines.push(`${indent}${marker}${head}`);
    }
    for (const nested of nestedBlocks) {
      if (nested) lines.push(nested);
    }
  });

  return lines.join("\n");
}

function serializeDefinitionList(dl: Element): string {
  const lines: string[] = [];
  let currentTerm: string | null = null;

  for (const child of Array.from(dl.children)) {
    if (isHiddenElement(child)) continue;

    // Support <div> wrappers inside <dl> (valid HTML5 pattern)
    if (child.tagName === "DIV") {
      const nested = serializeDefinitionList(child);
      if (nested) lines.push(nested);
      continue;
    }

    if (child.tagName === "DT") {
      currentTerm = serializeInlineChildren(child).trim();
    } else if (child.tagName === "DD") {
      const desc = serializeInlineChildren(child).trim();
      if (currentTerm) {
        lines.push(`- **${currentTerm}**: ${desc}`);
        currentTerm = null;
      } else if (desc) {
        lines.push(`- ${desc}`);
      }
    }
  }

  if (currentTerm) {
    lines.push(`- **${currentTerm}**`);
  }

  return lines.join("\n");
}

function serializeBlock(el: Element, listDepth = 0): string {
  if (isHiddenElement(el)) return "";

  const tag = el.tagName;

  if (HEADING_TAGS.has(tag)) {
    const level = Number(tag.slice(1));
    const text = serializeInlineChildren(el).trim();
    if (!text) return "";
    return `${"#".repeat(level)} ${text}`;
  }

  if (tag === "HR") {
    return "---";
  }

  if (tag === "PRE") {
    const codeEl = el.querySelector("code");
    const langClass = codeEl?.className.match(/language-([a-z0-9_-]+)/i)?.[1] ?? "";
    const raw = (codeEl ?? el).textContent ?? "";
    return `\`\`\`${langClass}\n${raw.replace(/\n$/, "")}\n\`\`\``;
  }

  if (tag === "BLOCKQUOTE") {
    const inner = serializeChildren(el, listDepth).trim();
    if (!inner) return "";
    return inner
      .split("\n")
      .map((line) => (line.trim() ? `> ${line}` : ">"))
      .join("\n");
  }

  if (tag === "TABLE") {
    return serializeTable(el);
  }

  if (tag === "UL" || tag === "OL") {
    return serializeList(el, listDepth);
  }

  if (tag === "DL") {
    return serializeDefinitionList(el);
  }

  if (tag === "DETAILS") {
    const isOpen = el.hasAttribute("open");
    const summaryEl = el.querySelector(":scope > summary");
    const summaryText = summaryEl ? serializeInlineChildren(summaryEl).trim() : "Details";
    if (!isOpen) {
      return `**${summaryText}** [collapsed]`;
    }
    const bodyParts: string[] = [`**${summaryText}** [expanded]`];
    for (const child of Array.from(el.childNodes)) {
      if (child === summaryEl) continue;
      if (isElement(child)) {
        const chunk = serializeBlock(child, listDepth).trim();
        if (chunk) bodyParts.push(chunk);
      } else if (isText(child)) {
        const txt = normalizeInlineWhitespace(child.nodeValue ?? "").trim();
        if (txt) bodyParts.push(txt);
      }
    }
    return bodyParts.join("\n\n");
  }

  if (tag === "P") {
    return serializeInlineChildren(el).trim();
  }

  if (el.getAttribute("role") === "tablist") {
    const tabs = Array.from(el.querySelectorAll('[role="tab"]'))
      .filter((t) => !isHiddenElement(t))
      .map((t) => {
        const label = normalizeInlineWhitespace(t.textContent ?? "").trim();
        const selected = t.getAttribute("aria-selected") === "true";
        return selected ? `**[${label}]**` : label;
      })
      .filter(Boolean);
    return tabs.length > 0 ? `Tabs: ${tabs.join(" | ")}` : "";
  }

  if (tag === "FORM") {
    return serializeChildren(el, listDepth);
  }

  return serializeChildren(el, listDepth);
}

function serializeChildren(el: Element, listDepth = 0): string {
  const blocks: string[] = [];
  let inlineBuffer = "";

  const flushInline = () => {
    const trimmed = inlineBuffer.replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
    if (trimmed) {
      blocks.push(trimmed);
    }
    inlineBuffer = "";
  };

  for (const child of Array.from(el.childNodes)) {
    if (isText(child)) {
      inlineBuffer += normalizeInlineWhitespace(child.nodeValue ?? "");
      continue;
    }

    if (!isElement(child) || isHiddenElement(child)) {
      continue;
    }

    if (BLOCK_TAGS.has(child.tagName) || child.getAttribute("role") === "tablist") {
      flushInline();
      const block = serializeBlock(child, listDepth).trim();
      if (block) {
        blocks.push(block);
      }
    } else {
      inlineBuffer += serializeInlineNode(child);
    }
  }

  flushInline();
  return blocks.join("\n\n");
}

function cleanMarkdown(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Convert a live DOM element subtree into clean, structured Markdown.
 */
export function domToMarkdown(root: Element): string {
  return cleanMarkdown(serializeChildren(root));
}

interface ParsedSection {
  id: string;
  level: number;
  title: string;
  markdown: string;
}

function extractSectionsFromMarkdown(root: Element, fullMarkdown: string): ParsedSection[] {
  // Collect visible heading elements in DOM order so we preserve explicit `id` attributes.
  const domHeadings = Array.from(root.querySelectorAll("h1, h2, h3, h4, h5, h6")).filter(
    (h) => !isHiddenElement(h) && !hasHiddenAncestor(h, root),
  );

  const lines = fullMarkdown.split("\n");
  const headingMatches: Array<{ lineIndex: number; level: number; title: string; id: string }> = [];
  const usedIds = new Set<string>();
  let domIndex = 0;

  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^(#{1,6})\s+(.+)$/);
    if (!match) continue;

    const level = match[1]!.length;
    const title = match[2]!.trim();

    let candidateId = "";
    const domHeading = domHeadings[domIndex];
    if (domHeading && domHeading.getAttribute("id")) {
      candidateId = domHeading.getAttribute("id")!.trim();
    }
    domIndex++;

    if (!candidateId) {
      candidateId = slugify(title);
    }

    let uniqueId = candidateId;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${candidateId}-${suffix++}`;
    }
    usedIds.add(uniqueId);

    headingMatches.push({ lineIndex: i, level, title, id: uniqueId });
  }

  return headingMatches.map((entry, idx) => {
    let endLine = lines.length;
    for (let j = idx + 1; j < headingMatches.length; j++) {
      if (headingMatches[j]!.level <= entry.level) {
        endLine = headingMatches[j]!.lineIndex;
        break;
      }
    }
    const slice = cleanMarkdown(lines.slice(entry.lineIndex, endLine).join("\n"));
    return {
      id: entry.id,
      level: entry.level,
      title: entry.title,
      markdown: slice,
    };
  });
}

function hasHiddenAncestor(el: Element, stopAt: Element): boolean {
  let curr: Element | null = el.parentElement;
  while (curr && curr !== stopAt) {
    if (isHiddenElement(curr)) return true;
    curr = curr.parentElement;
  }
  return false;
}

/**
 * Return an outline of visible headings with stable IDs and approximate character counts.
 */
export function listPageSections(root: Element): PageSectionSummary[] {
  const full = domToMarkdown(root);
  return extractSectionsFromMarkdown(root, full).map(({ id, level, title, markdown }) => ({
    id,
    level,
    title,
    charCount: markdown.length,
  }));
}

/**
 * Read a specific visible section by heading `id` (or slug) or case-insensitive `query`.
 */
export function readPageSection(
  root: Element,
  lookup: { id?: string; query?: string },
): PageSectionResult | null {
  const full = domToMarkdown(root);
  const sections = extractSectionsFromMarkdown(root, full);

  const rawId = lookup.id?.trim().toLowerCase();
  if (rawId) {
    const exact = sections.find((s) => s.id.toLowerCase() === rawId);
    if (exact) return exact;
  }

  const rawQuery = (lookup.query ?? lookup.id ?? "").trim().toLowerCase();
  if (!rawQuery) return null;

  const byTitleExact = sections.find((s) => s.title.toLowerCase() === rawQuery);
  if (byTitleExact) return byTitleExact;

  const bySubstring = sections.find(
    (s) => s.title.toLowerCase().includes(rawQuery) || s.id.toLowerCase().includes(rawQuery),
  );
  return bySubstring ?? null;
}

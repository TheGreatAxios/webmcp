import type { CallToolResult, JsonSchema, ToolAnnotations } from "@thegreataxios/webmcp-core";
import { registerWebMCPElements } from "@thegreataxios/webmcp-elements";
import {
  domToMarkdown,
  listPageSections,
  readPageSection,
  type PageSectionResult,
  type PageSectionSummary,
} from "./dom-to-markdown";

export const PAGE_READER_TAG = "webmcp-page-reader" as const;

const READ_ONLY_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: true,
  consequentialHint: false,
};

const READ_PAGE_MARKDOWN_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    title: { type: "string", description: "Document or dossier title." },
    charCount: { type: "integer", description: "Character length of the serialized Markdown." },
    sectionCount: { type: "integer", description: "Number of visible heading sections." },
    markdown: { type: "string", description: "Full live page content serialized as GitHub-Flavored Markdown." },
  },
  required: ["title", "charCount", "sectionCount", "markdown"],
};

const LIST_PAGE_SECTIONS_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          level: { type: "integer" },
          title: { type: "string" },
          charCount: { type: "integer" },
        },
        required: ["id", "level", "title", "charCount"],
      },
    },
  },
  required: ["sections"],
};

const READ_PAGE_SECTION_INPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    id: {
      type: "string",
      description: "Heading ID or slug returned by list_page_sections.",
    },
    query: {
      type: "string",
      description: "Case-insensitive heading title or partial match.",
    },
  },
};

const READ_PAGE_SECTION_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    found: { type: "boolean" },
    id: { type: "string" },
    level: { type: "integer" },
    title: { type: "string" },
    markdown: { type: "string" },
  },
  required: ["found"],
};

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("The tool execution was aborted.", "AbortError");
  }
}

export class WebMCPPageReaderElement extends HTMLElement {
  #controller: AbortController | null = null;
  #waitingForReady: (() => void) | null = null;

  connectedCallback(): void {
    this.#registerTools();
  }

  disconnectedCallback(): void {
    if (this.#waitingForReady) {
      document.removeEventListener("webmcp-ready", this.#waitingForReady);
      this.#waitingForReady = null;
    }
    this.#controller?.abort();
    this.#controller = null;
  }

  getDocumentTitle(): string {
    const attrTitle = this.getAttribute("document-title")?.trim();
    if (attrTitle) return attrTitle;
    const h1 = this.querySelector("h1")?.textContent?.trim();
    return h1 || document.title || "Untitled Page";
  }

  toMarkdown(): string {
    return domToMarkdown(this);
  }

  listSections(): PageSectionSummary[] {
    return listPageSections(this);
  }

  readSection(lookup: { id?: string; query?: string }): PageSectionResult | null {
    return readPageSection(this, lookup);
  }

  #registerTools(): void {
    this.#controller?.abort();
    this.#controller = null;

    const mc = document.modelContext;
    if (!mc) {
      if (!this.#waitingForReady) {
        this.#waitingForReady = () => {
          if (this.#waitingForReady) {
            document.removeEventListener("webmcp-ready", this.#waitingForReady);
            this.#waitingForReady = null;
          }
          if (this.isConnected) {
            this.#registerTools();
          }
        };
        document.addEventListener("webmcp-ready", this.#waitingForReady);
      }
      return;
    }

    const controller = new AbortController();
    this.#controller = controller;
    const regOpts = { signal: controller.signal };

    const registration = Promise.all([
      mc.registerTool(
        {
          name: "read_page_markdown",
          title: "Read Page as Markdown",
          description:
            "Serialize the currently visible UI subtree inside <webmcp-page-reader> into clean, structured GitHub-Flavored Markdown reflecting live tabs, filters, tables, and form values.",
          inputSchema: { type: "object", properties: {} },
          outputSchema: READ_PAGE_MARKDOWN_OUTPUT_SCHEMA,
          annotations: READ_ONLY_ANNOTATIONS,
          execute: async (_args, options): Promise<CallToolResult> => {
            throwIfAborted(options?.signal);
            const markdown = this.toMarkdown();
            const sections = this.listSections();
            const title = this.getDocumentTitle();
            return {
              content: [{ type: "text", text: markdown }],
              structuredContent: {
                title,
                charCount: markdown.length,
                sectionCount: sections.length,
                markdown,
              },
            };
          },
        },
        regOpts,
      ),

      mc.registerTool(
        {
          name: "list_page_sections",
          title: "List Page Sections",
          description:
            "Return an outline of visible heading sections (IDs, heading levels, titles, and approximate character counts) for the current UI view.",
          inputSchema: { type: "object", properties: {} },
          outputSchema: LIST_PAGE_SECTIONS_OUTPUT_SCHEMA,
          annotations: READ_ONLY_ANNOTATIONS,
          execute: async (_args, options): Promise<CallToolResult> => {
            throwIfAborted(options?.signal);
            const sections = this.listSections();
            const outline =
              sections.length === 0
                ? "No visible heading sections found."
                : sections
                    .map(
                      (s) =>
                        `${"  ".repeat(Math.max(0, s.level - 1))}- \`${s.id}\` — ${s.title} (${s.charCount} chars)`,
                    )
                    .join("\n");
            return {
              content: [{ type: "text", text: outline }],
              structuredContent: { sections },
            };
          },
        },
        regOpts,
      ),

      mc.registerTool(
        {
          name: "read_page_section",
          title: "Read Page Section",
          description:
            "Read a single visible section of the page as Markdown by heading ID/slug (from list_page_sections) or by heading title query.",
          inputSchema: READ_PAGE_SECTION_INPUT_SCHEMA,
          outputSchema: READ_PAGE_SECTION_OUTPUT_SCHEMA,
          annotations: READ_ONLY_ANNOTATIONS,
          execute: async (args, options): Promise<CallToolResult> => {
            throwIfAborted(options?.signal);
            const id = typeof args.id === "string" ? args.id : undefined;
            const query = typeof args.query === "string" ? args.query : undefined;

            if (!id && !query) {
              return {
                isError: true,
                content: [
                  {
                    type: "text",
                    text: "Provide either `id` or `query` to select a section. Call `list_page_sections` first to see available IDs.",
                  },
                ],
                structuredContent: { found: false },
              };
            }

            const result = this.readSection({ id, query });
            if (!result) {
              const available = this.listSections()
                .map((s) => s.id)
                .join(", ");
              return {
                isError: true,
                content: [
                  {
                    type: "text",
                    text: `Section not found for "${id ?? query}". Available visible sections: ${available || "(none)"}.`,
                  },
                ],
                structuredContent: { found: false },
              };
            }

            return {
              content: [{ type: "text", text: result.markdown }],
              structuredContent: {
                found: true,
                id: result.id,
                level: result.level,
                title: result.title,
                markdown: result.markdown,
              },
            };
          },
        },
        regOpts,
      ),
    ]);

    mc.waitForToolsUntil?.(registration);
    void registration.catch(() => {});
  }
}

export function registerPageReaderElement(): void {
  registerWebMCPElements();
  if (typeof customElements === "undefined") return;
  if (!customElements.get(PAGE_READER_TAG)) {
    customElements.define(PAGE_READER_TAG, WebMCPPageReaderElement);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "webmcp-page-reader": WebMCPPageReaderElement;
  }
}

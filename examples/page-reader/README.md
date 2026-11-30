# page-reader (`@thegreataxios/webmcp-example-page-reader`)

Drop-in `<webmcp-page-reader>` Web Component built on `@thegreataxios/webmcp-elements` and `@thegreataxios/webmcp-core`. Wraps any live DOM subtree, converts its visible HTML into structured GitHub-Flavored Markdown on demand, and registers three read-only W3C WebMCP tools on `document.modelContext`:

- `read_page_markdown` (`readOnlyHint: true`) — full live page Markdown reflecting active tabs, filters, tables, and form inputs.
- `list_page_sections` (`readOnlyHint: true`) — outline of visible heading IDs, levels, titles, and approximate character counts.
- `read_page_section` (`readOnlyHint: true`) — Markdown slice for a single section selected by `id` or heading `query`.

## Run locally

```bash
bun install
bun run build
cd examples/page-reader
bun run dev
```

Opens on `http://localhost:43120`.

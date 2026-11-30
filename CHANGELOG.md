# Changelog

All seven npm packages (`@thegreataxios/webmcp-core`, `-elements`, `-svelte`, `-vue`, `-react`, `-bridge`, `@thegreataxios/webmcp`) are versioned in lockstep.

## [Unreleased]

### Added
- **Rust L1/L2/L3 bridge & protocol workspace** (`crates/arch-lint`, `webmcp-protocol`, `webmcp-policy`, `webmcp-auth`, `webmcp-ws`, `webmcp-mcp`, `apps/webmcp-bridge`) with `stdio` and Streamable HTTP (`POST /mcp`) transports, localhost-only binding, Origin enforcement, constant-time token auth, and DoS limits.
- **W3C WebMCP Nov 2026 spec alignment** in `@thegreataxios/webmcp-core`: wraps `@w3c/webmcp-polyfill`, adds `Tool` snapshots, `document.modelContext.getTools({ fromOrigins })`, `executeTool(tool, input, { signal })`, `waitForToolsUntil()`, `ToolActivatedEvent`, `ToolCancelEvent`, `consequentialHint`/`debugging` annotations, two-sided cross-origin visibility, and `DataError` input validation.
- **Experimental Chrome/Blink surfaces** in `@thegreataxios/webmcp-core`: `experimental_enableDeclarativeForms()` (`<form toolname tooldescription toolautosubmit>`, `SubmitEvent.agentInvoked`/`respondWith()`, hidden-input exclusion) and `experimental_createContinuationManager()` (`invocation.requestToken()` + `resumeTool()`).
- **New framework adapters:** `@thegreataxios/webmcp-elements` (Web Components), `@thegreataxios/webmcp-svelte` (Svelte 4/5), and `@thegreataxios/webmcp-vue` (Vue 3 Composition API & plugin), all re-exported from `@thegreataxios/webmcp`.
- **Modularity & hygiene tooling:** `skott` circular-dependency + TS layer boundary checker (`bun run modularity:check`), `arch-lint` for Rust, and PascalCase `ExperimentalWebMCP*` JSX aliases in `@thegreataxios/webmcp-react`.

## [0.1.1]

- Lockstep release script (`scripts/release.ts`), vanilla example, and journey `toolchange` fix.

## [0.1.0] — initial public release

- Spec-aligned `document.modelContext` polyfill, tool registry, validation.
- React provider, tools, and `experimental_*` sync / journeys / confirmations / bridge.
- `webmcp-bridge` CLI: stdio MCP ↔ localhost WebSocket.
- Six themed Vite + React examples.

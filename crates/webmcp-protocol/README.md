# webmcp-protocol

Pure zero-I/O **L1** core for [W3C WebMCP](https://github.com/webmachinelearning/webmcp): domain types, wire protocol messages, validation, localhost/cross-origin security policies, journey filtering, and the `BridgeHub` port trait.

## Highlights

- **Zero I/O:** No `tokio`, `axum`, `clap`, or `rand` dependencies (enforced by `arch-lint`).
- **W3C WebMCP Nov 2026 vocabulary:** `ToolAnnotations`, `BridgeToolSummary`, `CallToolResult`, `ContentBlock`.
- **Bridge wire protocol:** `BridgeClientMessage` & `BridgeServerMessage` (`auth`, `sync_tools`, `execute_tool`, `cancel_tool`, `tool_result`).
- **Security policies:** `BridgeConfig` (localhost-only bind + min 32-char token), `is_origin_allowed`, W3C Section 6.3.4 `is_tool_visible_to_caller`, and `JourneyState`.

## Usage

```toml
[dependencies]
webmcp-protocol = "0.2"
```

## License

MIT

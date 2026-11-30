# webmcp-protocol

Pure zero-I/O **L1** domain types, wire protocol messages, validation rules, and the `BridgeHub` port trait for [W3C WebMCP](https://github.com/webmachinelearning/webmcp).

## Highlights

- **Zero I/O:** No `tokio`, `axum`, or runtime dependencies (enforced by `arch-lint`).
- **W3C WebMCP Nov 2026 vocabulary:** `ToolAnnotations` (`readOnlyHint`, `untrustedContentHint`, `consequentialHint`, `debugging`), `BridgeToolSummary`, `CallToolResult`, `ContentBlock`.
- **Bridge wire protocol:** `BridgeClientMessage` (`auth`, `sync_tools`, `tool_result`) and `BridgeServerMessage` (`auth_required`, `auth_ok`, `error`, `execute_tool`, `cancel_tool`).
- **Validation:** `validate_tool_name`, `validate_tool_description`, `validate_tool_summary`.
- **Port trait:** `BridgeHub` decouples WebSocket relay (`webmcp-ws`) from MCP servers (`webmcp-mcp`).

## Usage

```toml
[dependencies]
webmcp-protocol = "0.2"
```

## License

MIT

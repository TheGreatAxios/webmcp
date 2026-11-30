# webmcp-mcp

**L2** Model Context Protocol (MCP 2025-03-26) JSON-RPC 2.0 server backed by any `webmcp_protocol::BridgeHub`.

## Transports

- **Stdio (`run_stdio_server`):** Newline-delimited JSON-RPC 2.0 over stdin/stdout with automatic `notifications/tools/list_changed` push.
- **Streamable HTTP (`build_mcp_http_router`):** `POST /mcp` Axum router with `Origin` header enforcement (`403 Forbidden` on cross-site origins) and a 1 MiB `DefaultBodyLimit`.

## Usage

```toml
[dependencies]
webmcp-mcp = "0.2"
```

## License

MIT

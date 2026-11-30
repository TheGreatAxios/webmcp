# webmcp-server

Localhost WebSocket ↔ MCP (`stdio` + Streamable HTTP `POST /mcp`) server library and static **`webmcp-bridge`** CLI binary for [W3C WebMCP](https://github.com/webmachinelearning/webmcp) browser tools.

## Install CLI

```bash
cargo install webmcp-server
```

This installs the `webmcp-bridge` executable:

```bash
# Generate a 256-bit shared token
export WEBMCP_BRIDGE_TOKEN=$(webmcp-bridge --generate-token)

# Start stdio MCP server + localhost WebSocket relay (add --http-mcp for POST /mcp)
webmcp-bridge --http-mcp
```

## Library Modules

- `webmcp_server::auth` — CSPRNG token generation, constant-time compare, `WEBMCP_BRIDGE_*` env loading
- `webmcp_server::ws` — localhost Axum WebSocket relay (`/ws`) and thread-safe `PageSessionHub`
- `webmcp_server::mcp` — MCP 2025-03-26 JSON-RPC 2.0 server (`stdio` + Streamable HTTP `POST /mcp`)

## Security Controls

- Localhost-only binding (`127.0.0.1`, `localhost`, `::1`)
- Strict `Origin` header enforcement (`403 Forbidden`) on both `/ws` and `POST /mcp`
- 5-second WS auth handshake timeout with constant-time token compare (`4401` on failure)
- 1 MiB max WS frame & HTTP body limits, max 256 synced tools, max 64 concurrent in-flight tool calls

## License

MIT

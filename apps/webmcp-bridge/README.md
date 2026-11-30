# webmcp-bridge-cli

Static localhost WebSocket ↔ MCP (`stdio` + Streamable HTTP `POST /mcp`) CLI bridge for [W3C WebMCP](https://github.com/webmachinelearning/webmcp) browser tools — installs the `webmcp-bridge` binary with no Chrome extension or JS runtime required.

## Install

```bash
cargo install webmcp-bridge-cli
```

## Quick Start

```bash
# Generate a 256-bit shared token
export WEBMCP_BRIDGE_TOKEN=$(webmcp-bridge --generate-token)

# Start stdio MCP server + localhost WebSocket relay (add --http-mcp for POST /mcp)
webmcp-bridge --http-mcp
```

## Cursor / Claude Desktop MCP Config

```json
{
  "mcpServers": {
    "webmcp": {
      "command": "webmcp-bridge",
      "env": {
        "WEBMCP_BRIDGE_TOKEN": "<64-char-hex-token>"
      }
    }
  }
}
```

## CLI Flags

- `--host <HOST>` — localhost bind host (`127.0.0.1`, `localhost`, or `::1`; default `127.0.0.1`)
- `--port <PORT>` — localhost port (default `17321`)
- `--token <TOKEN>` — shared auth token (min 32 chars; or `WEBMCP_BRIDGE_TOKEN`)
- `--allowed-origins <CSV>` — explicit Origin allowlist (defaults to localhost origins)
- `--http-mcp` — also expose MCP Streamable HTTP on `POST /mcp`
- `--no-stdio` — run Streamable HTTP + WS standalone without stdio
- `--generate-token` — print a fresh 256-bit hex token and exit

## License

MIT

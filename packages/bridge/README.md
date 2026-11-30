# @thegreataxios/webmcp-bridge

Localhost MCP bridge connecting desktop AI clients (Cursor, Claude Code, Codex, etc.) to browser [W3C WebMCP](https://github.com/webmachinelearning/webmcp) tools over an authenticated localhost WebSocket — no browser extension required.

This npm package provides:
- The **`webmcp-bridge` CLI launcher** (`Node.js` / `Bun`), which delegates to the static Rust `webmcp-bridge` binary (from [`webmcp-server`](https://crates.io/crates/webmcp-server) or GitHub Releases) and falls back to the embedded Bun server when running under Bun.
- The **TypeScript bridge library** (`createMcpBridge`, `resolveBridgeOptions`, `resolveRustBridgeBinary`) for programmatic embedding in Bun/TypeScript tooling.

## Install

```bash
# Install the npm CLI / library
npm install -g @thegreataxios/webmcp-bridge
# or with Bun
bun add -g @thegreataxios/webmcp-bridge

# Recommended: install the native Rust binary (used automatically by the launcher)
cargo install webmcp-server
```

Prebuilt static binaries (`aarch64-apple-darwin`, `x86_64-apple-darwin`, `x86_64-unknown-linux-gnu`, `x86_64-pc-windows-msvc`) are also attached to [GitHub Releases](https://github.com/TheGreatAxios/webmcp/releases).

## Quick Start

```bash
# Generate a 256-bit shared token
export WEBMCP_BRIDGE_TOKEN=$(webmcp-bridge --generate-token)

# Start stdio MCP server + localhost WebSocket relay (add --http-mcp for POST /mcp)
webmcp-bridge --http-mcp
```

## MCP Client Configuration (Cursor / Claude Code)

Add to your user-level MCP config (never commit tokens to a repository):

```json
{
  "mcpServers": {
    "webmcp": {
      "command": "webmcp-bridge",
      "env": {
        "WEBMCP_BRIDGE_TOKEN": "<paste your 64-char hex token>"
      }
    }
  }
}
```

## Security Controls

| Control | Default |
|---|---|
| Bind host | `127.0.0.1` / `localhost` / `::1` only (non-local hosts rejected) |
| Auth | Required token (≥ 32 chars), constant-time verification within 5s WS handshake |
| Origin | Exact `localhost` / `127.0.0.1` / `[::1]` origins only (or explicit `WEBMCP_BRIDGE_ORIGINS`) on both `/ws` and `POST /mcp` |
| DoS bounds | 1 MiB max WS frame & HTTP body, max 256 synced tools, max 64 concurrent calls |
| Cancellation | Timed-out or dropped calls emit `cancel_tool` to abort in-flight browser handlers |

### Environment Variables / CLI Flags

| Env | Flag | Default |
|---|---|---|
| `WEBMCP_BRIDGE_HOST` | `--host` | `127.0.0.1` |
| `WEBMCP_BRIDGE_PORT` | `--port` | `17321` |
| `WEBMCP_BRIDGE_TOKEN` | `--token` | *(required, ≥ 32 chars)* |
| `WEBMCP_BRIDGE_ORIGINS` | `--allowed-origins` | localhost origins |
| `WEBMCP_BRIDGE_BIN` | — | explicit path to the Rust `webmcp-bridge` binary |
| — | `--http-mcp` | `false` (enables Streamable HTTP `POST /mcp`) |
| — | `--generate-token` | prints a 256-bit hex token and exits |

## Wire Protocol

1. Page connects to `ws://127.0.0.1:17321/ws`
2. Server sends `{ "type": "auth_required" }`
3. Page sends `{ "type": "auth", "token": "..." }` → server replies `{ "type": "auth_ok" }` (or closes `4401`)
4. Page sends `{ "type": "sync_tools", "tools": [...] }` on connect and `toolchange`
5. Bridge forwards `tools/call` → `{ "type": "execute_tool", "id", "name", "args" }` → page replies `{ "type": "tool_result", "id", "result" }`
6. On timeout or cancellation, bridge sends `{ "type": "cancel_tool", "id" }`

## License

MIT

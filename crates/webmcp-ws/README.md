# webmcp-ws

**L2** localhost Axum WebSocket relay and thread-safe `PageSessionHub` implementing `webmcp_protocol::BridgeHub`.

## Security & Reliability Controls

- Localhost-only binding validated via `webmcp-policy`.
- Strict `Origin` header allowlist enforcement (`403 Forbidden` on mismatch).
- 5-second authentication handshake timeout with constant-time token verification (`4401` close on failure).
- 1 MiB max WebSocket frame size, max 256 synced tools, max 64 concurrent in-flight tool calls.
- Session-scoped `detach(session_id)` prevents closing stale browser tabs from clobbering newly attached tabs.
- Timed-out tool executions emit `cancel_tool` to abort in-flight browser handlers.

## Usage

```toml
[dependencies]
webmcp-ws = "0.2"
```

## License

MIT

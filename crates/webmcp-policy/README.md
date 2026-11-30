# webmcp-policy

Pure zero-I/O **L1** security invariants and policy rules for [W3C WebMCP](https://github.com/webmachinelearning/webmcp).

## Highlights

- **`BridgeConfig`:** Enforces localhost-only binding (`127.0.0.1`, `localhost`, `::1`) and minimum 32-character auth tokens.
- **`is_origin_allowed`:** Exact localhost origin checks (blocks subdomain/path/port bypasses like `http://localhost.evil.com`) and explicit allowlists.
- **`is_tool_visible_to_caller`:** W3C WebMCP Section 6.3.4 two-sided cross-origin opt-in (`exposedTo` + `fromOrigins`).
- **`JourneyState`:** Phase-scoped tool exposure filtering.

## Usage

```toml
[dependencies]
webmcp-policy = "0.2"
```

## License

MIT

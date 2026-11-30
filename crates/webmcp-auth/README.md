# webmcp-auth

**L2** authentication and environment configuration adapter for [WebMCP](https://github.com/TheGreatAxios/webmcp) bridges.

## Highlights

- `generate_bridge_token()` — 256-bit CSPRNG token encoded as 64 lowercase hex characters.
- `verify_token(candidate, expected)` — constant-time comparison via `subtle::ConstantTimeEq`.
- `resolve_bridge_config_from_env()` — loads `WEBMCP_BRIDGE_HOST`, `WEBMCP_BRIDGE_PORT`, `WEBMCP_BRIDGE_TOKEN`, and `WEBMCP_BRIDGE_ORIGINS`.

## Usage

```toml
[dependencies]
webmcp-auth = "0.2"
```

## License

MIT

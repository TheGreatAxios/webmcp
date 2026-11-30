//! MCP 2025-03-26 JSON-RPC 2.0 server over stdio and Streamable HTTP (`POST /mcp`).

pub mod http;
pub mod jsonrpc;
pub mod stdio;

pub use http::build_mcp_http_router;
pub use jsonrpc::{McpServerInfo, handle_jsonrpc_request};
pub use stdio::run_stdio_server;

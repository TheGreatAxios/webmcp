//! Localhost Axum WebSocket relay and `PageSessionHub` implementing `webmcp_protocol::BridgeHub`.

pub mod server;
pub mod session;

pub use server::{build_ws_router, serve_ws};
pub use session::PageSessionHub;

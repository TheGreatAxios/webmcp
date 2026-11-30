//! Pure domain types, wire protocol, validation, security policies, and port traits for WebMCP (L1 — zero I/O).

pub mod config;
pub mod hub;
pub mod journey;
pub mod messages;
pub mod origin;
pub mod types;
pub mod validation;

pub use config::{BridgeConfig, ConfigError, DEFAULT_HOST, DEFAULT_PORT, MIN_TOKEN_LEN};
pub use hub::{BoxFuture, BridgeHub, HubError};
pub use journey::{JourneyDefinition, JourneyState};
pub use messages::{BridgeClientMessage, BridgeServerMessage, ToolResultPayload};
pub use origin::{is_origin_allowed, is_tool_visible_to_caller};
pub use types::{BridgeToolSummary, CallToolResult, ContentBlock, ToolAnnotations};
pub use validation::{
    ValidationError, validate_tool_description, validate_tool_name, validate_tool_summary,
};
